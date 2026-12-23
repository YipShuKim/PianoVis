#!/usr/bin/env node
/**
 * Solidify verified 3D-physics-aware fingerings (`1..5`) into:
 *   - Built-in TypeScript scores (`src/data/songs/*.ts`)
 *   - External JSON score files (`public/scores/*.json`)
 *
 * Strictly preserves:
 *   - Non-finger JSON bytes (`mask(current) === mask(original)` across whitespace, line endings,
 *     "hand", timestamps, and `preview`).
 *   - `public/scores/etude-hanon-1.json` and curated Urtext scores tested in
 *     `scripts/etude_fingering.test.mjs` and `scripts/fingering_benchmark.test.mjs`
 *     (`etude-hanon-*`, `etude-czerny-*`, `etude-burg-*`, `etude-beyer-*`, `cls-bach-*`, `mxl-chopin-nocturne`).
 *   - `BUILTIN_COUNT = 5` and `src/data/builtinSongPreviews.json`.
 *   - Never creates `public/previews/song-previews.v1.bin` or `public/scores-manifest.json`.
 *
 * Usage:
 *   node scripts/solidify_score_fingerings.mjs [--dry-run] [--check] [--workers <n>] [--song <id>] [--verbose]
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { buildSync } from 'esbuild';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const FINGER_RE = /("finger":\s*)([1-5])(?=[,}])/g;
const maskJsonFingerDigits = (s) => s.replace(/("finger":\s*)[1-5](?=[,}])/g, '$1_');

const PRIMARY_TS_SONGS = new Set([
  'jingle-bells',
  'happy-birthday',
  'happy-new-year',
  'ode-to-joy',
  'two-tigers',
]);

const COMPACT_TS_SONGS = new Set([
  'canon-in-d',
  'chopin-nocturne',
  'fur-elise',
  'mariage-damour',
  'minuet-in-g',
  'moonlight-sonata',
  'turkish-march',
]);

const HELPER_FN_NAMES = new Set([
  'boomChuck',
  'albertiBar',
  'waltzBar',
  'brokenWaltz',
  'brokenBar',
  'frereJacquesVoice',
  'phrase',
]);

function isProtectedUrtextScore(id) {
  return (
    id.startsWith('etude-hanon-') ||
    id.startsWith('etude-czerny-') ||
    id.startsWith('etude-burg-') ||
    id.startsWith('etude-beyer-') ||
    id.startsWith('cls-bach-') ||
    id === 'mxl-chopin-nocturne'
  );
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    check: false,
    verbose: false,
    workers: null,
    songs: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') {
      opts.dryRun = true;
    } else if (a === '--check') {
      opts.check = true;
    } else if (a === '--verbose' || a === '-v') {
      opts.verbose = true;
    } else if (a === '--workers') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val < 1) throw new Error(`Invalid --workers value: ${argv[i]}`);
      opts.workers = Math.floor(val);
    } else if (a.startsWith('--workers=')) {
      const val = Number(a.slice('--workers='.length));
      if (!Number.isFinite(val) || val < 1) throw new Error(`Invalid --workers value: ${a}`);
      opts.workers = Math.floor(val);
    } else if (a === '--song') {
      const raw = argv[++i];
      if (!raw) throw new Error('Missing value after --song');
      for (const s of raw.split(',').map((x) => x.trim()).filter(Boolean)) opts.songs.push(s);
    } else if (a.startsWith('--song=')) {
      const raw = a.slice('--song='.length);
      for (const s of raw.split(',').map((x) => x.trim()).filter(Boolean)) opts.songs.push(s);
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: node scripts/solidify_score_fingerings.mjs [--dry-run] [--check] [--workers <n>] [--song <id>] [--verbose]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown CLI argument: ${a}`);
    }
  }
  return opts;
}

function fmtNum(v) {
  if (Number.isInteger(v)) return String(v);
  const rounded = Number(v.toFixed(6));
  return Math.abs(rounded - v) < 1e-9 ? String(rounded) : String(v);
}

function formatNoteCall(draft, finger) {
  const args = [
    fmtNum(draft.midi),
    fmtNum(draft.startBeat),
    fmtNum(draft.durationBeats),
    fmtNum(draft.velocity),
    `'${draft.hand}'`,
    String(finger),
  ];
  const extraParts = [];
  if (draft.accidental) extraParts.push(`accidental: '${draft.accidental}'`);
  if (draft.isCrossover) extraParts.push('isCrossover: true');
  if (extraParts.length > 0) {
    args.push(`{ ${extraParts.join(', ')} }`);
  }
  return `n(${args.join(', ')})`;
}

function getLineIndent(src, pos) {
  const lineStart = src.lastIndexOf('\n', pos - 1) + 1;
  const prefix = src.slice(lineStart, pos);
  const m = prefix.match(/^([ \t]*)/);
  return m ? m[1] : '  ';
}

function applyTextEdits(src, edits) {
  if (edits.length === 0) return src;
  const sorted = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
  let lastStart = Infinity;
  let out = src;
  for (const e of sorted) {
    if (e.end > lastStart) {
      throw new Error(`Overlapping TS source edits: [${e.start}, ${e.end}] vs ${lastStart}`);
    }
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
    lastStart = e.start;
  }
  return out;
}

function transpileAndEvalSongModule(src, filePath) {
  const { outputText } = ts.transpileModule(src, {
    fileName: filePath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', outputText);
  fn(mod.exports, mod);
  const exportedSong = Object.values(mod.exports).find(
    (v) => v && typeof v === 'object' && Array.isArray(v.notes),
  );
  if (!exportedSong) {
    throw new Error(`Failed to evaluate SongDefinition export from ${filePath}`);
  }
  return exportedSong;
}

function verifyUpdatedTsSong(updatedSrc, filePath, origSong, plannedFingerById) {
  const parsed = transpileAndEvalSongModule(updatedSrc, filePath);
  assert.equal(parsed.notes.length, origSong.notes.length, `${origSong.id}: note count changed`);
  for (let i = 0; i < origSong.notes.length; i++) {
    const a = origSong.notes[i];
    const b = parsed.notes[i];
    const targetFinger = plannedFingerById.get(a.id) ?? a.finger;
    assert.equal(b.id, a.id, `${origSong.id}: id mismatch at ${i}`);
    assert.equal(b.midi, a.midi, `${origSong.id}: midi mismatch at ${a.id}`);
    assert.ok(Math.abs(b.startBeat - a.startBeat) < 1e-9, `${origSong.id}: startBeat mismatch at ${a.id}`);
    assert.ok(Math.abs(b.durationBeats - a.durationBeats) < 1e-9, `${origSong.id}: durationBeats mismatch at ${a.id}`);
    assert.ok(Math.abs(b.velocity - a.velocity) < 1e-9, `${origSong.id}: velocity mismatch at ${a.id}`);
    assert.equal(b.hand, a.hand, `${origSong.id}: hand mismatch at ${a.id}`);
    assert.equal(b.accidental, a.accidental, `${origSong.id}: accidental mismatch at ${a.id}`);
    assert.equal(b.isCrossover, a.isCrossover, `${origSong.id}: isCrossover mismatch at ${a.id}`);
    assert.equal(b.finger, targetFinger, `${origSong.id}: finger mismatch at ${a.id}`);
  }
}

function updateCompactTsFile(filePath, song, plannedFingerById) {
  const src = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

  let noteDataArray = null;
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'NOTE_DATA' &&
      node.initializer &&
      ts.isArrayLiteralExpression(node.initializer)
    ) {
      noteDataArray = node.initializer;
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);

  if (!noteDataArray) {
    throw new Error(`Could not locate NOTE_DATA array in ${filePath}`);
  }
  assert.equal(
    noteDataArray.elements.length,
    song.notes.length,
    `${song.id}: NOTE_DATA length (${noteDataArray.elements.length}) != song.notes.length (${song.notes.length})`,
  );

  const edits = [];
  for (let i = 0; i < noteDataArray.elements.length; i++) {
    const tuple = noteDataArray.elements[i];
    if (!ts.isArrayLiteralExpression(tuple) || tuple.elements.length < 6) {
      throw new Error(`Invalid CompactNote tuple at index ${i} in ${filePath}`);
    }
    const fingerExpr = tuple.elements[5];
    const origFinger = song.notes[i].finger;
    const plannedFinger = plannedFingerById.get(song.notes[i].id) ?? origFinger;
    if (plannedFinger !== origFinger) {
      edits.push({
        start: fingerExpr.getStart(sf),
        end: fingerExpr.getEnd(),
        text: String(plannedFinger),
      });
    }
  }

  if (edits.length === 0) {
    return { changedCount: 0, updatedSrc: src };
  }

  const updatedSrc = applyTextEdits(src, edits);
  verifyUpdatedTsSong(updatedSrc, filePath, song, plannedFingerById);
  return { changedCount: edits.length, updatedSrc };
}

function isCallToIdent(node, name) {
  return ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name;
}

function collectDPushArgASTs(sf) {
  const pushCalls = [];
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'd' &&
      node.expression.name.text === 'push'
    ) {
      pushCalls.push(node);
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);

  const args = [];
  for (const call of pushCalls) {
    for (const arg of call.arguments) {
      args.push({ call, arg });
    }
  }
  return { pushCalls, args };
}

function evaluatePushArgDrafts(src, filePath, pushCalls) {
  const sf = ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const { pushCalls: sfPushCalls } = collectDPushArgASTs(sf);
  assert.equal(sfPushCalls.length, pushCalls.length);

  // Rewrite every d.push(a0, a1, ...) into __recordPush([[a0], [a1], ...]) preserving source order.
  const rewrites = [];
  let argCounter = 0;
  for (const call of sfPushCalls) {
    const wrappedArgs = call.arguments.map((arg) => {
      const idx = argCounter++;
      return `{ idx: ${idx}, items: [${arg.getText(sf)}] }`;
    });
    rewrites.push({
      start: call.getStart(sf),
      end: call.getEnd(),
      text: `__recordPush(${wrappedArgs.join(', ')})`,
    });
  }

  const rewrittenTs = applyTextEdits(src, rewrites);
  const { outputText } = ts.transpileModule(rewrittenTs, {
    fileName: filePath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });

  const argDrafts = new Map();
  const sandbox = {
    exports: {},
    module: { exports: {} },
    __recordPush: (...entries) => {
      for (const entry of entries) {
        argDrafts.set(entry.idx, entry.items);
      }
    },
  };
  vm.runInNewContext(outputText, sandbox, { filename: filePath });
  return argDrafts;
}

function removeUnusedHelpers(src, filePath) {
  const sf = ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const decls = [];
  const callCounts = new Map();

  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name && HELPER_FN_NAMES.has(node.name.text)) {
      decls.push(node);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      if (HELPER_FN_NAMES.has(name)) {
        callCounts.set(name, (callCounts.get(name) ?? 0) + 1);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);

  const edits = [];
  for (const decl of decls) {
    const name = decl.name.text;
    if ((callCounts.get(name) ?? 0) > 0) continue;
    let start = decl.getFullStart();
    // Preserve leading blank line before next declaration cleanly
    while (start < src.length && (src[start] === '\r' || src[start] === '\n')) {
      start++;
    }
    let end = decl.getEnd();
    while (end < src.length && (src[end] === '\r' || src[end] === '\n')) {
      end++;
    }
    edits.push({ start, end, text: '' });
  }
  return applyTextEdits(src, edits);
}

function updatePrimaryTsFile(filePath, song, plannedFingerById) {
  const src = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const { pushCalls, args } = collectDPushArgASTs(sf);
  const argDrafts = evaluatePushArgDrafts(src, filePath, pushCalls);

  // Reconstruct flat draft list in exact d.push order and apply buildNotes' stable sort
  const flatDrafts = [];
  for (let idx = 0; idx < args.length; idx++) {
    const items = argDrafts.get(idx) ?? [];
    for (let k = 0; k < items.length; k++) {
      flatDrafts.push({ argIdx: idx, localIdx: k, draft: items[k] });
    }
  }
  assert.equal(
    flatDrafts.length,
    song.notes.length,
    `${song.id}: flatDrafts (${flatDrafts.length}) != song.notes (${song.notes.length})`,
  );

  const sortedDrafts = flatDrafts
    .slice()
    .sort((a, b) => a.draft.startBeat - b.draft.startBeat || a.draft.midi - b.draft.midi);

  const plannedForArg = new Map();
  let changedNotes = 0;
  for (let i = 0; i < sortedDrafts.length; i++) {
    const rec = sortedDrafts[i];
    const songNote = song.notes[i];
    assert.equal(rec.draft.midi, songNote.midi, `${song.id}: midi align mismatch at ${i}`);
    assert.equal(rec.draft.startBeat, songNote.startBeat, `${song.id}: startBeat align mismatch at ${i}`);
    const plannedFinger = plannedFingerById.get(songNote.id) ?? songNote.finger;
    if (plannedFinger !== songNote.finger) changedNotes++;
    if (!plannedForArg.has(rec.argIdx)) plannedForArg.set(rec.argIdx, []);
    plannedForArg.get(rec.argIdx)[rec.localIdx] = {
      draft: rec.draft,
      plannedFinger,
    };
  }

  if (changedNotes === 0) {
    return { changedCount: 0, updatedSrc: src };
  }

  const edits = [];
  for (let idx = 0; idx < args.length; idx++) {
    const items = plannedForArg.get(idx) ?? [];
    if (items.length === 0) continue;
    const anyChanged = items.some((x) => x.plannedFinger !== x.draft.finger);
    if (!anyChanged) continue;

    const argNode = args[idx].arg;
    const indent = getLineIndent(src, argNode.getStart(sf));

    // Case 1: direct n(midi, startBeat, dur, vel, hand, finger, extra?)
    if (isCallToIdent(argNode, 'n') && argNode.arguments.length >= 6) {
      edits.push({
        start: argNode.arguments[5].getStart(sf),
        end: argNode.arguments[5].getEnd(),
        text: String(items[0].plannedFinger),
      });
      continue;
    }

    if (!ts.isSpreadElement(argNode) || !ts.isCallExpression(argNode.expression)) {
      throw new Error(`Unsupported d.push argument in ${filePath}: ${argNode.getText(sf)}`);
    }

    const callExpr = argNode.expression;
    const calleeName = ts.isIdentifier(callExpr.expression) ? callExpr.expression.text : '';

    // Case 2: ...chord(midis, fingers, ...)
    if (
      calleeName === 'chord' &&
      callExpr.arguments.length >= 2 &&
      ts.isArrayLiteralExpression(callExpr.arguments[1]) &&
      callExpr.arguments[1].elements.length === items.length
    ) {
      const fingerArr = callExpr.arguments[1];
      for (let k = 0; k < items.length; k++) {
        if (items[k].plannedFinger !== items[k].draft.finger) {
          edits.push({
            start: fingerArr.elements[k].getStart(sf),
            end: fingerArr.elements[k].getEnd(),
            text: String(items[k].plannedFinger),
          });
        }
      }
      continue;
    }

    // Case 3: ...waltzBar(start, bass, pair, pairFingers, velBase)
    if (
      calleeName === 'waltzBar' &&
      callExpr.arguments.length >= 4 &&
      ts.isArrayLiteralExpression(callExpr.arguments[3]) &&
      callExpr.arguments[3].elements.length === 2 &&
      items.length === 5 &&
      items[0].plannedFinger === 5 &&
      items[1].plannedFinger === items[3].plannedFinger &&
      items[2].plannedFinger === items[4].plannedFinger
    ) {
      const pairFingers = callExpr.arguments[3];
      for (let k = 0; k < 2; k++) {
        const target = items[1 + k].plannedFinger;
        if (target !== items[1 + k].draft.finger) {
          edits.push({
            start: pairFingers.elements[k].getStart(sf),
            end: pairFingers.elements[k].getEnd(),
            text: String(target),
          });
        }
      }
      continue;
    }

    // Case 4: ...boomChuck(measureStart, bass1, bass2, triad, triadFingers, velBase, accidental?)
    if (
      calleeName === 'boomChuck' &&
      callExpr.arguments.length >= 5 &&
      ts.isArrayLiteralExpression(callExpr.arguments[4]) &&
      items.length === 2 + callExpr.arguments[4].elements.length * 2
    ) {
      const triadFingers = callExpr.arguments[4];
      const triadLen = triadFingers.elements.length;
      const bassUniform = items[0].plannedFinger === 5 && items[1 + triadLen].plannedFinger === 5;
      let triadUniform = true;
      for (let k = 0; k < triadLen; k++) {
        if (items[1 + k].plannedFinger !== items[2 + triadLen + k].plannedFinger) {
          triadUniform = false;
          break;
        }
      }
      if (bassUniform && triadUniform) {
        for (let k = 0; k < triadLen; k++) {
          const target = items[1 + k].plannedFinger;
          if (target !== items[1 + k].draft.finger) {
            edits.push({
              start: triadFingers.elements[k].getStart(sf),
              end: triadFingers.elements[k].getEnd(),
              text: String(target),
            });
          }
        }
        continue;
      }
    }

    // Case 5: ...albertiBar(measureStart, low, mid, high, velBase, fLow=5, fMid=3, fHigh=1)
    if (
      calleeName === 'albertiBar' &&
      items.length === 8 &&
      items[0].plannedFinger === items[4].plannedFinger &&
      items[2].plannedFinger === items[6].plannedFinger &&
      items[1].plannedFinger === items[3].plannedFinger &&
      items[1].plannedFinger === items[5].plannedFinger &&
      items[1].plannedFinger === items[7].plannedFinger
    ) {
      const fLow = items[0].plannedFinger;
      const fMid = items[2].plannedFinger;
      const fHigh = items[1].plannedFinger;
      if (callExpr.arguments.length >= 8) {
        const argVals = [fLow, fMid, fHigh];
        for (let k = 0; k < 3; k++) {
          const aNode = callExpr.arguments[5 + k];
          edits.push({
            start: aNode.getStart(sf),
            end: aNode.getEnd(),
            text: String(argVals[k]),
          });
        }
      } else if (callExpr.arguments.length === 5) {
        const lastArg = callExpr.arguments[4];
        edits.push({
          start: lastArg.getEnd(),
          end: lastArg.getEnd(),
          text: `, ${fLow}, ${fMid}, ${fHigh}`,
        });
      } else {
        // Fall through to clean n(...) expansion if partial optional args
        const expanded = items.map((x) => formatNoteCall(x.draft, x.plannedFinger)).join(`,\n${indent}`);
        edits.push({ start: argNode.getStart(sf), end: argNode.getEnd(), text: expanded });
        continue;
      }
      continue;
    }

    // Case 6: ...phrase(...) if it carries a matching finger array argument
    if (calleeName === 'phrase') {
      const fingerArr = callExpr.arguments.find(
        (a) => ts.isArrayLiteralExpression(a) && a.elements.length === items.length,
      );
      if (fingerArr && fingerArr.elements.every((el) => ts.isNumericLiteral(el))) {
        for (let k = 0; k < items.length; k++) {
          if (items[k].plannedFinger !== items[k].draft.finger) {
            edits.push({
              start: fingerArr.elements[k].getStart(sf),
              end: fingerArr.elements[k].getEnd(),
              text: String(items[k].plannedFinger),
            });
          }
        }
        continue;
      }
    }

    // General fallback for non-uniform helper calls: expand this call into explicit n(...) calls
    const expanded = items.map((x) => formatNoteCall(x.draft, x.plannedFinger)).join(`,\n${indent}`);
    edits.push({
      start: argNode.getStart(sf),
      end: argNode.getEnd(),
      text: expanded,
    });
  }

  let updatedSrc = applyTextEdits(src, edits);
  updatedSrc = removeUnusedHelpers(updatedSrc, filePath);
  verifyUpdatedTsSong(updatedSrc, filePath, song, plannedFingerById);
  return { changedCount: changedNotes, updatedSrc };
}

function processJsonScore(task, mod, opts) {
  const { TranslucentHands3D, assignRolledVoices } = mod;
  const rawBuf = fs.readFileSync(task.filePath);
  const rawLatin1 = rawBuf.toString('latin1');
  const data = JSON.parse(rawBuf.toString('utf8'));
  const rawNotes = Array.isArray(data.notes) ? data.notes : [];

  let maxEndBeat = 0;
  for (let i = 0; i < rawNotes.length; i++) {
    const end = (rawNotes[i].startBeat ?? 0) + (rawNotes[i].durationBeats ?? 0);
    if (end > maxEndBeat) maxEndBeat = end;
  }

  const song = {
    id: task.catalogId,
    bpm: task.bpm ?? data.bpm ?? 120,
    totalBeats: data.totalBeats || task.totalBeats || maxEndBeat,
    notes: assignRolledVoices(rawNotes),
    pedalEvents: Array.isArray(data.pedalEvents) ? data.pedalEvents : [],
    dynamics: Array.isArray(data.dynamics) ? data.dynamics : [],
    ...(data.timeSignatureChanges ?? task.timeSignatureChanges
      ? { timeSignatureChanges: data.timeSignatureChanges ?? task.timeSignatureChanges }
      : {}),
  };

  const { displaySong } = TranslucentHands3D.computePlannedHands(song, 'both');
  const plannedNoteById = new Map();
  for (let i = 0; i < displaySong.notes.length; i++) {
    const n = displaySong.notes[i];
    if (n.id !== undefined) plannedNoteById.set(n.id, n);
  }

  const notesOffset = rawLatin1.indexOf('"notes":');
  if (notesOffset < 0) {
    throw new Error(`${task.id}: missing "notes": key in JSON`);
  }

  FINGER_RE.lastIndex = notesOffset;
  const chunks = [];
  let cursor = 0;
  let noteIdx = 0;
  let changedNotes = 0;
  let m;
  while ((m = FINGER_RE.exec(rawLatin1)) !== null) {
    if (noteIdx >= rawNotes.length) {
      throw new Error(`${task.id}: more "finger" fields than notes (${rawNotes.length})`);
    }
    const origNote = rawNotes[noteIdx];
    const plannedNote =
      (origNote.id !== undefined ? plannedNoteById.get(origNote.id) : undefined) ??
      displaySong.notes[noteIdx];
    // Never write a cross-hand-rescued finger onto a JSON note whose stored "hand" is unchanged.
    const targetFinger =
      plannedNote && plannedNote.hand === origNote.hand ? plannedNote.finger : origNote.finger;
    const origDigit = Number(m[2]);
    if (![1, 2, 3, 4, 5].includes(targetFinger)) {
      throw new Error(`${task.id}: invalid planned finger ${targetFinger} at note ${noteIdx}`);
    }
    if (targetFinger !== origDigit) {
      const digitStart = m.index + m[1].length;
      chunks.push(rawLatin1.slice(cursor, digitStart));
      chunks.push(String(targetFinger));
      cursor = digitStart + 1;
      changedNotes++;
    }
    noteIdx++;
  }

  if (noteIdx !== rawNotes.length) {
    throw new Error(`${task.id}: matched ${noteIdx} "finger" fields != ${rawNotes.length} notes`);
  }

  if (changedNotes === 0) {
    return { id: task.id, kind: 'json', totalNotes: rawNotes.length, changedNotes: 0, modified: false };
  }

  chunks.push(rawLatin1.slice(cursor));
  const updatedLatin1 = chunks.join('');

  // Enforce strict digit-only diff invariant matching scripts/etude_fingering.test.mjs
  if (updatedLatin1.length !== rawLatin1.length) {
    throw new Error(`${task.id}: byte length changed (${rawLatin1.length} -> ${updatedLatin1.length})`);
  }
  if (maskJsonFingerDigits(updatedLatin1) !== maskJsonFingerDigits(rawLatin1)) {
    throw new Error(`${task.id}: non-finger byte change detected by mask invariant`);
  }
  JSON.parse(updatedLatin1);

  if (!opts.dryRun && !opts.check) {
    fs.writeFileSync(task.filePath, updatedLatin1, 'latin1');
  }

  return {
    id: task.id,
    kind: 'json',
    totalNotes: rawNotes.length,
    changedNotes,
    modified: true,
  };
}

async function runWorker() {
  const { bundlePath, opts } = workerData;
  const mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
  parentPort.postMessage({ type: 'ready' });

  parentPort.on('message', (msg) => {
    if (msg.type === 'done') {
      process.exit(0);
    }
    if (msg.type === 'task') {
      try {
        const res = processJsonScore(msg.task, mod, opts);
        parentPort.postMessage({ type: 'result', report: res });
      } catch (err) {
        parentPort.postMessage({
          type: 'error',
          songId: msg.task.id,
          error: err instanceof Error ? err.stack || err.message : String(err),
        });
      }
    }
  });
}

async function runMain() {
  const opts = parseArgs(process.argv.slice(2));
  const t0 = Date.now();

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-solidify-'));
  const entryPath = path.join(tmpDir, 'entry.ts');
  const bundlePath = path.join(tmpDir, 'bundle.mjs');

  try {
    const rootPosix = ROOT.replace(/\\/g, '/');
    fs.writeFileSync(
      entryPath,
      [
        `export { TranslucentHands3D } from '${rootPosix}/src/scene/TranslucentHands3D.ts';`,
        `export { SONG_CATALOG } from '${rootPosix}/src/data/songCatalog.ts';`,
        `export { assignRolledVoices } from '${rootPosix}/src/utils/handReach.ts';`,
      ].join('\n'),
      'utf8',
    );

    buildSync({
      entryPoints: [entryPath],
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
      outfile: bundlePath,
      absWorkingDir: ROOT,
      nodePaths: [path.join(ROOT, 'node_modules')],
      define: { 'import.meta.env.BASE_URL': '"/"' },
      logLevel: 'error',
    });

    const mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
    const { TranslucentHands3D, SONG_CATALOG, assignRolledVoices } = mod;

    const catalogByScoreId = new Map();
    const slugToScoreOrId = new Map();
    for (const entry of SONG_CATALOG) {
      if (entry.slug) slugToScoreOrId.set(entry.slug, entry.id);
      if (entry.scoreUrl) {
        const m = entry.scoreUrl.match(/\/scores\/([^/]+)\.json$/);
        if (m) {
          catalogByScoreId.set(m[1], entry);
          if (entry.slug) slugToScoreOrId.set(entry.slug, m[1]);
        }
      }
    }

    const filterSet = new Set(opts.songs);
    const matchesFilter = (id, catalogId, slug) => {
      if (filterSet.size === 0) return true;
      return (
        filterSet.has(id) ||
        (catalogId && filterSet.has(catalogId)) ||
        (slug && filterSet.has(slug))
      );
    };

    // 1. All piano scores live uniformly under public/scores/*.json (no legacy src/data/songs/*.ts)
    const tsReports = [];

    // 2. External JSON scores (public/scores/*.json)
    const scoresDir = path.join(ROOT, 'public', 'scores');
    const jsonFiles = fs.readdirSync(scoresDir).filter((f) => f.endsWith('.json')).sort();
    const jsonTasks = [];
    const skippedProtected = [];

    for (const f of jsonFiles) {
      const id = f.slice(0, -5);
      const entry = catalogByScoreId.get(id);
      const catalogId = entry?.id ?? id;
      if (!matchesFilter(id, catalogId, entry?.slug)) continue;

      if (isProtectedUrtextScore(id)) {
        skippedProtected.push(id);
        continue;
      }

      jsonTasks.push({
        id,
        catalogId,
        bpm: entry?.bpm ?? null,
        totalBeats: entry?.totalBeats ?? 0,
        timeSignatureChanges: entry?.timeSignatureChanges,
        filePath: path.join(scoresDir, f),
      });
    }

    if (filterSet.size > 0 && tsReports.length === 0 && jsonTasks.length === 0 && skippedProtected.length === 0) {
      throw new Error(`No scores matched --song ${opts.songs.join(',')}`);
    }

    const jsonReports = [];
    const errors = [];

    if (jsonTasks.length > 0) {
      const defaultWorkers = Math.max(1, Math.min(os.cpus().length - 1, 10));
      const workerCount = Math.min(jsonTasks.length, opts.workers ?? defaultWorkers);

      if (workerCount <= 1) {
        for (const task of jsonTasks) {
          try {
            jsonReports.push(processJsonScore(task, mod, opts));
          } catch (err) {
            errors.push({ songId: task.id, error: err instanceof Error ? err.stack || err.message : String(err) });
          }
        }
      } else {
        let nextIdx = 0;
        await new Promise((resolve, reject) => {
          let activeWorkers = workerCount;
          for (let wi = 0; wi < workerCount; wi++) {
            const w = new Worker(__filename, {
              workerData: {
                bundlePath,
                opts: { dryRun: opts.dryRun, check: opts.check },
              },
            });
            const dispatchNext = () => {
              if (nextIdx < jsonTasks.length) {
                w.postMessage({ type: 'task', task: jsonTasks[nextIdx++] });
              } else {
                w.postMessage({ type: 'done' });
              }
            };
            w.on('message', (msg) => {
              if (msg.type === 'ready') {
                dispatchNext();
              } else if (msg.type === 'result') {
                jsonReports.push(msg.report);
                dispatchNext();
              } else if (msg.type === 'error') {
                errors.push({ songId: msg.songId, error: msg.error });
                dispatchNext();
              }
            });
            w.on('error', reject);
            w.on('exit', (code) => {
              if (code !== 0 && errors.length === 0) {
                reject(new Error(`Worker exited with non-zero code ${code}`));
                return;
              }
              activeWorkers--;
              if (activeWorkers === 0) resolve();
            });
          }
        });
      }
    }

    const elapsedMs = Date.now() - t0;
    const allReports = [...tsReports, ...jsonReports];
    const modifiedReports = allReports.filter((r) => r.modified);
    const totalNotes = allReports.reduce((s, r) => s + r.totalNotes, 0);
    const totalChangedNotes = allReports.reduce((s, r) => s + r.changedNotes, 0);

    const modeLabel = opts.check ? 'CHECK' : opts.dryRun ? 'DRY-RUN' : 'WRITE';
    console.log(
      `[solidify:${modeLabel}] processed=${allReports.length} (ts=${tsReports.length}, json=${jsonReports.length}), protectedSkipped=${skippedProtected.length}, modifiedFiles=${modifiedReports.length}, changedNotes=${totalChangedNotes}/${totalNotes}, errors=${errors.length}, elapsed=${(elapsedMs / 1000).toFixed(2)}s`,
    );

    if (opts.verbose || opts.dryRun || opts.check) {
      for (const id of skippedProtected) {
        console.log(`  [skip] ${id} (protected Urtext / Hanon)`);
      }
      for (const r of modifiedReports.slice(0, 50)) {
        console.log(`  [${r.kind}] ${r.id}: ${r.changedNotes}/${r.totalNotes} finger(s) ${opts.dryRun || opts.check ? 'would change' : 'updated'}`);
      }
      if (modifiedReports.length > 50) {
        console.log(`  ... and ${modifiedReports.length - 50} more modified files`);
      }
    }

    if (errors.length > 0) {
      for (const e of errors.slice(0, 10)) {
        console.error(`[solidify] ERROR [${e.songId}]: ${e.error}`);
      }
      return 2;
    }

    if (opts.check && modifiedReports.length > 0) {
      console.error(`[solidify:CHECK] FAIL: ${modifiedReports.length} file(s) out of sync with solver.`);
      return 1;
    }

    return 0;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (isMainThread) {
  runMain()
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error('[solidify:fatal]', err);
      process.exit(2);
    });
} else {
  runWorker().catch((err) => {
    parentPort?.postMessage({
      type: 'error',
      songId: 'worker-init',
      error: err instanceof Error ? err.stack || err.message : String(err),
    });
    process.exit(2);
  });
}
