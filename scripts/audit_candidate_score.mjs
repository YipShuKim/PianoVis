#!/usr/bin/env node
/**
 * Gatekeeper & Quality Auditor CLI for PianoVis candidate scores.
 *
 * Supports BOTH staged files outside `public/scores/` AND already-installed songs.
 *
 * Usage:
 *   node scripts/audit_candidate_score.mjs --score <path> [options]
 *   node scripts/audit_candidate_score.mjs --batch <dir>  [options]
 *
 * Options:
 *   --score <path>           Single score JSON file to audit
 *   --batch <dir>            Staged batch directory containing scores/*.json,
 *                            optional registry.json, catalog.ts, details.ts, metaEn.ts
 *   --id <id>                Override song ID (default: filename stem)
 *   --category <cat>         beginner | etude | classical | modern | ost | pop
 *   --slug <slug>            Song URL slug (kebab-case)
 *   --meta <json-or-file>    Inline JSON string or path to JSON metadata
 *   --check-hands            Run scripts/audit_hand_key_alignment.mjs (offline + multiframe)
 *   --hands-concurrency <N>  Parallel hand-audit workers in batch mode (default: 4)
 *   --existing-check         Force duplicate ID/slug check against existing catalog
 *   --no-existing-check      Disable duplicate ID/slug check against existing catalog
 *   --json                   Emit machine-readable JSON report to stdout
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSync, transformSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const VALID_CATEGORIES = new Set([
  'beginner',
  'etude',
  'classical',
  'modern',
  'ost',
  'pop',
]);

export const VALID_DYNAMICS = new Set(['pp', 'p', 'mp', 'mf', 'f', 'ff']);

export const BANNED_COPY = [
  '旋律动人，情感层次鲜明',
  '旋律细腻动人，情感层次丰富',
  '呈现饱满声部层次与动人旋律',
  '呈现细腻声部层次与动人旋律',
  '经过动态音高序分手动校与人体工学指法优化',
  '左右手声部清晰不打架',
  '左右手清晰不倒置',
  '适合流畅视奏与情感表达',
  '采用非倒置双轨重排与人体工学指法',
  '打开即弹',
  '打开即可流畅演奏',
  '源自 piano-midi.de',
  '本版本整理自公共领域',
  '本版本源自公开钢琴谱库',
  '已重新规范左右手分配',
  '并已清理开头空白小节',
  '保留完整双轨声部与',
  '保留了演奏级力度起伏与真实 CC64',
];

const COPY_TECH_LEAK_PATTERNS = [
  { label: '骨骼', regex: /骨骼/ },
  { label: 'MusicXML', regex: /\bMusicXML\b/i },
  { label: 'MIDI', regex: /\bMIDI\b/i },
  { label: 'CC64', regex: /\bCC64\b/i },
  { label: '.json', regex: /\.json\b/i },
  { label: 'piano-midi.de', regex: /piano-midi\.de/i },
  { label: 'POP909', regex: /\bPOP909\b/i },
  { label: 'Mutopia', regex: /\bMutopia\b/i },
  { label: 'eop2midi', regex: /\beop2midi\b/i },
  { label: '分轨', regex: /分轨/ },
  { label: '自动转谱', regex: /自动转谱/ },
  { label: 'http(s) URL', regex: /https?:\/\//i },
];

const CJK_REGEX = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const BUILTIN_IDS = new Set([
  'jingle-bells',
  'happy-birthday',
  'happy-new-year',
  'ode-to-joy',
  'two-tigers',
]);

// Constants synced with src/utils/handReach.ts & scripts/qa_check.mjs
const SIMUL_BEAT_EPS = 0.05;
const OVERLAP_BEAT_EPS = 1e-6;
const HAND_ANCHOR_WINDOW_BEATS = 0.06;
const MAX_HAND_POLYPHONY = 5;
const MAX_ONSET_SPAN_HARD = 14;
const MAX_ONSET_SPAN_WARN = 12;
const MAX_CROSS_BEAT_SPAN = 10;
const MAX_ROLLED_SPAN = 13;
const ROLLED_MAX_STEP_BEATS = 0.14;
const ROLLED_MAX_SPREAD_BEATS = 0.30;
const ROLLED_MAX_END_DIFF_BEATS = 0.25;
const ROLLED_MIN_OVERLAP_BEATS = 0.20;
const MIN_GLITCH_DURATION_BEATS = 0.03125; // 1/32 beat
const MAX_SUSTAIN_DURATION_BEATS = 32;

// Track temporary files created for --check-hands so they are always deleted.
const activeTempFiles = new Set();
let cleanupRegistered = false;
let tempCounter = 0;

function registerTempCleanup() {
  if (cleanupRegistered) return;
  cleanupRegistered = true;
  const cleanupAll = () => {
    for (const filePath of activeTempFiles) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // best-effort cleanup
      }
    }
    activeTempFiles.clear();
  };
  process.on('exit', cleanupAll);
  process.on('SIGINT', () => {
    cleanupAll();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanupAll();
    process.exit(143);
  });
}

// Lazy-loaded bundled runtime helpers (leadMelody + musicTheory)
let cachedRuntimeHelpers = null;
async function getRuntimeHelpers() {
  if (cachedRuntimeHelpers) return cachedRuntimeHelpers;
  const { outputFiles } = buildSync({
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      contents: `
        export { extractLeadMelody } from './utils/leadMelody';
        export { getTempoMarkingZh, getBeatsPerMeasure } from './utils/musicTheory';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(outputFiles[0].contents).toString('base64');
  cachedRuntimeHelpers = await import(`data:text/javascript;base64,${code}`);
  return cachedRuntimeHelpers;
}

// Load existing catalog IDs, slugs, and KNOWN_COMPOSER_EN map once per process.
let cachedExistingRegistry = null;
export function loadExistingRegistry() {
  if (cachedExistingRegistry) return cachedExistingRegistry;
  const existingIds = new Set(BUILTIN_IDS);
  const existingSlugs = new Map(); // slug -> id
  const idToSlug = new Map();

  const catDir = path.join(ROOT, 'src/data/catalog');
  if (fs.existsSync(catDir)) {
    for (const f of fs.readdirSync(catDir).filter((x) => x.endsWith('.ts')).sort()) {
      const src = fs.readFileSync(path.join(catDir, f), 'utf8');
      for (const m of src.matchAll(/\bid:\s*['"]([^'"]+)['"]/g)) {
        existingIds.add(m[1]);
      }
    }
  }

  const slugFile = path.join(ROOT, 'src/data/songSlugs.ts');
  if (fs.existsSync(slugFile)) {
    const src = fs.readFileSync(slugFile, 'utf8');
    for (const m of src.matchAll(/['"]([^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/g)) {
      const [, id, slug] = m;
      idToSlug.set(id, slug);
      existingSlugs.set(slug, id);
    }
  }

  const knownComposersEn = new Set();
  const loaderFile = path.join(ROOT, 'src/data/songMetaEnLoader.ts');
  if (fs.existsSync(loaderFile)) {
    const src = fs.readFileSync(loaderFile, 'utf8');
    const block = src.match(/KNOWN_COMPOSER_EN[^=]*=\s*\{([\s\S]*?)\n\};/);
    if (block) {
      for (const m of block[1].matchAll(/['"]([^'"]+)['"]\s*:/g)) {
        knownComposersEn.add(m[1]);
      }
    }
  }

  cachedExistingRegistry = { existingIds, existingSlugs, idToSlug, knownComposersEn };
  return cachedExistingRegistry;
}

async function importTsDataModule(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const { code } = transformSync(raw, {
    loader: 'ts',
    format: 'esm',
    target: 'es2022',
  });
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

function distToGrid(beat, subdiv) {
  const scaled = beat * subdiv;
  return Math.abs(scaled - Math.round(scaled)) / subdiv;
}

function inferCategoryFromId(id) {
  if (!id) return null;
  if (id.startsWith('beg-')) return 'beginner';
  if (id.startsWith('etude-') || id.startsWith('burg-') || id.startsWith('czerny-') || id.startsWith('beyer-') || id.startsWith('hanon-')) return 'etude';
  if (id.startsWith('cls-')) return 'classical';
  if (id.startsWith('mod-')) return 'modern';
  if (id.startsWith('ost-')) return 'ost';
  if (id.startsWith('pop-')) return 'pop';
  return null;
}

function computeBeatsPerMeasure(ts) {
  if (!ts || !Number.isFinite(ts.numerator) || !Number.isFinite(ts.denominator) || ts.numerator <= 0 || ts.denominator <= 0) {
    return 4;
  }
  return ts.numerator * (4 / ts.denominator);
}

/**
 * Checks whether a set of active notes for one hand forms a legal rolled chord
 * matching src/utils/handReach.ts criteria.
 */
function isLegalRolledChord(activeNotes) {
  if (activeNotes.length < 2 || activeNotes.length > MAX_HAND_POLYPHONY) return false;
  const sorted = activeNotes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  let minMidi = sorted[0].midi;
  let maxMidi = sorted[0].midi;
  for (const n of sorted) {
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
  }
  if (maxMidi - minMidi > MAX_ROLLED_SPAN) return false;

  // Group into onset buckets within HAND_ANCHOR_WINDOW_BEATS
  const buckets = [];
  for (const n of sorted) {
    const last = buckets[buckets.length - 1];
    if (last && n.startBeat - last.repBeat <= HAND_ANCHOR_WINDOW_BEATS + 1e-6) {
      last.notes.push(n);
    } else {
      buckets.push({ repBeat: n.startBeat, notes: [n] });
    }
  }
  if (buckets.length < 2) return true; // all simultaneous -> checked by onset span

  const totalSpread = buckets[buckets.length - 1].repBeat - buckets[0].repBeat;
  if (totalSpread > ROLLED_MAX_SPREAD_BEATS + 1e-6) return false;

  let maxStep = 0;
  let stepSum = 0;
  for (let i = 1; i < buckets.length; i++) {
    const step = buckets[i].repBeat - buckets[i - 1].repBeat;
    if (step > ROLLED_MAX_STEP_BEATS + 1e-6) return false;
    if (step > maxStep) maxStep = step;
    stepSum += step;
  }

  const ends = sorted.map((n) => n.startBeat + n.durationBeats);
  const minEnd = Math.min(...ends);
  const maxEnd = Math.max(...ends);
  const latestStart = buckets[buckets.length - 1].repBeat;
  const sharedOverlap = minEnd - latestStart;
  const endDiff = maxEnd - minEnd;

  // Check pitch monotonicity across buckets (ascending or descending roll)
  const bucketAvgMidis = buckets.map((b) => b.notes.reduce((s, n) => s + n.midi, 0) / b.notes.length);
  let monoAsc = true;
  let monoDesc = true;
  for (let i = 1; i < bucketAvgMidis.length; i++) {
    if (bucketAvgMidis[i] <= bucketAvgMidis[i - 1]) monoAsc = false;
    if (bucketAvgMidis[i] >= bucketAvgMidis[i - 1]) monoDesc = false;
  }
  const isMonotonic = monoAsc || monoDesc;

  if (maxStep > 0.12 + 1e-6) {
    return isMonotonic && sharedOverlap >= ROLLED_MIN_OVERLAP_BEATS - 1e-6 && endDiff <= ROLLED_MAX_END_DIFF_BEATS + 1e-6;
  }
  const avgStep = stepSum / (buckets.length - 1);
  return avgStep <= 0.12 + 1e-6 && (isMonotonic || sharedOverlap >= ROLLED_MIN_OVERLAP_BEATS - 1e-6);
}

/**
 * Exact rhStealsLhAccomp check ported from scripts/qa_check.mjs.
 */
function detectRhStealsLhAccomp(notes) {
  const rhGroups = [];
  const lhNotes = [];
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.hand === 'left') {
      lhNotes.push(n);
    } else {
      const last = rhGroups[rhGroups.length - 1];
      if (last && Math.abs(n.startBeat - last.beat) < 0.04) last.items.push({ n, idx: i });
      else rhGroups.push({ beat: n.startBeat, items: [{ n, idx: i }] });
    }
  }
  let steals = 0;
  const samples = [];
  for (let g = 1; g + 1 < rhGroups.length; g++) {
    const cur = rhGroups[g];
    const prev = rhGroups[g - 1];
    const next = rhGroups[g + 1];
    const curMax = Math.max(...cur.items.map((x) => x.n.midi));
    const curMin = Math.min(...cur.items.map((x) => x.n.midi));
    const curMaxVel = Math.max(...cur.items.map((x) => x.n.velocity ?? 0.65));
    const prevMin = Math.min(...prev.items.map((x) => x.n.midi));
    const nextMin = Math.min(...next.items.map((x) => x.n.midi));
    const prevMaxVel = Math.max(...prev.items.map((x) => x.n.velocity ?? 0.65));
    const nextMaxVel = Math.max(...next.items.map((x) => x.n.velocity ?? 0.65));
    const dtPrev = cur.beat - prev.beat;
    const dtNext = next.beat - cur.beat;
    const normalDip = curMax <= 67 && prevMin - curMax >= 12 && nextMin - curMax >= 12 && dtPrev <= 2.0 && dtNext <= 2.0;
    const extremeDip = curMax <= 71 && prevMin - curMax >= 18 && nextMin - curMax >= 18 && dtPrev <= 1.25 && dtNext <= 1.25;
    if (!normalDip && !extremeDip) continue;
    if (curMaxVel > Math.max(prevMaxVel, nextMaxVel) + 0.12) continue;
    const maxPitchDist = extremeDip ? 24 : 16;
    if (
      !lhNotes.some(
        (l) =>
          Math.abs(l.startBeat - cur.beat) <= 2.0 &&
          (Math.abs(l.midi - curMin) <= maxPitchDist || Math.abs(l.midi - curMax) <= maxPitchDist),
      )
    ) {
      continue;
    }
    const lhSimul = lhNotes.filter((l) => Math.abs(l.startBeat - cur.beat) < 0.06);
    const combMidis = [...lhSimul.map((l) => l.midi), ...cur.items.map((x) => x.n.midi)];
    if (Math.max(...combMidis) - Math.min(...combMidis) > 13 || new Set(combMidis).size > 5) continue;
    const idxSet = new Set(cur.items.map((x) => x.idx));
    let conflict = false;
    for (const { n } of cur.items) {
      const nEnd = n.startBeat + n.durationBeats;
      for (let i = 0; i < notes.length; i++) {
        if (idxSet.has(i)) continue;
        const m = notes[i];
        if (m.midi !== n.midi) continue;
        if (Math.abs(m.startBeat - n.startBeat) < 0.05) {
          conflict = true;
          break;
        }
        if (m.hand === 'right' && m.startBeat < nEnd - 1e-6 && m.startBeat + m.durationBeats > n.startBeat + 1e-6) {
          conflict = true;
          break;
        }
      }
      if (conflict) break;
    }
    if (!conflict) {
      steals += cur.items.length;
      if (samples.length < 5) {
        samples.push(`beat=${cur.beat.toFixed(2)} midis=[${cur.items.map((x) => x.n.midi).join(',')}]`);
      }
    }
  }
  return { count: steals, samples };
}

/**
 * Run scripts/audit_hand_key_alignment.mjs on a score file (installed or staged).
 * For staged files outside public/scores/, uses a unique temp copy with guaranteed cleanup.
 */
async function runHandKeyAlignmentCheck(scorePath, songId, meta) {
  const absScorePath = path.resolve(scorePath);
  const scoresDir = path.join(ROOT, 'public/scores');
  const isAlreadyInstalled =
    path.dirname(absScorePath) === scoresDir && path.basename(absScorePath).endsWith('.json');

  let targetSongArg;
  let tempPath = null;

  if (isAlreadyInstalled) {
    targetSongArg = path.basename(absScorePath, '.json');
  } else {
    registerTempCleanup();
    tempCounter++;
    const nonce = crypto.randomBytes(4).toString('hex');
    const tmpId = `__tmp_audit_${process.pid}_${tempCounter}_${nonce}`;
    tempPath = path.join(scoresDir, `${tmpId}.json`);
    const rawData = JSON.parse(fs.readFileSync(absScorePath, 'utf8'));
    if (meta?.bpm && !rawData.bpm) {
      rawData.bpm = meta.bpm;
    }
    activeTempFiles.add(tempPath);
    fs.writeFileSync(tempPath, JSON.stringify(rawData), 'utf8');
    targetSongArg = tmpId;
  }

  try {
    const result = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [path.join(ROOT, 'scripts/audit_hand_key_alignment.mjs'), '--song', targetSongArg, '--json'],
        { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
      );
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => {
        stdout += d.toString('utf8');
      });
      child.stderr.on('data', (d) => {
        stderr += d.toString('utf8');
      });
      child.on('error', reject);
      child.on('close', (code) => {
        resolve({ code, stdout, stderr });
      });
    });

    const jsonStart = result.stdout.indexOf('{');
    if (jsonStart === -1) {
      return {
        passed: false,
        offlinePassed: false,
        multiframePassed: false,
        error: `audit_hand_key_alignment produced no JSON (exit=${result.code}): ${(result.stderr || result.stdout).slice(0, 300)}`,
      };
    }

    const parsed = JSON.parse(result.stdout.slice(jsonStart));
    const offline = parsed.offline || {};
    const multiframe = parsed.multiframe || {};
    const offlinePassed = Boolean(offline.passed);
    const multiframePassed = Boolean(multiframe.passed);

    const summary = {
      passed: offlinePassed && multiframePassed && result.code === 0,
      offlinePassed,
      multiframePassed,
      exitCode: result.code,
      maxErrKeys: offline.maxErrKeys ?? null,
      ghostKeys: offline.totalGhostKeys ?? 0,
      partialChordDrops: offline.totalPartialChordDrops ?? 0,
      rolledChordDrops: offline.totalRolledChordDrops ?? 0,
      fingerConflicts: offline.totalFingerConflicts ?? 0,
      fingerInversions: offline.totalFingerInversions ?? 0,
      oobX: offline.totalOutOfBoundsX ?? 0,
      oobBlackZ: offline.totalOutOfBoundsBlackZ ?? 0,
      oobWhiteZ: offline.totalOutOfBoundsWhiteZ ?? 0,
      unreasonableRescues: offline.totalUnreasonableRescues ?? 0,
      noteResurrections: offline.totalNoteResurrections ?? 0,
      midSustainHandSwaps: offline.totalMidSustainHandSwaps ?? 0,
      boomerangJumps: offline.totalBoomerangJumps ?? 0,
      teleportSpikes: offline.totalTeleportVelocitySpikes ?? 0,
      excessiveSpans: offline.totalExcessiveSpans ?? 0,
      midRollFingerSwaps: offline.totalMidRollFingerSwaps ?? 0,
      rolledWaterfallDefects: offline.totalRolledWaterfallDefects ?? 0,
      dipHyperext: offline.posture?.dipHyperextensionCount ?? 0,
      biomechanics: offline.biomechanics
        ? {
            nonThumbOrderInversion: offline.biomechanics.nonThumbOrderInversion,
            thumbFingerIllegalCross: offline.biomechanics.thumbFingerIllegalCross,
            fingerCapsuleSelfIntersect: offline.biomechanics.fingerCapsuleSelfIntersect,
            sameKeyMultiFinger: offline.biomechanics.sameKeyMultiFinger,
            tipLateralCrowding: offline.biomechanics.tipLateralCrowding,
            unnaturalAdjacentFingering: offline.biomechanics.unnaturalAdjacentFingering,
            excessiveMcpSplay: offline.biomechanics.excessiveMcpSplay,
            palmOverStretch: offline.biomechanics.palmOverStretch,
            twoHandCollision: offline.biomechanics.twoHandCollision,
            activeBlackKeySideClip: offline.biomechanics.activeBlackKeySideClip,
            activeFloat: offline.biomechanics.activeFloat,
            upcomingPrepCross: offline.biomechanics.upcomingPrepCross,
          }
        : null,
      multiframeIssues: {
        palmJitterReversals: multiframe.palmJitterReversals ?? 0,
        fingerJitterReversals: multiframe.fingerJitterReversals ?? 0,
        idleHandEncroach: multiframe.idleHandEncroach ?? 0,
        twoHandThumbCross: multiframe.twoHandThumbCross ?? 0,
        idleThumbStretch: multiframe.idleThumbStretch ?? 0,
        idleSpanExcessive: multiframe.idleSpanExcessive ?? 0,
        idleThumbIntoActiveHand: multiframe.idleThumbIntoActiveHand ?? 0,
        idle25ClawCount: multiframe.idle25ClawCount ?? 0,
        badFingeringSmallIntervalOuter: multiframe.badFingeringSmallIntervalOuter ?? 0,
        badFingeringWeak34OnThird: multiframe.badFingeringWeak34OnThird ?? 0,
        badFingeringIdleSqueeze: multiframe.badFingeringIdleSqueeze ?? 0,
      },
    };
    return summary;
  } finally {
    if (tempPath) {
      activeTempFiles.delete(tempPath);
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Audit a single candidate score (from file path or parsed object).
 */
export async function auditScore({
  scorePath,
  scoreData = null,
  id = null,
  category = null,
  slug = null,
  meta = null,
  checkHands = false,
  existingCheck = false,
  batchContext = null,
}) {
  const failures = [];
  const warnings = [];
  const metrics = {};

  const resolvedId = id || meta?.id || (scorePath ? path.basename(scorePath, '.json') : 'unknown');
  const resolvedCategory = category || meta?.category || inferCategoryFromId(resolvedId) || 'unknown';
  const resolvedSlug = slug || meta?.slug || null;

  // Load score JSON
  let score = scoreData;
  if (!score) {
    try {
      score = JSON.parse(fs.readFileSync(scorePath, 'utf8'));
    } catch (err) {
      return {
        id: resolvedId,
        category: resolvedCategory,
        slug: resolvedSlug,
        scorePath,
        passed: false,
        failures: [`Failed to read/parse score JSON: ${err.message}`],
        warnings: [],
        metrics: {},
      };
    }
  }

  const rawNotes = Array.isArray(score.notes) ? score.notes : null;
  if (!rawNotes || rawNotes.length === 0) {
    return {
      id: resolvedId,
      category: resolvedCategory,
      slug: resolvedSlug,
      scorePath,
      passed: false,
      failures: ['Score has missing or empty notes array'],
      warnings: [],
      metrics: { noteCount: 0 },
    };
  }

  const { extractLeadMelody, getTempoMarkingZh } = await getRuntimeHelpers();

  // =========================================================================
  // GATE 1: Numeric sanity, AMT / auto-transcription detector & completeness
  // =========================================================================
  let nonFiniteCount = 0;
  let negativeStartCount = 0;
  let nonPositiveDurCount = 0;
  let microGlitchCount = 0;
  let stuckSustainCount = 0;
  let outOfMidiRangeCount = 0;
  let invalidHandCount = 0;
  let outOfVelocityRangeCount = 0;
  let invalidFingerCount = 0;

  const validNotes = [];
  const pitchSet = new Set();
  const velocities = [];
  let leftCount = 0;
  let rightCount = 0;

  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i];
    if (!n || typeof n !== 'object') {
      nonFiniteCount++;
      continue;
    }
    const { midi, startBeat, durationBeats, velocity, hand, finger } = n;
    if (
      !Number.isFinite(midi) ||
      !Number.isFinite(startBeat) ||
      !Number.isFinite(durationBeats) ||
      !Number.isFinite(velocity)
    ) {
      nonFiniteCount++;
      continue;
    }
    if (startBeat < 0) negativeStartCount++;
    if (durationBeats <= 0) {
      nonPositiveDurCount++;
    } else if (durationBeats < MIN_GLITCH_DURATION_BEATS - 1e-9) {
      microGlitchCount++;
    }
    if (durationBeats > MAX_SUSTAIN_DURATION_BEATS) stuckSustainCount++;
    if (!Number.isInteger(midi) || midi < 21 || midi > 108) outOfMidiRangeCount++;
    if (hand !== 'left' && hand !== 'right') {
      invalidHandCount++;
    } else if (hand === 'left') {
      leftCount++;
    } else {
      rightCount++;
    }
    if (velocity < 0.15 - 1e-9 || velocity > 1.0 + 1e-9) outOfVelocityRangeCount++;
    if (!Number.isInteger(finger) || finger < 1 || finger > 5) invalidFingerCount++;

    pitchSet.add(midi);
    velocities.push(velocity);
    validNotes.push(n);
  }

  if (nonFiniteCount > 0) failures.push(`NaN/Infinity/invalid numeric fields in ${nonFiniteCount} note(s)`);
  if (negativeStartCount > 0) failures.push(`Negative startBeat in ${negativeStartCount} note(s)`);
  if (nonPositiveDurCount > 0) failures.push(`Zero/negative durationBeats in ${nonPositiveDurCount} note(s)`);
  if (microGlitchCount > 0) failures.push(`Micro-glitch notes (durationBeats < 1/32 beat = 0.03125): ${microGlitchCount}`);
  if (stuckSustainCount > 0) failures.push(`Stuck/runaway sustain notes (durationBeats > ${MAX_SUSTAIN_DURATION_BEATS} beats): ${stuckSustainCount}`);
  if (outOfMidiRangeCount > 0) failures.push(`MIDI pitch outside 88-key integer range 21..108: ${outOfMidiRangeCount}`);
  if (invalidHandCount > 0) failures.push(`Invalid hand value (must be 'left' or 'right'): ${invalidHandCount}`);
  if (outOfVelocityRangeCount > 0) failures.push(`Velocity outside 0.15..1.0 in ${outOfVelocityRangeCount} note(s)`);
  if (invalidFingerCount > 0) failures.push(`Invalid/missing integer finger (must be 1..5) in ${invalidFingerCount} note(s)`);

  // Validate pedalEvents & dynamics
  if (score.pedalEvents !== undefined) {
    if (!Array.isArray(score.pedalEvents)) {
      failures.push('pedalEvents must be an array');
    } else {
      let badPedals = 0;
      for (const p of score.pedalEvents) {
        if (!p || !Number.isFinite(p.startBeat) || !Number.isFinite(p.endBeat) || p.startBeat < 0 || p.endBeat <= p.startBeat) {
          badPedals++;
        }
      }
      if (badPedals > 0) failures.push(`Invalid pedalEvents entries: ${badPedals}`);
    }
  }
  if (score.dynamics !== undefined) {
    if (!Array.isArray(score.dynamics)) {
      failures.push('dynamics must be an array');
    } else {
      let badDyn = 0;
      for (const d of score.dynamics) {
        if (!d || !Number.isFinite(d.beat) || d.beat < 0 || !VALID_DYNAMICS.has(d.marking)) {
          badDyn++;
        }
      }
      if (badDyn > 0) failures.push(`Invalid dynamics entries (marking must be pp/p/mp/mf/f/ff): ${badDyn}`);
    }
  }

  // Sort valid notes chronologically for analysis
  const notes = validNotes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Completeness check
  const totalBeats = Number.isFinite(score.totalBeats) ? score.totalBeats : NaN;
  if (!Number.isFinite(totalBeats) || totalBeats <= 0) {
    failures.push(`Invalid or missing totalBeats: ${score.totalBeats}`);
  }
  if (notes.length < 16) {
    failures.push(`Skeletal/stub score: only ${notes.length} notes (minimum 16)`);
  }
  if (Number.isFinite(totalBeats) && totalBeats < 8) {
    failures.push(`Skeletal/stub score: totalBeats=${totalBeats} (minimum 8)`);
  }
  if (pitchSet.size < 4) {
    failures.push(`Skeletal/stub score: only ${pitchSet.size} distinct pitches (minimum 4)`);
  }

  // Timeline metrics
  let firstBeat = Infinity;
  let maxEndBeat = 0;
  for (const n of notes) {
    if (n.startBeat < firstBeat) firstBeat = n.startBeat;
    const end = n.startBeat + n.durationBeats;
    if (end > maxEndBeat) maxEndBeat = end;
  }
  if (!Number.isFinite(firstBeat)) firstBeat = 0;

  const pickupBeats = Number.isFinite(score.pickupBeats)
    ? score.pickupBeats
    : Number.isFinite(meta?.pickupBeats)
      ? meta.pickupBeats
      : 0;
  const beatsPerMeasure = computeBeatsPerMeasure(meta?.timeSignature || score.timeSignature);

  // Velocity contrast check
  let minVel = Infinity;
  let maxVel = -Infinity;
  const distinctVelRounded = new Set();
  for (const v of velocities) {
    if (v < minVel) minVel = v;
    if (v > maxVel) maxVel = v;
    distinctVelRounded.add(Math.round(v * 1000));
  }
  const velRange = Number.isFinite(minVel) ? maxVel - minVel : 0;

  // Off-grid & AMT micro-timing entropy detector
  // Align beat relative to pickupBeats when pickupBeats > 0 so measure downbeats align with 0.
  const alignedBeats = notes.map((n) => {
    if (pickupBeats > 0 && n.startBeat >= pickupBeats - 1e-4) {
      return n.startBeat - pickupBeats;
    }
    return n.startBeat;
  });
  const onsetKeys = new Set(alignedBeats.map((b) => Math.round(b * 1000)));
  let offBothCount = 0;
  let offNon32Count = 0;
  let offGridDurCount = 0;
  const microBins = new Array(10).fill(0);

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const b = alignedBeats[i];
    const d4 = distToGrid(b, 4);
    const d6 = distToGrid(b, 6);
    const bin = Math.min(9, Math.floor((d4 / 0.125) * 10));
    microBins[bin]++;
    if (d4 > 0.04 && d6 > 0.04) {
      offBothCount++;
      const k = Math.round(b * 1000);
      const isConsecutive32nd =
        distToGrid(b, 8) <= 0.015 &&
        n.durationBeats <= 0.26 &&
        (onsetKeys.has(k - 125) || onsetKeys.has(k + 125));
      if (!isConsecutive32nd) {
        offNon32Count++;
      }
    }
    const dur = n.durationBeats;
    if (distToGrid(dur, 4) > 0.04 && distToGrid(dur, 6) > 0.04 && distToGrid(dur, 8) > 0.02) {
      offGridDurCount++;
    }
  }

  const offBothPct = notes.length > 0 ? (offBothCount / notes.length) * 100 : 0;
  const offGridPct = notes.length > 0 ? (offNon32Count / notes.length) * 100 : 0;
  const offGridDurPct = notes.length > 0 ? (offGridDurCount / notes.length) * 100 : 0;

  // Normalized Shannon entropy of distance to 16th-note grid [0, 0.125] (0..1; quantized ~0.0-0.3, uniform AMT >0.7)
  let microEntropyNorm = 0;
  if (notes.length >= 16) {
    let H = 0;
    for (const c of microBins) {
      if (c > 0) {
        const p = c / notes.length;
        H -= p * Math.log2(p);
      }
    }
    microEntropyNorm = H / Math.log2(10);
  }

  if (resolvedCategory === 'classical') {
    if (
      offGridPct > 12.0 &&
      (microEntropyNorm > 0.65 || (offGridPct > 25.0 && offGridDurPct > 40.0))
    ) {
      failures.push(
        `Suspected AMT auto-transcription (classical): offGrid=${offGridPct.toFixed(2)}%, offGridDur=${offGridDurPct.toFixed(1)}%, microEntropy=${microEntropyNorm.toFixed(3)}`,
      );
    } else if (offGridPct > 12.0) {
      warnings.push(
        `High classical rubato/off-grid ratio: offGrid=${offGridPct.toFixed(2)}%, offGridDur=${offGridDurPct.toFixed(1)}%, microEntropy=${microEntropyNorm.toFixed(3)} (verify human source)`,
      );
    }
  } else {
    if (offGridPct >= 2.0) {
      failures.push(
        `Off-grid ratio ${offGridPct.toFixed(2)}% >= 2.0% threshold for category '${resolvedCategory}' (offBoth=${offBothPct.toFixed(2)}%, non32=${offNon32Count}/${notes.length})`,
      );
    }
  }

  // Adjacent semitone cluster ratio (overlapping/simultaneous |midiA - midiB| === 1)
  let semitoneClusterNotes = 0;
  for (let i = 0; i < notes.length; i++) {
    const a = notes[i];
    const aEnd = a.startBeat + a.durationBeats;
    let hasSemi = false;
    // Scan backwards and forwards within overlapping window
    for (let j = i - 1; j >= 0; j--) {
      const b = notes[j];
      if (a.startBeat - b.startBeat > MAX_SUSTAIN_DURATION_BEATS) break;
      const bEnd = b.startBeat + b.durationBeats;
      if (Math.abs(a.midi - b.midi) === 1 && bEnd > a.startBeat + 0.02 && aEnd > b.startBeat + 0.02) {
        hasSemi = true;
        break;
      }
    }
    if (!hasSemi) {
      for (let j = i + 1; j < notes.length; j++) {
        const b = notes[j];
        if (b.startBeat >= aEnd - 0.02) break;
        if (Math.abs(a.midi - b.midi) === 1 && b.startBeat + b.durationBeats > a.startBeat + 0.02) {
          hasSemi = true;
          break;
        }
      }
    }
    if (hasSemi) semitoneClusterNotes++;
  }
  const semitoneClusterPct = notes.length > 0 ? (semitoneClusterNotes / notes.length) * 100 : 0;
  if (semitoneClusterPct >= 25.0) {
    failures.push(`Adjacent semitone cluster ratio ${semitoneClusterPct.toFixed(2)}% >= 25% (likely AMT harmonic artifacts)`);
  } else if (semitoneClusterPct >= 20.0) {
    warnings.push(`Elevated adjacent semitone cluster ratio ${semitoneClusterPct.toFixed(2)}% (>= 20%)`);
  }

  // =========================================================================
  // GATE 2: Leading/trailing silence & timeline
  // =========================================================================
  if (firstBeat >= beatsPerMeasure - 1e-4) {
    failures.push(`Leading empty measure(s): firstBeat=${firstBeat.toFixed(4)} >= beatsPerMeasure=${beatsPerMeasure}`);
  }
  if (pickupBeats === 0) {
    if (Math.abs(firstBeat) > 1e-4) {
      failures.push(`Non-pickup track must start at beat 0.0 (got firstBeat=${firstBeat.toFixed(4)})`);
    }
  } else {
    if (!(pickupBeats > 0 && pickupBeats < beatsPerMeasure)) {
      failures.push(`Invalid pickupBeats=${pickupBeats}: must satisfy 0 < pickupBeats < beatsPerMeasure (${beatsPerMeasure})`);
    }
    if (firstBeat < -1e-4 || firstBeat >= beatsPerMeasure) {
      failures.push(`Pickup track firstBeat=${firstBeat.toFixed(4)} out of valid range [0, ${beatsPerMeasure})`);
    }
  }

  if (Number.isFinite(totalBeats)) {
    const trailingSilence = totalBeats - maxEndBeat;
    if (trailingSilence > beatsPerMeasure + 0.05) {
      failures.push(
        `Excessive trailing silence: totalBeats(${totalBeats}) - maxEndBeat(${maxEndBeat.toFixed(3)}) = ${trailingSilence.toFixed(3)} > beatsPerMeasure(${beatsPerMeasure}) + 0.05`,
      );
    }
    if (trailingSilence < -0.05) {
      failures.push(
        `Notes extend past totalBeats: maxEndBeat(${maxEndBeat.toFixed(3)}) > totalBeats(${totalBeats})`,
      );
    }
    // Check totalBeats vs maxEndBeat within < 2% excluding up to 1 bar tail
    const effectiveEnd = Math.min(totalBeats, maxEndBeat + beatsPerMeasure);
    const excessTail = Math.max(0, totalBeats - effectiveEnd);
    const shortRatio = maxEndBeat > 0 ? Math.max(0, maxEndBeat - totalBeats) / maxEndBeat : 0;
    const excessRatio = maxEndBeat > 0 ? excessTail / maxEndBeat : 0;
    if (shortRatio >= 0.02 || excessRatio >= 0.02) {
      failures.push(
        `totalBeats (${totalBeats}) differs from maxEndBeat (${maxEndBeat.toFixed(3)}) beyond 2% tolerance (excluding up to 1 bar tail)`,
      );
    }
  }

  if (meta) {
    if (Number.isFinite(meta.noteCount) && meta.noteCount !== rawNotes.length) {
      failures.push(`Metadata noteCount (${meta.noteCount}) !== score notes.length (${rawNotes.length})`);
    }
    if (Number.isFinite(meta.totalBeats) && Number.isFinite(totalBeats) && Math.abs(meta.totalBeats - totalBeats) > 0.05) {
      failures.push(`Metadata totalBeats (${meta.totalBeats}) !== score totalBeats (${totalBeats})`);
    }
    if (Number.isFinite(meta.pickupBeats) && Math.abs(meta.pickupBeats - pickupBeats) > 1e-3) {
      failures.push(`Metadata pickupBeats (${meta.pickupBeats}) !== score pickupBeats (${pickupBeats})`);
    }
  }

  // =========================================================================
  // GATE 3: Hand conflicts, ergonomics & fingering
  // =========================================================================
  // 3a. sameKey conflicts (same-hand dup < 0.05, same-hand sustain overlap, cross-hand simul < 0.05, cross-hand sustain overlap > 1e-6)
  let dupSameHandSameKey = 0;
  let overlapSameHandSameKey = 0;
  let simulCrossHandSameKey = 0;
  let overlapCrossHandSameKey = 0;
  const sameKeySamples = [];

  const byMidi = new Map();
  for (const n of notes) {
    let arr = byMidi.get(n.midi);
    if (!arr) {
      arr = [];
      byMidi.set(n.midi, arr);
    }
    arr.push(n);
  }
  for (const [midi, list] of byMidi.entries()) {
    list.sort((a, b) => a.startBeat - b.startBeat || (a.hand < b.hand ? -1 : a.hand > b.hand ? 1 : 0));
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const ds = b.startBeat - a.startBeat;
        if (a.hand === b.hand) {
          if (ds < SIMUL_BEAT_EPS) {
            dupSameHandSameKey++;
            if (sameKeySamples.length < 5) sameKeySamples.push(`dup(${a.hand}) m=${midi} b=${a.startBeat}/${b.startBeat}`);
          } else if (a.startBeat + a.durationBeats > b.startBeat + 1e-3) {
            overlapSameHandSameKey++;
            if (sameKeySamples.length < 5) sameKeySamples.push(`sameHandOverlap(${a.hand}) m=${midi} ${a.startBeat}+${a.durationBeats}>${b.startBeat}`);
          } else if (ds > MAX_SUSTAIN_DURATION_BEATS) {
            break;
          }
        } else if (ds < SIMUL_BEAT_EPS) {
          simulCrossHandSameKey++;
          if (sameKeySamples.length < 5) sameKeySamples.push(`simul(${a.hand}/${b.hand}) m=${midi} b=${a.startBeat}/${b.startBeat}`);
        } else if (a.startBeat + a.durationBeats > b.startBeat + OVERLAP_BEAT_EPS) {
          overlapCrossHandSameKey++;
          if (sameKeySamples.length < 5) sameKeySamples.push(`overlap(${a.hand}->${b.hand}) m=${midi} ${a.startBeat}+${a.durationBeats}>${b.startBeat}`);
        } else if (ds > MAX_SUSTAIN_DURATION_BEATS) {
          break;
        }
      }
    }
  }
  const sameKeyTotal = dupSameHandSameKey + overlapSameHandSameKey + simulCrossHandSameKey + overlapCrossHandSameKey;
  if (sameKeyTotal > 0) {
    failures.push(
      `sameKey conflicts=${sameKeyTotal} (sameHandDup=${dupSameHandSameKey}, sameHandOverlap=${overlapSameHandSameKey}, crossHandSimul=${simulCrossHandSameKey}, crossHandOverlap=${overlapCrossHandSameKey}; samples: ${sameKeySamples.join('; ')})`,
    );
  }

  // 3b. rhStealsLhAccomp for pop/modern/ost/beginner
  let rhStealsCount = 0;
  if (['pop', 'modern', 'ost', 'beginner'].includes(resolvedCategory)) {
    const steals = detectRhStealsLhAccomp(notes);
    rhStealsCount = steals.count;
    if (rhStealsCount > 0) {
      failures.push(`rhStealsLhAccomp=${rhStealsCount} notes (samples: ${steals.samples.join('; ')})`);
    }
  }

  // 3c. Non-crossover hand inversion (max(left.midi) > min(right.midi) at same onset)
  const onsetGroupsBoth = [];
  for (const n of notes) {
    const last = onsetGroupsBoth[onsetGroupsBoth.length - 1];
    if (last && n.startBeat - last.beat <= 0.04) {
      last.notes.push(n);
    } else {
      onsetGroupsBoth.push({ beat: n.startBeat, notes: [n] });
    }
  }
  let handInversionCount = 0;
  const inversionSamples = [];
  for (const grp of onsetGroupsBoth) {
    let maxL = -Infinity;
    let minR = Infinity;
    for (const n of grp.notes) {
      if (n.isCrossover) continue;
      if (n.hand === 'left' && n.midi > maxL) maxL = n.midi;
      if (n.hand === 'right' && n.midi < minR) minR = n.midi;
    }
    if (maxL > -Infinity && minR < Infinity && maxL > minR) {
      handInversionCount++;
      if (inversionSamples.length < 5) {
        inversionSamples.push(`beat=${grp.beat.toFixed(2)} L=${maxL}>R=${minR}`);
      }
    }
  }
  if (handInversionCount > 0) {
    if (resolvedCategory === 'classical') {
      warnings.push(`Classical hand crossing without isCrossover flag at ${handInversionCount} onset(s): ${inversionSamples.join('; ')}`);
    } else {
      failures.push(`Non-crossover hand inversion (max(L) > min(R)) at ${handInversionCount} onset(s): ${inversionSamples.join('; ')}`);
    }
  }

  // 3d. Per-hand polyphony, simultaneous onset span, finger uniqueness/monotonicity, cross-beat sustain span
  let maxPolyphony = 0;
  let polyphonyViolations = 0;
  let maxOnsetSpan = 0;
  let onsetSpanHardViolations = 0;
  let onsetSpanWarnCount = 0;
  let dupFingerCount = 0;
  let invertedFingerCount = 0;
  let maxCrossBeatSpan = 0;
  let crossBeatSpanViolations = 0;
  const ergoSamples = [];

  for (const hand of ['left', 'right']) {
    const handNotes = notes.filter((n) => n.hand === hand);
    if (handNotes.length === 0) continue;

    // Group simultaneous onsets within HAND_ANCHOR_WINDOW_BEATS
    const onsetBuckets = [];
    for (const n of handNotes) {
      const last = onsetBuckets[onsetBuckets.length - 1];
      if (last && n.startBeat - last.beat <= HAND_ANCHOR_WINDOW_BEATS + 1e-6) {
        last.notes.push(n);
      } else {
        onsetBuckets.push({ beat: n.startBeat, notes: [n] });
      }
    }

    for (const bkt of onsetBuckets) {
      const arr = bkt.notes.slice().sort((a, b) => a.midi - b.midi);
      // Deduplicate by midi (same-key already caught above)
      const uniqueByMidi = [];
      for (const n of arr) {
        if (uniqueByMidi.length === 0 || uniqueByMidi[uniqueByMidi.length - 1].midi !== n.midi) {
          uniqueByMidi.push(n);
        }
      }
      if (uniqueByMidi.length > maxPolyphony) maxPolyphony = uniqueByMidi.length;
      if (uniqueByMidi.length > MAX_HAND_POLYPHONY) {
        polyphonyViolations++;
        if (ergoSamples.length < 6) ergoSamples.push(`poly=${uniqueByMidi.length} (${hand} @ ${bkt.beat.toFixed(2)})`);
      }

      if (uniqueByMidi.length >= 2) {
        const span = uniqueByMidi[uniqueByMidi.length - 1].midi - uniqueByMidi[0].midi;
        if (span > maxOnsetSpan) maxOnsetSpan = span;
        if (span > MAX_ONSET_SPAN_HARD) {
          onsetSpanHardViolations++;
          if (ergoSamples.length < 6) ergoSamples.push(`onsetSpan=${span}st (${hand} @ ${bkt.beat.toFixed(2)})`);
        } else if (span > MAX_ONSET_SPAN_WARN) {
          onsetSpanWarnCount++;
        }

        // Check duplicate / inverted fingers for truly simultaneous notes (<= 0.02 beat apart)
        const strictSimul = [];
        for (const n of uniqueByMidi) {
          const lastGrp = strictSimul[strictSimul.length - 1];
          if (lastGrp && Math.abs(n.startBeat - lastGrp[0].startBeat) <= 0.02) {
            lastGrp.push(n);
          } else {
            strictSimul.push([n]);
          }
        }
        for (const sg of strictSimul) {
          if (sg.length < 2) continue;
          const sortedSg = sg.slice().sort((a, b) => a.midi - b.midi);
          const fSet = new Set();
          let hasDup = false;
          let hasInv = false;
          for (let k = 0; k < sortedSg.length; k++) {
            const f = sortedSg[k].finger;
            if (!Number.isInteger(f)) continue;
            if (fSet.has(f)) hasDup = true;
            fSet.add(f);
            if (k > 0 && Number.isInteger(sortedSg[k - 1].finger)) {
              const prevF = sortedSg[k - 1].finger;
              if (hand === 'right' && f < prevF) hasInv = true;
              if (hand === 'left' && f > prevF) hasInv = true;
            }
          }
          if (hasDup) {
            dupFingerCount++;
            if (ergoSamples.length < 6) {
              ergoSamples.push(`dupFinger(${hand} @ ${bkt.beat.toFixed(2)} f=[${sortedSg.map((x) => x.finger)}])`);
            }
          }
          if (hasInv) {
            invertedFingerCount++;
            if (ergoSamples.length < 6) {
              ergoSamples.push(`invFinger(${hand} @ ${bkt.beat.toFixed(2)} m=[${sortedSg.map((x) => x.midi)}] f=[${sortedSg.map((x) => x.finger)}])`);
            }
          }
        }
      }
    }

    // Cross-beat sustain span at every onset beat
    const distinctBeats = [...new Set(handNotes.map((n) => n.startBeat))].sort((a, b) => a - b);
    let scanStart = 0;
    for (const b of distinctBeats) {
      while (scanStart < handNotes.length && handNotes[scanStart].startBeat + MAX_SUSTAIN_DURATION_BEATS < b) {
        scanStart++;
      }
      const active = [];
      for (let i = scanStart; i < handNotes.length; i++) {
        const n = handNotes[i];
        if (n.startBeat > b + HAND_ANCHOR_WINDOW_BEATS + 1e-6) break;
        if (n.startBeat + n.durationBeats > b + 0.02 + 1e-6) {
          active.push(n);
        }
      }
      if (active.length < 2) continue;
      // Check if all active notes are from the same onset bucket (already checked by onset span)
      const minStart = Math.min(...active.map((n) => n.startBeat));
      const maxStart = Math.max(...active.map((n) => n.startBeat));
      if (maxStart - minStart <= HAND_ANCHOR_WINDOW_BEATS + 1e-6) continue;

      let minM = Infinity;
      let maxM = -Infinity;
      for (const n of active) {
        if (n.midi < minM) minM = n.midi;
        if (n.midi > maxM) maxM = n.midi;
      }
      const span = maxM - minM;
      if (span > maxCrossBeatSpan) maxCrossBeatSpan = span;
      if (span > MAX_CROSS_BEAT_SPAN) {
        if (!isLegalRolledChord(active)) {
          crossBeatSpanViolations++;
          if (ergoSamples.length < 6) {
            ergoSamples.push(`crossBeatSpan=${span}st (${hand} @ ${b.toFixed(2)} midis=[${active.map((x) => x.midi)}])`);
          }
        }
      }
    }
  }

  // Now evaluate flat velocity check (after knowing leftCount, rightCount, maxPolyphony)
  const isSingleHandMonophonicBeginner =
    resolvedCategory === 'beginner' && (leftCount === 0 || rightCount === 0) && maxPolyphony <= 1;
  if (velRange < 0.01) {
    if (isSingleHandMonophonicBeginner) {
      warnings.push(`Flat velocity (${minVel.toFixed(2)}) on single-hand monophonic beginner piece`);
    } else {
      failures.push(
        `Flat/constant velocity across entire piece (min=${minVel.toFixed(3)}, max=${maxVel.toFixed(3)}, unique=${distinctVelRounded.size}); breaks extractLeadMelody dynamic contrast`,
      );
    }
  } else if (velRange < 0.05 && leftCount > 0 && rightCount > 0) {
    warnings.push(`Very narrow velocity range (${minVel.toFixed(2)}..${maxVel.toFixed(2)}) on two-hand score`);
  }

  if (polyphonyViolations > 0) failures.push(`Per-hand polyphony > ${MAX_HAND_POLYPHONY} at ${polyphonyViolations} onset(s)`);
  if (onsetSpanHardViolations > 0) failures.push(`Simultaneous onset span > ${MAX_ONSET_SPAN_HARD}st at ${onsetSpanHardViolations} onset(s) (max=${maxOnsetSpan}st)`);
  if (onsetSpanWarnCount > 0) warnings.push(`Simultaneous onset span 13..14st at ${onsetSpanWarnCount} onset(s) (prefer <= 12st)`);
  if (dupFingerCount > 0) failures.push(`Same-onset duplicate finger numbers at ${dupFingerCount} onset(s)`);
  if (invertedFingerCount > 0) failures.push(`Same-onset inverted finger numbers at ${invertedFingerCount} onset(s)`);
  if (crossBeatSpanViolations > 0) failures.push(`Cross-beat sustain span > ${MAX_CROSS_BEAT_SPAN}st (non-rolled) at ${crossBeatSpanViolations} beat(s) (max=${maxCrossBeatSpan}st)`);
  if (ergoSamples.length > 0 && (polyphonyViolations > 0 || onsetSpanHardViolations > 0 || dupFingerCount > 0 || invertedFingerCount > 0 || crossBeatSpanViolations > 0)) {
    failures.push(`Ergonomics/fingering samples: ${ergoSamples.join('; ')}`);
  }

  // =========================================================================
  // GATE 4: Lead melody extraction (extractLeadMelody)
  // =========================================================================
  let leadCount = 0;
  let leadBadOverlap = 0;
  try {
    const keySignature = meta?.keySignature || score.keySignature || { tonic: 'C', mode: 'major', sharps: 0 };
    const lead = extractLeadMelody({
      ...score,
      notes,
      keySignature,
    });
    leadCount = Array.isArray(lead) ? lead.length : 0;
    if (leadCount === 0) {
      failures.push('extractLeadMelody returned EMPTY (0 notes)');
    } else {
      for (let i = 0; i < lead.length; i++) {
        const cur = lead[i];
        if (!Number.isFinite(cur.startBeat) || !Number.isFinite(cur.durationBeats) || cur.durationBeats <= 0) {
          leadBadOverlap++;
        }
        if (i + 1 < lead.length) {
          const next = lead[i + 1];
          if (cur.startBeat > next.startBeat + 1e-6 || cur.startBeat + cur.durationBeats > next.startBeat + 1e-6) {
            leadBadOverlap++;
          }
        }
      }
      if (leadBadOverlap > 0) {
        failures.push(`extractLeadMelody BAD_OVERLAP=${leadBadOverlap}`);
      }
    }
  } catch (err) {
    failures.push(`extractLeadMelody threw error: ${err.message}`);
  }

  // =========================================================================
  // GATE 5: Metadata, copy, slug & duplicate checks
  // =========================================================================
  if (meta) {
    if (meta.category && !VALID_CATEGORIES.has(meta.category)) {
      failures.push(`Invalid category '${meta.category}'`);
    }
    if (meta.bpm !== undefined && (!Number.isFinite(meta.bpm) || meta.bpm < 20 || meta.bpm > 300)) {
      failures.push(`Invalid bpm: ${meta.bpm}`);
    }
    if (meta.timeSignature) {
      const { numerator, denominator } = meta.timeSignature;
      if (!Number.isInteger(numerator) || numerator <= 0 || ![1, 2, 4, 8, 16].includes(denominator)) {
        failures.push(`Invalid timeSignature: ${JSON.stringify(meta.timeSignature)}`);
      }
    }
    if (meta.keySignature) {
      const ks = meta.keySignature;
      if (
        typeof ks.tonic !== 'string' ||
        !ks.tonic.trim() ||
        !['major', 'minor'].includes(ks.mode) ||
        !Number.isInteger(ks.sharps) ||
        ks.sharps < -7 ||
        ks.sharps > 7
      ) {
        failures.push(`Invalid keySignature: ${JSON.stringify(ks)}`);
      }
    }
    if (meta.tempoMarking !== undefined) {
      const zh = typeof meta.tempoMarking === 'string' ? getTempoMarkingZh(meta.tempoMarking) : '';
      if (!zh) {
        failures.push(`tempoMarking '${meta.tempoMarking}' not recognized by src/utils/musicTheory.ts (TEMPO_MARKING_ZH / TEMPO_WORD_ZH)`);
      }
    }

    // Copy & boilerplate check across Zh/En text fields
    const zhTexts = [
      meta.description,
      meta.detailedIntro,
      ...(Array.isArray(meta.practiceTips) ? meta.practiceTips : []),
      ...(Array.isArray(meta.techniqueFocus) ? meta.techniqueFocus : []),
    ].filter((s) => typeof s === 'string');

    const enObj = meta.metaEn || null;
    const enTexts = [
      meta.titleEn,
      enObj?.detailedIntro,
      enObj?.eraOrStyle,
      enObj?.year,
      enObj?.originalLang,
      enObj?.catalogOpus,
      ...(Array.isArray(enObj?.practiceTips) ? enObj.practiceTips : []),
      ...(Array.isArray(enObj?.techniqueFocus) ? enObj.techniqueFocus : []),
    ].filter((s) => typeof s === 'string');

    const allCopy = [...zhTexts, ...enTexts].join('\n');
    for (const phrase of BANNED_COPY) {
      if (allCopy.includes(phrase)) {
        failures.push(`BANNED_COPY phrase detected: "${phrase}"`);
      }
    }
    for (const pat of COPY_TECH_LEAK_PATTERNS) {
      if (pat.regex.test(allCopy)) {
        failures.push(`Disallowed technical/format/tool leak in copy: ${pat.label}`);
      }
    }

    // Zero CJK in English metadata
    for (const [label, val] of [
      ['titleEn', meta.titleEn],
      ['metaEn.detailedIntro', enObj?.detailedIntro],
      ['metaEn.eraOrStyle', enObj?.eraOrStyle],
      ['metaEn.year', enObj?.year],
      ['metaEn.originalLang', enObj?.originalLang],
      ['metaEn.catalogOpus', enObj?.catalogOpus],
    ]) {
      if (typeof val === 'string' && CJK_REGEX.test(val)) {
        failures.push(`CJK character found in English field ${label}`);
      }
    }
    if (Array.isArray(enObj?.practiceTips)) {
      enObj.practiceTips.forEach((tip, idx) => {
        if (typeof tip === 'string' && CJK_REGEX.test(tip)) {
          failures.push(`CJK character found in English field metaEn.practiceTips[${idx}]`);
        }
      });
    }
    if (Array.isArray(enObj?.techniqueFocus)) {
      enObj.techniqueFocus.forEach((tf, idx) => {
        if (typeof tf === 'string' && CJK_REGEX.test(tf)) {
          failures.push(`CJK character found in English field metaEn.techniqueFocus[${idx}]`);
        }
      });
    }

    // Check composer EN mapping if composer contains CJK
    if (typeof meta.composer === 'string' && CJK_REGEX.test(meta.composer) && batchContext) {
      const reg = loadExistingRegistry();
      const newComp = batchContext.newComposersEn || {};
      // Extract pure Chinese prefix or full string
      const zhOnly = meta.composer.trim();
      const hasEnSuffix = /[A-Za-z]{2,}/.test(zhOnly);
      if (!hasEnSuffix && !reg.knownComposersEn.has(zhOnly) && !newComp[zhOnly]) {
        warnings.push(`Composer '${zhOnly}' has CJK without KNOWN_COMPOSER_EN or registry.newComposersEn mapping`);
      }
    }
  }

  // Slug validation
  if (resolvedSlug !== null) {
    if (typeof resolvedSlug !== 'string' || !SLUG_REGEX.test(resolvedSlug)) {
      failures.push(`Invalid kebab-case slug: '${resolvedSlug}'`);
    }
  } else if (batchContext) {
    failures.push(`Missing slug in registry.json for song '${resolvedId}'`);
  }

  // Duplicate ID / slug checks against existing catalog
  if (existingCheck) {
    const reg = loadExistingRegistry();
    if (reg.existingIds.has(resolvedId)) {
      failures.push(`Duplicate song ID '${resolvedId}' already exists in PianoVis catalog`);
    }
    if (resolvedSlug && reg.existingSlugs.has(resolvedSlug)) {
      failures.push(`Duplicate slug '${resolvedSlug}' already used by existing song '${reg.existingSlugs.get(resolvedSlug)}'`);
    }
  }

  // =========================================================================
  // GATE 3e: Hand-key alignment (--check-hands)
  // =========================================================================
  let handAudit = null;
  if (checkHands) {
    if (!scorePath) {
      failures.push('--check-hands requires a scorePath on disk');
    } else if (nonFiniteCount === 0 && outOfMidiRangeCount === 0 && invalidHandCount === 0 && invalidFingerCount === 0) {
      handAudit = await runHandKeyAlignmentCheck(scorePath, resolvedId, meta);
      if (!handAudit.passed) {
        const reasons = [];
        if (handAudit.error) reasons.push(handAudit.error);
        if (!handAudit.offlinePassed) reasons.push('Offline Verdict: FAIL');
        if (!handAudit.multiframePassed) reasons.push('Multi-Frame Verdict: FAIL');
        if (handAudit.ghostKeys > 0) reasons.push(`ghostKeys=${handAudit.ghostKeys}`);
        if (handAudit.fingerConflicts > 0) reasons.push(`fingerConflicts=${handAudit.fingerConflicts}`);
        if (handAudit.fingerInversions > 0) reasons.push(`fingerInversions=${handAudit.fingerInversions}`);
        if (handAudit.oobX > 0) reasons.push(`oobX=${handAudit.oobX}`);
        if (handAudit.oobBlackZ > 0) reasons.push(`oobBlackZ=${handAudit.oobBlackZ}`);
        if (handAudit.unreasonableRescues > 0) reasons.push(`unreasonableRescues=${handAudit.unreasonableRescues}`);
        if (handAudit.excessiveSpans > 0) reasons.push(`excessiveSpans=${handAudit.excessiveSpans}`);
        if (handAudit.dipHyperext > 0) reasons.push(`dipHyperext=${handAudit.dipHyperext}`);
        if (handAudit.biomechanics) {
          for (const [k, v] of Object.entries(handAudit.biomechanics)) {
            if (typeof v === 'number' && v > 0) reasons.push(`bm.${k}=${v}`);
          }
        }
        if (handAudit.multiframeIssues) {
          for (const [k, v] of Object.entries(handAudit.multiframeIssues)) {
            if (typeof v === 'number' && v > 0) reasons.push(`mf.${k}=${v}`);
          }
        }
        failures.push(`Hand-key alignment FAILED (${reasons.join(', ')})`);
      }
    } else {
      failures.push('Skipped --check-hands due to fundamental note format errors (non-finite/MIDI/hand/finger)');
    }
  }

  Object.assign(metrics, {
    noteCount: rawNotes.length,
    leftCount,
    rightCount,
    distinctPitches: pitchSet.size,
    totalBeats,
    firstBeat: Number(firstBeat.toFixed(4)),
    maxEndBeat: Number(maxEndBeat.toFixed(4)),
    pickupBeats,
    beatsPerMeasure,
    minVel: Number.isFinite(minVel) ? Number(minVel.toFixed(3)) : null,
    maxVel: Number.isFinite(maxVel) ? Number(maxVel.toFixed(3)) : null,
    velRange: Number(velRange.toFixed(3)),
    offGridPct: Number(offGridPct.toFixed(2)),
    offBothPct: Number(offBothPct.toFixed(2)),
    offGridDurPct: Number(offGridDurPct.toFixed(2)),
    microEntropyNorm: Number(microEntropyNorm.toFixed(3)),
    semitoneClusterPct: Number(semitoneClusterPct.toFixed(2)),
    sameKeyTotal,
    rhStealsLhAccomp: rhStealsCount,
    handInversionCount,
    maxPolyphony,
    maxOnsetSpan,
    maxCrossBeatSpan,
    leadMelodyCount: leadCount,
    leadBadOverlap,
    handAudit,
  });

  return {
    id: resolvedId,
    category: resolvedCategory,
    slug: resolvedSlug,
    scorePath,
    passed: failures.length === 0,
    failures,
    warnings,
    metrics,
  };
}

/**
 * Audit an entire staged batch directory (`staging/<bucket>`).
 */
export async function auditBatch({
  batchDir,
  checkHands = false,
  existingCheck = true,
  handsConcurrency = 4,
}) {
  const absDir = path.resolve(batchDir);
  const batchErrors = [];
  const batchWarnings = [];

  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
    return {
      batchDir: absDir,
      passed: false,
      total: 0,
      passedCount: 0,
      failedCount: 0,
      batchErrors: [`Batch directory not found: ${absDir}`],
      batchWarnings: [],
      results: [],
    };
  }

  const scoresDir = path.join(absDir, 'scores');
  if (!fs.existsSync(scoresDir)) {
    return {
      batchDir: absDir,
      passed: false,
      total: 0,
      passedCount: 0,
      failedCount: 0,
      batchErrors: [`Missing scores/ subdirectory in ${absDir}`],
      batchWarnings: [],
      results: [],
    };
  }

  const scoreFiles = fs
    .readdirSync(scoresDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  if (scoreFiles.length === 0) {
    return {
      batchDir: absDir,
      passed: false,
      total: 0,
      passedCount: 0,
      failedCount: 0,
      batchErrors: [`No *.json files found in ${scoresDir}`],
      batchWarnings: [],
      results: [],
    };
  }

  // Load optional registry.json
  let registry = null;
  const regPath = path.join(absDir, 'registry.json');
  if (fs.existsSync(regPath)) {
    try {
      registry = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    } catch (err) {
      batchErrors.push(`Failed to parse registry.json: ${err.message}`);
    }
  } else {
    batchWarnings.push('Missing registry.json in batch directory');
  }

  // Load optional catalog.ts, details.ts, metaEn.ts
  const catalogById = new Map();
  const catalogPath = path.join(absDir, 'catalog.ts');
  if (fs.existsSync(catalogPath)) {
    try {
      const mod = await importTsDataModule(catalogPath);
      const arr = Object.values(mod).find((v) => Array.isArray(v));
      if (!arr) {
        batchErrors.push('catalog.ts did not export an array');
      } else {
        for (const entry of arr) {
          if (!entry?.id) {
            batchErrors.push('catalog.ts contains an entry without id');
            continue;
          }
          if (catalogById.has(entry.id)) {
            batchErrors.push(`Duplicate id '${entry.id}' inside catalog.ts`);
          }
          catalogById.set(entry.id, entry);
        }
      }
    } catch (err) {
      batchErrors.push(`Failed to load catalog.ts: ${err.message}`);
    }
  } else {
    batchWarnings.push('Missing catalog.ts in batch directory');
  }

  let detailsById = {};
  const detailsPath = path.join(absDir, 'details.ts');
  if (fs.existsSync(detailsPath)) {
    try {
      const mod = await importTsDataModule(detailsPath);
      const obj = Object.values(mod).find((v) => v && typeof v === 'object' && !Array.isArray(v));
      if (!obj) batchErrors.push('details.ts did not export a record object');
      else detailsById = obj;
    } catch (err) {
      batchErrors.push(`Failed to load details.ts: ${err.message}`);
    }
  }

  let metaEnById = {};
  const metaEnPath = path.join(absDir, 'metaEn.ts');
  if (fs.existsSync(metaEnPath)) {
    try {
      const mod = await importTsDataModule(metaEnPath);
      const obj = Object.values(mod).find((v) => v && typeof v === 'object' && !Array.isArray(v));
      if (!obj) batchErrors.push('metaEn.ts did not export a record object');
      else metaEnById = obj;
    } catch (err) {
      batchErrors.push(`Failed to load metaEn.ts: ${err.message}`);
    }
  }

  const scoreIds = new Set(scoreFiles.map((f) => path.basename(f, '.json')));

  // Cross-check batch consistency
  if (catalogById.size > 0) {
    for (const id of scoreIds) {
      if (!catalogById.has(id)) batchErrors.push(`Score '${id}.json' missing from catalog.ts`);
    }
    for (const id of catalogById.keys()) {
      if (!scoreIds.has(id)) batchErrors.push(`catalog.ts entry '${id}' has no matching scores/${id}.json`);
    }
  }
  if (fs.existsSync(detailsPath)) {
    for (const id of scoreIds) {
      if (!detailsById[id]) batchErrors.push(`Score '${id}' missing from details.ts`);
    }
  }
  if (fs.existsSync(metaEnPath)) {
    for (const id of scoreIds) {
      if (!metaEnById[id]) batchErrors.push(`Score '${id}' missing from metaEn.ts`);
    }
  }

  // Check duplicate slugs inside the batch itself
  const slugsMap = registry?.slugs || {};
  const slugOwners = new Map();
  for (const [id, slug] of Object.entries(slugsMap)) {
    if (!scoreIds.has(id)) {
      batchWarnings.push(`registry.json slug entry '${id}' has no matching scores/${id}.json`);
    }
    if (slugOwners.has(slug)) {
      batchErrors.push(`Duplicate slug '${slug}' within batch (${slugOwners.get(slug)} and ${id})`);
    } else {
      slugOwners.set(slug, id);
    }
  }

  // Check newComposersEn for CJK leaks in English values
  if (registry?.newComposersEn && typeof registry.newComposersEn === 'object') {
    for (const [zh, en] of Object.entries(registry.newComposersEn)) {
      if (typeof en !== 'string' || !en.trim() || CJK_REGEX.test(en)) {
        batchErrors.push(`registry.json newComposersEn['${zh}'] must be non-empty pure English (got '${en}')`);
      }
    }
  }

  const batchContext = {
    newComposersEn: registry?.newComposersEn || {},
  };

  // Run per-song audits (with bounded concurrency for --check-hands)
  const concurrency = Math.max(1, Math.min(8, Number(handsConcurrency) || 4));
  const results = new Array(scoreFiles.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= scoreFiles.length) break;
      const file = scoreFiles[idx];
      const id = path.basename(file, '.json');
      const scorePath = path.join(scoresDir, file);
      const catEntry = catalogById.get(id) || null;
      const detEntry = detailsById[id] || null;
      const enEntry = metaEnById[id] || null;
      const slug = slugsMap[id] ?? null;

      const combinedMeta =
        catEntry || detEntry || enEntry
          ? {
              ...(catEntry || {}),
              detailedIntro: detEntry?.detailedIntro ?? catEntry?.detailedIntro,
              practiceTips: detEntry?.practiceTips ?? catEntry?.practiceTips,
              eraOrStyle: detEntry?.eraOrStyle,
              year: detEntry?.year,
              names: detEntry?.names,
              metaEn: enEntry || undefined,
              slug,
            }
          : null;

      const res = await auditScore({
        scorePath,
        id,
        category: catEntry?.category ?? null,
        slug,
        meta: combinedMeta,
        checkHands,
        existingCheck,
        batchContext,
      });

      // Validate catalog scoreUrl matches /scores/<id>.json
      if (catEntry && catEntry.scoreUrl !== `/scores/${id}.json`) {
        res.failures.push(`catalog.ts scoreUrl '${catEntry.scoreUrl}' must be '/scores/${id}.json'`);
        res.passed = false;
      }
      // Validate detailedIntro & practiceTips presence when details.ts exists
      if (detEntry) {
        if (typeof detEntry.detailedIntro !== 'string' || detEntry.detailedIntro.trim().length < 15) {
          res.failures.push('details.ts detailedIntro is missing or too short');
          res.passed = false;
        }
        if (!Array.isArray(detEntry.practiceTips) || detEntry.practiceTips.length === 0) {
          res.failures.push('details.ts practiceTips must be a non-empty array');
          res.passed = false;
        }
      }
      if (enEntry) {
        if (typeof enEntry.detailedIntro !== 'string' || enEntry.detailedIntro.trim().length < 15) {
          res.failures.push('metaEn.ts detailedIntro is missing or too short');
          res.passed = false;
        }
        if (!Array.isArray(enEntry.practiceTips) || enEntry.practiceTips.length === 0) {
          res.failures.push('metaEn.ts practiceTips must be a non-empty array');
          res.passed = false;
        }
      }

      results[idx] = res;
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, scoreFiles.length) }, () => worker());
  await Promise.all(workers);

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const passed = batchErrors.length === 0 && failedCount === 0;

  return {
    batchDir: absDir,
    passed,
    total: results.length,
    passedCount,
    failedCount,
    batchErrors,
    batchWarnings,
    results,
  };
}

// =========================================================================
// CLI parser & entry point
// =========================================================================
function parseCliArgs(argv) {
  const opts = {
    score: null,
    batch: null,
    id: null,
    category: null,
    slug: null,
    meta: null,
    checkHands: false,
    handsConcurrency: 4,
    existingCheck: null, // auto-decided if null
    json: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--score') opts.score = argv[++i];
    else if (a === '--batch') opts.batch = argv[++i];
    else if (a === '--id') opts.id = argv[++i];
    else if (a === '--category') opts.category = argv[++i];
    else if (a === '--slug') opts.slug = argv[++i];
    else if (a === '--meta') opts.meta = argv[++i];
    else if (a === '--check-hands') opts.checkHands = true;
    else if (a === '--hands-concurrency') opts.handsConcurrency = Number(argv[++i]) || 4;
    else if (a === '--existing-check') opts.existingCheck = true;
    else if (a === '--no-existing-check') opts.existingCheck = false;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log(`Usage:
  node scripts/audit_candidate_score.mjs --score <path> [--id <id>] [--category <cat>] [--slug <slug>] [--meta <json|file>] [--check-hands] [--existing-check|--no-existing-check] [--json]
  node scripts/audit_candidate_score.mjs --batch <dir> [--check-hands] [--hands-concurrency <N>] [--no-existing-check] [--json]`);
      process.exit(0);
    }
  }
  return opts;
}

function parseMetaArg(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }
  return JSON.parse(fs.readFileSync(path.resolve(trimmed), 'utf8'));
}

function printHumanSingle(res) {
  const tag = res.passed ? 'PASS' : 'FAIL';
  console.log(`[audit] ${tag} ${res.id} (category=${res.category}, notes=${res.metrics.noteCount ?? 0}, offGrid=${res.metrics.offGridPct ?? '-'}%, semi=${res.metrics.semitoneClusterPct ?? '-'}%, lead=${res.metrics.leadMelodyCount ?? '-'})`);
  for (const w of res.warnings) console.warn(`  WARN: ${w}`);
  for (const f of res.failures) console.error(`  FAIL: ${f}`);
}

function printHumanBatch(report) {
  console.log(`[audit-batch] ${report.passed ? 'PASS' : 'FAIL'} dir=${report.batchDir} total=${report.total} passed=${report.passedCount} failed=${report.failedCount}`);
  for (const w of report.batchWarnings) console.warn(`  BATCH WARN: ${w}`);
  for (const e of report.batchErrors) console.error(`  BATCH FAIL: ${e}`);
  for (const r of report.results) {
    if (!r.passed || r.warnings.length > 0) {
      printHumanSingle(r);
    }
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (!opts.score && !opts.batch) {
    console.error('Error: must provide either --score <path> or --batch <dir>');
    process.exit(2);
  }

  if (opts.batch) {
    const existingCheck = opts.existingCheck === null ? true : opts.existingCheck;
    const report = await auditBatch({
      batchDir: opts.batch,
      checkHands: opts.checkHands,
      existingCheck,
      handsConcurrency: opts.handsConcurrency,
    });
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      printHumanBatch(report);
    }
    process.exit(report.passed ? 0 : 1);
  } else {
    const absScore = path.resolve(opts.score);
    const inPublicScores = path.dirname(absScore) === path.join(ROOT, 'public/scores');
    const existingCheck = opts.existingCheck === null ? !inPublicScores : opts.existingCheck;
    const meta = parseMetaArg(opts.meta);
    const res = await auditScore({
      scorePath: absScore,
      id: opts.id,
      category: opts.category,
      slug: opts.slug,
      meta,
      checkHands: opts.checkHands,
      existingCheck,
    });
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      printHumanSingle(res);
    }
    process.exit(res.passed ? 0 : 1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error('[audit fatal]', err);
    process.exit(2);
  });
}
