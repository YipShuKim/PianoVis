import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const ROOT = process.cwd();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-violin-scores-'));

async function loadBundledModule(entryRelPath, outfileName) {
  const outfile = path.join(tmpDir, outfileName);
  await esbuild.build({
    entryPoints: [path.join(ROOT, entryRelPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    loader: { '.ts': 'ts', '.tsx': 'tsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  return import(pathToFileURL(outfile).href);
}

async function loadSheetTestHarness() {
  const outfile = path.join(tmpDir, 'violinSheetHarness.cjs');
  await esbuild.build({
    stdin: {
      contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import ViolinSheetDefault, {
          ViolinSheetMusicView,
          buildViolinMeasures,
          engraveViolinSystems,
          evalSlurBezierY,
        } from './src/components/ViolinSheetMusicView.tsx';
        export {
          React,
          renderToStaticMarkup,
          ViolinSheetDefault,
          ViolinSheetMusicView,
          buildViolinMeasures,
          engraveViolinSystems,
          evalSlurBezierY,
        };
      `,
      resolveDir: ROOT,
      loader: 'tsx',
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    outfile,
    loader: { '.ts': 'ts', '.tsx': 'tsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  const mod = await import(pathToFileURL(outfile).href);
  return mod.default ?? mod;
}

const catalogMod = await loadBundledModule(
  'src/data/violin/violinCatalog.ts',
  'violinCatalog.mjs',
);
const slugsMod = await loadBundledModule(
  'src/data/songSlugs.ts',
  'songSlugs.mjs',
);
const sheetMod = await loadSheetTestHarness();
const fingeringMod = await loadBundledModule(
  'src/utils/violinFingering.ts',
  'violinFingering.mjs',
);
const violinTypesMod = await loadBundledModule(
  'src/types/violin.ts',
  'violinTypes.mjs',
);

const {
  VIOLIN_CATALOG,
  getViolinCatalogEntryBySlug,
  getViolinCatalogEntryById,
  loadViolinSongBySlug,
} = catalogMod;
const { SONG_SLUGS } = slugsMod;
const {
  React,
  renderToStaticMarkup,
  ViolinSheetDefault,
  ViolinSheetMusicView,
  buildViolinMeasures,
  engraveViolinSystems,
  evalSlurBezierY,
} = sheetMod;
const { planViolinPerformance } = fingeringMod;
const { DEFAULT_VIOLIN_SETTINGS } = violinTypesMod;

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const BANNED_BOILERPLATE = [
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
  '骨骼',
  'TODO',
  'TBD',
  'Lorem ipsum',
];

function isOnMusicalGrid(value) {
  // Exact 16th-note grid (0.25) or triplet grid (1/3, 1/6, 1/12)
  const q4 = Math.abs(value * 4 - Math.round(value * 4));
  const q12 = Math.abs(value * 12 - Math.round(value * 12));
  return q4 < 1e-3 || q12 < 2e-3;
}

test('VIOLIN_CATALOG has >= 10 entries covering all 6 violin categories with unique IDs and slugs', () => {
  assert.ok(Array.isArray(VIOLIN_CATALOG), 'VIOLIN_CATALOG must be an array');
  assert.ok(
    VIOLIN_CATALOG.length >= 10,
    `Expected at least 10 violin catalog entries, got ${VIOLIN_CATALOG.length}`,
  );

  const ids = new Set();
  const slugs = new Set();
  const categories = new Set();

  for (const entry of VIOLIN_CATALOG) {
    assert.equal(entry.instrument, 'violin');
    assert.ok(entry.id && typeof entry.id === 'string');
    assert.ok(entry.slug && typeof entry.slug === 'string');
    assert.ok(!ids.has(entry.id), `Duplicate violin catalog id: ${entry.id}`);
    assert.ok(!slugs.has(entry.slug), `Duplicate violin catalog slug: ${entry.slug}`);
    ids.add(entry.id);
    slugs.add(entry.slug);
    categories.add(entry.category);

    assert.equal(getViolinCatalogEntryBySlug(entry.slug)?.id, entry.id);
    assert.equal(getViolinCatalogEntryById(entry.id)?.slug, entry.slug);
  }

  for (const requiredCat of [
    'beginner',
    'etude',
    'baroque',
    'classical',
    'romantic',
    'virtuoso',
  ]) {
    assert.ok(
      categories.has(requiredCat),
      `VIOLIN_CATALOG must include at least one '${requiredCat}' piece`,
    );
  }
});

test('violin catalog slugs and IDs have ZERO collisions with Piano SONG_SLUGS', () => {
  const pianoKeys = new Set(Object.keys(SONG_SLUGS));
  const pianoValues = new Set(Object.values(SONG_SLUGS));

  for (const entry of VIOLIN_CATALOG) {
    assert.equal(
      pianoKeys.has(entry.id),
      false,
      `Violin ID '${entry.id}' collides with SONG_SLUGS key`,
    );
    assert.equal(
      pianoValues.has(entry.id),
      false,
      `Violin ID '${entry.id}' collides with SONG_SLUGS slug value`,
    );
    assert.equal(
      pianoKeys.has(entry.slug),
      false,
      `Violin slug '${entry.slug}' collides with SONG_SLUGS key`,
    );
    assert.equal(
      pianoValues.has(entry.slug),
      false,
      `Violin slug '${entry.slug}' collides with SONG_SLUGS slug value`,
    );
  }
});

test('every violin score loads cleanly and passes strict range, grid, dynamics, preview, and bilingual copy checks', async () => {
  for (const entry of VIOLIN_CATALOG) {
    const song = await loadViolinSongBySlug(entry.slug);
    assert.ok(song, `Failed to load score for slug: ${entry.slug}`);
    assert.equal(song.instrument, 'violin');
    assert.equal(song.id, entry.id, `${entry.slug}: song.id mismatch`);
    assert.equal(song.violinCategory, entry.category, `${entry.slug}: category mismatch`);
    assert.equal(song.totalBeats, entry.totalBeats, `${entry.slug}: totalBeats mismatch`);
    assert.equal(song.notes.length, entry.noteCount, `${entry.slug}: noteCount mismatch`);
    assert.ok(song.notes.length >= 60, `${entry.slug}: score too short (${song.notes.length} notes)`);

    // Dynamics
    assert.ok(
      Array.isArray(song.dynamics) && song.dynamics.length >= 2,
      `${entry.slug}: must include expressive dynamic markings`,
    );

    // Note pitch range [55..100], timing, hand/finger fallback, offGrid < 2%, and zero same-pitch overlap
    let offGridCount = 0;
    const lastEndByMidi = new Map();
    const sortedNotes = [...song.notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    for (const note of sortedNotes) {
      assert.ok(
        Number.isInteger(note.midi) && note.midi >= 55 && note.midi <= 100,
        `${entry.slug} (${note.id}): midi ${note.midi} outside violin range G3(55)..E7(100)`,
      );
      assert.ok(
        Number.isFinite(note.startBeat) && note.startBeat >= 0,
        `${entry.slug} (${note.id}): invalid startBeat ${note.startBeat}`,
      );
      assert.ok(
        Number.isFinite(note.durationBeats) && note.durationBeats > 0,
        `${entry.slug} (${note.id}): invalid durationBeats ${note.durationBeats}`,
      );
      assert.ok(
        note.startBeat + note.durationBeats <= song.totalBeats + 1e-6,
        `${entry.slug} (${note.id}): note extends past totalBeats (${note.startBeat} + ${note.durationBeats} > ${song.totalBeats})`,
      );
      assert.equal(note.hand, 'right', `${entry.slug} (${note.id}): hand must be 'right'`);
      assert.ok(
        note.finger >= 1 && note.finger <= 4,
        `${entry.slug} (${note.id}): fallback finger must be 1..4`,
      );

      if (!isOnMusicalGrid(note.startBeat) || !isOnMusicalGrid(note.durationBeats)) {
        offGridCount++;
      }

      const prevEnd = lastEndByMidi.get(note.midi) ?? -1;
      assert.ok(
        note.startBeat >= prevEnd - 1e-6,
        `${entry.slug} (${note.id}): overlapping same-pitch midi=${note.midi} at beat ${note.startBeat}`,
      );
      lastEndByMidi.set(note.midi, note.startBeat + note.durationBeats);
    }

    const offGridRatio = offGridCount / song.notes.length;
    assert.ok(
      offGridRatio < 0.02,
      `${entry.slug}: offGrid ratio ${(offGridRatio * 100).toFixed(2)}% >= 2%`,
    );

    // Preview notes normalization & length
    assert.ok(
      Array.isArray(entry.previewNotes) &&
        entry.previewNotes.length >= 16 &&
        entry.previewNotes.length <= 72,
      `${entry.slug}: previewNotes length (${entry.previewNotes?.length}) must be in [16..72]`,
    );
    for (const pn of entry.previewNotes) {
      assert.ok(pn.s >= 0 && pn.s <= 1, `${entry.slug}: previewNote.s=${pn.s} out of [0..1]`);
      assert.ok(pn.d > 0 && pn.d <= 1, `${entry.slug}: previewNote.d=${pn.d} out of (0..1]`);
      assert.ok(
        pn.s + pn.d <= 1.0001,
        `${entry.slug}: previewNote s+d=${pn.s + pn.d} exceeds 1`,
      );
      assert.ok(pn.m >= 55 && pn.m <= 100, `${entry.slug}: previewNote.m=${pn.m} out of [55..100]`);
      assert.equal(pn.h, 1, `${entry.slug}: previewNote.h must be 1`);
    }

    // Bilingual editorial copy & practice tips (zero boilerplate)
    assert.ok(
      typeof entry.detailedIntro === 'string' && entry.detailedIntro.trim().length >= 60,
      `${entry.slug}: detailedIntro must be substantial Chinese prose`,
    );
    assert.ok(
      typeof entry.detailedIntroEn === 'string' && entry.detailedIntroEn.trim().length >= 100,
      `${entry.slug}: detailedIntroEn must be substantial English prose`,
    );
    assert.ok(
      Array.isArray(entry.practiceTips) && entry.practiceTips.length >= 3,
      `${entry.slug}: must provide >= 3 Chinese practiceTips`,
    );
    assert.ok(
      Array.isArray(entry.practiceTipsEn) && entry.practiceTipsEn.length >= 3,
      `${entry.slug}: must provide >= 3 English practiceTipsEn`,
    );

    const combinedCopy = [
      entry.description,
      entry.detailedIntro,
      entry.detailedIntroEn,
      ...entry.practiceTips,
      ...entry.practiceTipsEn,
    ].join('\n');

    for (const banned of BANNED_BOILERPLATE) {
      assert.equal(
        combinedCopy.includes(banned),
        false,
        `${entry.slug}: contains banned boilerplate phrase "${banned}"`,
      );
    }

    // Measure timeline integrity in ViolinSheetMusicView
    const measures = buildViolinMeasures(
      song.timeSignature,
      song.timeSignatureChanges,
      song.pickupBeats,
      song.totalBeats,
    );
    assert.ok(measures.length >= 16, `${entry.slug}: expected >= 16 measures, got ${measures.length}`);
    assert.equal(measures[0].beat, 0);
    assert.ok(Math.abs(measures[measures.length - 1].endBeat - song.totalBeats) < 1e-6);
  }
});

test('ViolinSheetMusicView exports component and handles pickup measures cleanly', () => {
  assert.ok(ViolinSheetMusicView, 'ViolinSheetMusicView named export must exist');
  assert.equal(ViolinSheetDefault, ViolinSheetMusicView, 'default export must match ViolinSheetMusicView');

  const pickupMeasures = buildViolinMeasures(
    { numerator: 3, denominator: 4 },
    undefined,
    2.5,
    11.5,
  );
  assert.equal(pickupMeasures[0].isPickup, true);
  assert.equal(pickupMeasures[0].measureNumber, 0);
  assert.equal(pickupMeasures[0].endBeat, 2.5);
  assert.equal(pickupMeasures[1].measureNumber, 1);
  assert.equal(pickupMeasures[1].beat, 2.5);
  assert.equal(pickupMeasures[1].endBeat, 5.5);
});

test('ViolinSheetMusicView renders valid SVG engraving across all violin scores in dark and light themes', async () => {
  for (let i = 0; i < VIOLIN_CATALOG.length; i++) {
    const entry = VIOLIN_CATALOG[i];
    const song = await loadViolinSongBySlug(entry.slug);
    const plans = planViolinPerformance(song.notes, {
      tempoBpm: song.bpm,
      category: song.violinCategory,
    });
    assert.equal(plans.length, song.notes.length, `${entry.slug}: 1:1 plan count`);

    const midNote = song.notes[Math.floor(song.notes.length / 2)];
    const snapshot = {
      isPlaying: true,
      currentBeat: midNote.startBeat,
      totalBeats: song.totalBeats,
      currentTimeSec: 12,
      totalTimeSec: 60,
      currentMeasure: 4,
      currentBeatInMeasure: 0,
      activeNotes: [midNote],
      upcomingNotes: [],
      pedalActive: false,
      currentDynamic: 'mf',
      effectiveBpm: song.bpm,
    };

    const html = renderToStaticMarkup(
      React.createElement(ViolinSheetMusicView, {
        song,
        plans,
        snapshot,
        settings: { ...DEFAULT_VIOLIN_SETTINGS, mode: 'sheet' },
        theme: i % 2 === 0 ? 'dark' : 'light',
        language: i % 2 === 0 ? 'zh' : 'en',
      }),
    );

    assert.ok(html.includes('<svg'), `${entry.slug}: must render SVG systems`);
    assert.ok(html.includes('<ellipse'), `${entry.slug}: must render notehead ellipses`);
    assert.ok(html.includes('Down-bow') || html.includes('Up-bow'), `${entry.slug}: must render bow marks`);

    // Geometric non-collision & non-clipping check across desktop/tablet/mobile widths
    const planMap = new Map(plans.map((p) => [p.noteId, p]));
    for (const width of [1240, 768, 375]) {
      const systems = engraveViolinSystems(song, planMap, DEFAULT_VIOLIN_SETTINGS, width);
      for (const sys of systems) {
        for (const c of sys.chords) {
          const topHead = Math.min(...c.segments.map((s) => s.baseY));
          const botHead = Math.max(...c.segments.map((s) => s.baseY));
          for (const sl of sys.slurs) {
            if (c.x >= sl.x1 - 4 && c.x <= sl.x2 + 4) {
              const sy = evalSlurBezierY(sl, c.x);
              if (sl.above) {
                assert.ok(
                  sy <= topHead - 4,
                  `${entry.slug} (w=${width}): upper slur hits notehead at beat ${c.startBeat}`,
                );
                if (c.hasStem && c.stemDir === -1) {
                  assert.ok(
                    sy <= c.stemTipY - 2,
                    `${entry.slug} (w=${width}): upper slur slices up-stem at beat ${c.startBeat}`,
                  );
                }
                if (c.showFinger) {
                  assert.ok(
                    c.fingerY <= sy - 4,
                    `${entry.slug} (w=${width}): finger number overlaps upper slur at beat ${c.startBeat}`,
                  );
                }
                if (c.showBowMark) {
                  assert.ok(
                    c.bowY + 3.8 <= sy - 4,
                    `${entry.slug} (w=${width}): bow mark overlaps upper slur at beat ${c.startBeat}`,
                  );
                }
              } else {
                assert.ok(
                  sy >= botHead + 4,
                  `${entry.slug} (w=${width}): lower slur hits notehead at beat ${c.startBeat}`,
                );
                if (c.hasStem && c.stemDir === 1) {
                  assert.ok(
                    sy >= c.stemTipY + 2,
                    `${entry.slug} (w=${width}): lower slur slices down-stem at beat ${c.startBeat}`,
                  );
                }
                if (c.showStringBadge) {
                  assert.ok(
                    c.stringY - 7.5 >= sy + 3,
                    `${entry.slug} (w=${width}): string badge overlaps lower slur at beat ${c.startBeat}`,
                  );
                }
              }
            }
          }

          if (c.showFinger) {
            assert.ok(
              c.fingerY + sys.topShift - 9 >= 1,
              `${entry.slug} (w=${width}): finger clipped at top`,
            );
          }
          if (c.showBowMark) {
            assert.ok(
              c.bowY + sys.topShift - 5 >= 1,
              `${entry.slug} (w=${width}): bow mark clipped at top`,
            );
            if (c.showFinger) {
              assert.ok(
                c.bowY + 3.8 <= c.fingerY - 8.5,
                `${entry.slug} (w=${width}): bow mark overlaps finger number at beat ${c.startBeat}`,
              );
            }
          }
        }

        // Measure numbers must never overlap finger numbers, bow marks, or position badges
        for (const ml of sys.measures) {
          if (ml.spec.measureNumber <= 0) continue;
          const digits = String(ml.spec.measureNumber).length;
          const numW = digits * 6.2;
          const nLeft = ml.numAnchor === 'start' ? ml.numX : ml.numX - numW / 2;
          const nRight = ml.numAnchor === 'start' ? ml.numX + numW : ml.numX + numW / 2;
          const nTop = ml.numBaseY - 9;
          const nBot = ml.numBaseY;
          assert.ok(nTop + sys.topShift >= 1, `${entry.slug}: measure number clipped at top`);

          for (const c of sys.chords) {
            if (c.showFinger) {
              const fLeft = c.x - 4;
              const fRight = c.x + 4;
              const fTop = c.fingerY - 9;
              const fBot = c.fingerY;
              const xOverlap = Math.min(nRight, fRight) - Math.max(nLeft, fLeft);
              const yOverlap = Math.min(nBot, fBot) - Math.max(nTop, fTop);
              assert.ok(
                xOverlap <= -2 || yOverlap <= -2,
                `${entry.slug} (w=${width}, m.${ml.spec.measureNumber}): measure number collides with finger number`,
              );
            }
          }
        }
      }
    }
  }
});
