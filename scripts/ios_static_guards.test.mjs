import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../ios/PianoVis/Sources/${path}`, import.meta.url), 'utf8');

// These source guards supplement the simulator stress and pixel-orientation tests.
function body(source, declaration) {
  const start = source.indexOf(declaration);
  assert.notEqual(start, -1, `Missing ${declaration}`);
  const opening = source.indexOf('{', start);
  let depth = 1;
  for (let index = opening + 1; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return source.slice(opening + 1, index);
  }
  assert.fail(`Unclosed ${declaration}`);
}

function assertNoUIKitDrawing(source, label) {
  const forbidden = [
    /UIGraphics\w*/,
    /UIBezierPath/,
    /\.size\s*\(\s*withAttributes\s*:/,
    /\.boundingRect\s*\([^)]*attributes\s*:/s,
    /\.draw\s*\(\s*(?:in|at)\s*:[^;]{0,300}?withAttributes\s*:/,
    /\.set(?:Fill|Stroke)?\s*\(\s*\)/,
  ];
  for (const pattern of forbidden) assert.equal(pattern.exec(source), null, `${label}: ${pattern}`);
}

for (const file of ['WaterfallNotes3DNode.swift', 'TranslucentHands3DNode.swift']) {
  test(`${file}: no UIKit rasterization on SceneKit paths`, () => {
    const source = read(`Scene3D/${file}`);
    assertNoUIKitDrawing(source, file);
    if (file === 'TranslucentHands3DNode.swift') {
      assert.match(body(source, 'func handBadgeTexture('), /withExtendedLifetime\(cg\)/);
    }
  });
}

test('Shared stage rasterizer uses CoreGraphics and CoreText only', () => {
  const source = read('Scene3D/StageLabelRasterizer.swift');
  assertNoUIKitDrawing(source, 'StageLabelRasterizer');
  assert.doesNotMatch(source, /import UIKit/);
  for (const api of ['CGContext', 'premultipliedLast', 'CTFont', 'CTLineCreateWithAttributedString', 'CTLineDraw']) {
    assert.ok(source.includes(api), `Missing ${api}`);
  }
});

test('Sheet background tile call chain contains no UIKit drawing or string measurement', () => {
  const source = read('Views/SheetMusicView.swift');
  const renderer = body(source, 'enum SheetTileRenderer');
  const functions = ['renderTile', 'renderBitmap', 'drawTile', 'drawAnnotations', 'drawText'];
  const backgroundCode = functions.map((name) => body(renderer, `func ${name}(`)).join('\n');
  assertNoUIKitDrawing(backgroundCode, 'SheetTileRenderer background call chain');
  assert.doesNotMatch(backgroundCode, /\b(?:makeFormat|renderBackground|renderStaffLines|renderPlayhead|renderActivePedalSprite|renderHeader|renderActiveSprites)\s*\(/);
  const glyphs = read('SheetExport/BravuraSmuflGlyphs.swift');
  assertNoUIKitDrawing(glyphs, 'BravuraSmuflGlyphs');
  assert.doesNotMatch(glyphs, /import UIKit/);
  assert.match(glyphs, /CGPath/);
  assert.match(body(renderer, 'func drawTile('), /BravuraSmuflGlyphs\./);
  const tile = body(renderer, 'func renderTile(');
  assert.match(tile, /renderBitmap\(/);
  const bitmap = body(renderer, 'func renderBitmap(');
  assert.match(bitmap, /CGContext/);
  assert.match(bitmap, /premultipliedLast/);
  assert.match(bitmap, /makeImage\(/);
  assert.match(body(renderer, 'func drawAnnotations('), /CTLineGetTypographicBounds/);
});

test('Stage updates publish state without mutating render-thread theme or capturing FPS callbacks', () => {
  const stage = body(read('Scene3D/PianoStage3DView.swift'), 'class StageCoordinator');
  assert.doesNotMatch(body(stage, 'func updateFromSwiftUI('), /applyTheme\s*\(/);
  const sync = body(stage, 'struct StageSyncState');
  assert.match(sync, /weak var liveState: LiveFrameState\?/);
  assert.match(sync, /var hasFpsCallback: Bool/);
  assert.match(sync, /var isTornDown: Bool/);
  const fps = body(stage, 'func updateFpsCounter(');
  assert.match(fps, /stateLock\.withLock/);
  assert.match(fps, /DispatchQueue\.main\.async\s*\{\s*\[weak self\]/);
  assert.doesNotMatch(fps.split('DispatchQueue.main.async')[0], /\bonFpsUpdate\b/);
  for (const name of ['renderer', 'wakeRenderLoop', 'pauseRenderLoopIfIdle', 'detachView']) {
    assert.match(body(stage, `func ${name}(`), /isTornDown/, `${name} must reject teardown`);
  }
});

test('Sheet and search teardown invalidate pending work and Objective-C callbacks', () => {
  const sheet = body(read('Views/SheetMusicView.swift'), 'func tearDown(');
  assert.match(sheet, /renderGeneration\s*&\+=\s*1/);
  assert.match(sheet, /prefetchGate\.invalidate\(/);
  assert.match(sheet, /inFlightTileKeys\.removeAll\(/);
  const search = body(read('Views/SongSearchField.swift'), 'func dismantleUIView(');
  assert.match(search, /field\.delegate\s*=\s*nil/);
  assert.match(search, /field\.removeTarget\(nil, action: nil, for: \.allEvents\)/);
});
