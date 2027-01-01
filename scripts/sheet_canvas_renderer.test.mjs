/**
 * Focused unit tests for `src/utils/sheetCanvasRenderer.ts`:
 *  1. Node fallback (`canUseSheetCanvasTiles() === false` without browser Canvas2D/Path2D).
 *  2. HiDPI tile rendering (`dpr` capped at 3, exact `setTransform`, painter's order across
 *     harmony pills, staff lines, beat ticks, barlines, inline meter change, final barline,
 *     pedals, dynamics, crossover curves/pills, ties, beams, flags, ledgers, accidentals,
 *     vector noteheads, dots, shift rings, and multi-line note badges).
 *  3. Tight clamped bounds in `computeActiveOverlayBounds()`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-sheet-canvas-'));

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function loadRendererModule() {
  const outfile = path.join(tmpDir, 'sheetCanvasRenderer.mjs');
  await build({
    stdin: {
      contents: "export * from './sheetCanvasRenderer'; export * from './bravuraSmufl';",
      resolveDir: path.join(ROOT, 'src/utils'),
    },
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
  });
  return import(pathToFileURL(outfile).href);
}

function createMockCtx() {
  const calls = [];
  const rec = (name) => (...args) => {
    calls.push({ name, args });
  };
  const ctx = {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    setTransform: rec('setTransform'),
    createLinearGradient: () => ({ addColorStop: rec('addColorStop') }),
    fillRect: rec('fillRect'),
    save: rec('save'),
    restore: rec('restore'),
    translate: rec('translate'),
    scale: rec('scale'),
    beginPath: rec('beginPath'),
    closePath: rec('closePath'),
    moveTo: rec('moveTo'),
    lineTo: rec('lineTo'),
    quadraticCurveTo: rec('quadraticCurveTo'),
    arc: rec('arc'),
    ellipse: rec('ellipse'),
    stroke: rec('stroke'),
    fill: rec('fill'),
    fillText: rec('fillText'),
    setLineDash: rec('setLineDash'),
  };
  return ctx;
}

test('canUseSheetCanvasTiles returns false cleanly in pure Node runtime (SVG fallback)', async () => {
  const mod = await loadRendererModule();
  assert.equal(mod.canUseSheetCanvasTiles(), false);
  assert.doesNotThrow(() => mod.renderSheetTileToCanvas({ getContext: createMockCtx }, {}));
  assert.deepEqual(mod.livePedalBracket(10, 28), { showLabel: false, start: 10, end: 24 });
  const fonts = mod.resolveSheetFontStacks();
  assert.ok(fonts.serif.length > 0 && fonts.sans.length > 0);
});

test('computeActiveOverlayBounds hugs active notes and clamps long pedals to visible window', async () => {
  const mod = await loadRendererModule();

  assert.equal(mod.computeActiveOverlayBounds([], [], [], 0, 2000), null);

  // Single dense chord stays tiny (~96px wide, never full track width)
  const chordBounds = mod.computeActiveOverlayBounds([{ x: 640 }], [], [], 0, 5000);
  assert.deepEqual(chordBounds, { bx0: 592, bx1: 688 });

  // Long sustain pedal spanning beyond window is clamped strictly to [clampMinX, clampMaxX]
  const pedalBounds = mod.computeActiveOverlayBounds(
    [{ x: 800 }],
    [{ x1: 100, x2: 9500 }],
    [{ dx: 820 }],
    640,
    2560,
  );
  assert.deepEqual(pedalBounds, { bx0: 640, bx1: 2560 });

  // Out-of-window items return null
  assert.equal(mod.computeActiveOverlayBounds([{ x: 100 }], [], [], 640, 1280), null);
});

test('renderSheetTileToCanvas draws HiDPI tile with all engraving elements matching SheetSvgTile', async () => {
  const mod = await loadRendererModule();
  const prevPath2D = globalThis.Path2D;
  const createdPaths = [];
  globalThis.Path2D = class MockPath2D {
    constructor(d) {
      this.d = d;
      createdPaths.push(d);
    }
  };

  try {
    const ctx = createMockCtx();
    const canvas = {
      width: 0,
      height: 0,
      style: { width: '', height: '' },
      getContext: (kind) => (kind === '2d' ? ctx : null),
    };

    const song = {
      id: 'la-campanella-fixture',
      totalBeats: 8,
      pedalEvents: [{ startBeat: 0, endBeat: 4 }],
      dynamics: [{ beat: 0, marking: 'f' }],
    };

    const chordA = {
      key: 'right:0',
      hand: 'right',
      startBeat: 0,
      durationBeats: 0.5,
      measureIndex: 0,
      beamGroupKey: 'right:0:0',
      x: 100,
      stemDir: -1,
      stemX: 105.2,
      stemBaseY: 92,
      stemTipY: 62,
      hasStem: true,
      isHollow: false,
      hasDot: true,
      flags: 1,
      hasCrossover: true,
      hasShift: true,
      segments: [
        {
          segId: 'n1__0',
          note: { id: 'n1', midi: 76, startBeat: 0, durationBeats: 0.5, hand: 'right', velocity: 0.9 },
          startBeat: 0,
          durationBeats: 0.5,
          measureIndex: 0,
          isContinuation: false,
          tieToNext: true,
          diatonicStep: 12, // ledger above treble
          accidentalSymbol: '♯',
          y: 52,
          headOffsetX: 0,
          accidentalOffsetX: -12,
        },
      ],
    };

    const chordB = {
      key: 'left:200',
      hand: 'left',
      startBeat: 2,
      durationBeats: 2,
      measureIndex: 0,
      beamGroupKey: null,
      x: 260,
      stemDir: 1,
      stemX: 254.8,
      stemBaseY: 164,
      stemTipY: 189,
      hasStem: true,
      isHollow: true,
      hasDot: false,
      flags: 2,
      hasCrossover: false,
      hasShift: false,
      segments: [
        {
          segId: 'n2__0',
          note: { id: 'n2', midi: 50, startBeat: 2, durationBeats: 2, hand: 'left', velocity: 0.7 },
          startBeat: 2,
          durationBeats: 2,
          measureIndex: 0,
          isContinuation: false,
          tieToNext: false,
          diatonicStep: -12,
          accidentalSymbol: null,
          y: 204,
          headOffsetX: 0,
          accidentalOffsetX: -12,
        },
      ],
    };

    const engraved = {
      harmony: {
        symbols: [{ anchorId: 'n1', hand: 'right', symbol: 'G#m', x: 100, y: 24, width: 42 }],
        fontSize: 19,
        bottom: 40,
      },
      measures: [
        { beat: 0, endBeat: 4, measureNumber: 1, timeSignature: { numerator: 6, denominator: 8 }, barX: 24 },
        {
          beat: 4,
          endBeat: 8,
          measureNumber: 2,
          timeSignature: { numerator: 2, denominator: 4 },
          timeSignatureChange: { numerator: 2, denominator: 4 },
          barX: 340,
          sigX: 360,
        },
      ],
      beatToX: (b) => 24 + b * 78,
      totalWidth: 648,
      chords: [chordA, chordB],
      beams: [
        {
          key: 'right:0:0',
          hand: 'right',
          stemDir: -1,
          primary: { x1: 105.2, y1: 62, x2: 180, y2: 60 },
          secondary: [{ x1: 105.2, y1: 67.2, x2: 140, y2: 66.2 }],
          chordKeys: new Set(['right:0']),
        },
      ],
      beamedChordKeys: new Set(['right:0']),
      ties: [{ id: 't1', x1: 105, y1: 52, x2: 185, y2: 52, hand: 'right' }],
      crossovers: [{ id: 'c1', x1: 100, y1: 52, x2: 260, y2: 204 }],
      beatTicks: [24, 102, 180, 258, 340],
      tempoLabels: [{ beat: 0, label: 'rit.', x: 24, y: 30 }],
      fermatas: [
        { beat: 1, hand: 'right', x: 102, y: 26, inverted: false },
        { beat: 1, hand: 'left', x: 102, y: 224, inverted: true },
      ],
      chordLayouts: new Map([
        ['right:0', { badgeLines: ['E5'], badgeAnchorY: 34, crossoverY: 16 }],
        ['left:200', { badgeLines: ['D3', 'A2'], badgeAnchorY: 220, crossoverY: 238 }],
      ]),
      badgeFontSize: 8.4,
      badgeLineGap: 9.4,
      topShift: 28,
      pedalY: 240,
      svgHeight: 290,
    };

    // Pass dpr=4 to verify HiDPI cap at 3x
    mod.renderSheetTileToCanvas(canvas, {
      song,
      engraved,
      winMinX: 0,
      winMaxX: 640,
      tileCssW: 512,
      tileCssH: 232,
      sheetScale: 0.8,
      handMode: 'both',
      noteBadgeMode: 'note',
      showPedal: true,
      showDynamics: true,
      crossoverTag: '交',
      dpr: 4,
      serifFont: 'Georgia, serif',
      sansFont: 'Arial, sans-serif',
    });

    assert.equal(canvas.width, 1536, 'dpr should be capped at 3 (512 * 3)');
    assert.equal(canvas.height, 696, 'dpr should be capped at 3 (232 * 3)');
    assert.equal(canvas.style.width, '512px');
    assert.equal(canvas.style.height, '232px');

    assert.deepEqual(ctx.calls.slice(1, 4), [
      { name: 'addColorStop', args: [0, '#faf7f0'] },
      { name: 'addColorStop', args: [1, '#f4ede0'] },
      { name: 'fillRect', args: [0, 0, canvas.width, canvas.height] },
    ]);
    const transforms = ctx.calls.filter((c) => c.name === 'setTransform');
    assert.equal(transforms.length, 2);
    const [a, b, c, d, e, f] = transforms[1].args;
    assert.ok(Math.abs(a - 2.4) < 1e-9 && b === 0 && c === 0 && Math.abs(d - 2.4) < 1e-9 && e === 0 && f === 0);

    // Noteheads, accidentals, flags, Ped., dynamics, and fermatas now render via Bravura SMuFL Path2D outlines.
    const texts = ctx.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
    for (const expected of ['G#m', '1', '2', 'rit.', '交', 'E5', 'D3', 'A2']) {
      assert.ok(texts.includes(expected), `missing rendered text "${expected}" in ${JSON.stringify(texts)}`);
    }
    for (const name of ['timeSig2', 'timeSig4', 'keyboardPedalPed', 'dynamicForte', 'fermataAbove',
      'fermataBelow', 'noteheadBlack', 'noteheadHalf', 'flag16thDown', 'accidentalSharp', 'augmentationDot']) {
      const d = mod.BRAVURA_GLYPHS[name].d;
      assert.ok(ctx.calls.some(c => c.name === 'fill' && c.args[0]?.d === d), `missing filled glyph ${name}`);
      assert.equal(createdPaths.filter(path => path === d).length, 1, `expected one cached path for ${name}`);
    }
    assert.ok(!texts.some(t => ['Ped.', 'f', '♯', '4'].includes(t)));
    const start = 24 + mod.LIVE_PEDAL_WIDTH;
    assert.ok(ctx.calls.some(c => c.name === 'moveTo' && c.args[0] === start && c.args[1] === 242));
    assert.ok(start - 24 - mod.LIVE_PEDAL_SCALE * mod.BRAVURA_GLYPHS.keyboardPedalPed.x1 >= 2);
    assert.ok(ctx.calls.some((c) => c.name === 'setLineDash' && c.args[0].length === 2));
    assert.ok(ctx.calls.some((c) => c.name === 'quadraticCurveTo'));
    assert.equal(ctx.globalAlpha, 1, 'should restore globalAlpha=1 at end of render');

    // Verify skipHarmonySymbols omits chord pills (so SheetMusicView observes them via DOM overlay)
    const ctx2 = createMockCtx();
    const canvas2 = { width: 0, height: 0, style: { width: '', height: '' }, getContext: () => ctx2 };
    mod.renderSheetTileToCanvas(canvas2, {
      song,
      engraved,
      winMinX: 0,
      winMaxX: 640,
      tileCssW: 512,
      tileCssH: 232,
      sheetScale: 0.8,
      handMode: 'both',
      noteBadgeMode: 'note',
      showPedal: true,
      showDynamics: true,
      crossoverTag: '交',
      skipHarmonySymbols: true,
      dpr: 2,
      serifFont: 'Georgia, serif',
      sansFont: 'Arial, sans-serif',
    });
    const texts2 = ctx2.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);
    assert.equal(texts2.includes('G#m'), false, 'skipHarmonySymbols should omit harmony chord pill from static Canvas tile');
    assert.ok(texts2.includes('E5'), 'skipHarmonySymbols must still render note badges');
  } finally {
    globalThis.Path2D = prevPath2D;
  }
});
