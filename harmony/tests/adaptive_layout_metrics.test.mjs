import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { ARKUI_DISPLAY_STUB, loadEtsModule } from './helpers/ets_loader.mjs';

const {
  AdaptiveLayoutMetrics,
  FoldPosture,
  ViewportLayoutClass,
  ZERO_INSETS_VP,
  classifyViewport,
  resolveFoldPosture,
} = await loadEtsModule('entry/src/main/ets/app/AdaptiveLayoutMetrics.ets', {
  '@kit.ArkUI': ARKUI_DISPLAY_STUB,
});

const FoldStatus = Object.freeze({
  UNKNOWN: 0,
  EXPANDED: 1,
  FOLDED: 2,
  HALF_FOLDED: 3,
  SECOND_EXPANDED: 11,
  SECOND_HALF_FOLDED: 21,
});

function insets(top = 0, bottom = 0, left = 0, right = 0) {
  return { top, bottom, left, right };
}

test('straight phone portraits classify as compactPortrait with 1 column', () => {
  for (const [w, h, top, bottom] of [
    [360, 800, 32, 24],
    [393, 852, 47, 34],
    [412, 915, 36, 24],
  ]) {
    const m = new AdaptiveLayoutMetrics(w, h, insets(top, bottom, 0, 0), FoldStatus.UNKNOWN, []);
    assert.equal(m.layoutClass, ViewportLayoutClass.CompactPortrait, `${w}x${h}`);
    assert.equal(m.homeColumnCount, 1, `${w}x${h} cols`);
    assert.equal(m.isCompactWidth, true);
    assert.equal(m.isCompactHeight, false);
    assert.equal(m.isWidePhonePortrait, false);
    assert.equal(m.isSquareExpanded, false);
    assert.equal(m.isWide, false);
    assert.equal(m.isWideSingleRowConsole, false);
    assert.equal(m.isExpandedTwoRowConsole, false);
    assert.equal(m.isHudSingleRow, false);
    assert.equal(m.stageOverlayUsesSeparateRows, true);
    assert.equal(m.homeMaxContentWidth, undefined);
    assert.equal(m.needsTopBreathingSpace, false);
    assert.equal(m.topHudExtraPadding, 0);
    assert.equal(m.controlBarBottomPadding, bottom + 8);
    assert.equal(m.waveformHeight, 24);
  }
});

test('wide 16:10 straight phones (incl. Pura X) classify as widePhonePortrait with 2 columns', () => {
  // 1320x2120 @ ~440dpi (~2.75x scale -> 480x771 vp)
  const puraXScaled = [Math.round(1320 / 2.75), Math.round(2120 / 2.75)];
  for (const [w, h] of [
    [480, 770],
    puraXScaled,
    [430, 710], // aspect = 0.6056 >= 0.58 and width >= 420
    [420, 724], // aspect = 0.5801 >= 0.58 boundary
    [450, 900], // width >= 450 boundary
    [520, 820],
  ]) {
    const m = new AdaptiveLayoutMetrics(w, h, insets(32, 24, 0, 0), FoldStatus.UNKNOWN, []);
    assert.equal(m.layoutClass, ViewportLayoutClass.WidePhonePortrait, `${w}x${h}`);
    assert.equal(m.homeColumnCount, 2, `${w}x${h} cols`);
    assert.equal(m.isWidePhonePortrait, true);
    assert.equal(m.isCompactWidth, true);
    assert.equal(m.isCompactTwoColumn, true);
    assert.equal(m.isCompactGridCard, true);
    assert.equal(m.isHudSingleRow, false);
    assert.equal(m.homeGridSpacing, 10);
    assert.equal(m.homeCoverHeight, 76);
  }

  // Just below thresholds stay compactPortrait with 1 column
  assert.equal(classifyViewport(419, 700), ViewportLayoutClass.CompactPortrait);
  assert.equal(classifyViewport(420, 740), ViewportLayoutClass.CompactPortrait);
  assert.equal(classifyViewport(449, 900), ViewportLayoutClass.CompactPortrait);
  assert.equal(new AdaptiveLayoutMetrics(449, 900).homeColumnCount, 1);

  // Full bounds width with asymmetric insets can promote to 2 columns
  const insetPromoted = new AdaptiveLayoutMetrics(436, 820, insets(0, 0, 8, 8));
  assert.equal(insetPromoted.layoutClass, ViewportLayoutClass.CompactPortrait);
  assert.equal(insetPromoted.fullBoundsWidth, 452);
  assert.equal(insetPromoted.homeColumnCount, 2);
  assert.equal(insetPromoted.homeCoverHeight, 76);
});

test('compact landscapes classify as compactLandscape with 2-row centered console', () => {
  // 2832x1280 @ 560px (~3.5x scale -> 809x366 vp)
  const scaledWide = [Math.round(2832 / 3.5), Math.round(1280 / 3.5)];
  for (const [w, h] of [
    [852, 393],
    [915, 412],
    scaledWide,
  ]) {
    const m = new AdaptiveLayoutMetrics(w, h, insets(0, 21, 47, 0), FoldStatus.UNKNOWN, []);
    assert.equal(m.layoutClass, ViewportLayoutClass.CompactLandscape, `${w}x${h}`);
    assert.equal(m.isCompactHeight, true);
    assert.equal(m.isCompactWidth, false);
    assert.equal(m.isLandscape, true);
    assert.equal(m.isWideSingleRowConsole, false);
    assert.equal(m.isExpandedTwoRowConsole, true);
    assert.equal(m.homeColumnCount, 3, `${w}x${h} should be 3 cols when width >= 600`);
    assert.equal(m.isHudSingleRow, true);
    assert.equal(m.isTightSingleRowHud, true);
    assert.equal(m.waveformHeight, 20);
    assert.equal(m.controlBarBottomPadding, 27);
    assert.equal(m.needsTopBreathingSpace, true);
    assert.equal(m.topHudExtraPadding, 12);
    assert.equal(m.hasLeftCutout, true);
    assert.equal(m.hasRightCutout, false);
    assert.equal(m.isAsymmetricSideCutout, true);
  }

  // Narrow compact landscape (< 600vp wide, < 560vp HUD)
  const narrow = new AdaptiveLayoutMetrics(540, 360, ZERO_INSETS_VP);
  assert.equal(narrow.layoutClass, ViewportLayoutClass.CompactLandscape);
  assert.equal(narrow.homeColumnCount, 2);
  assert.equal(narrow.isHudSingleRow, false);
  assert.equal(narrow.stageOverlayUsesSeparateRows, true);
  assert.equal(narrow.controlBarBottomPadding, 6);

  // Full bounds width >= 640 promotes compact landscape to 3 cols
  const promoted = new AdaptiveLayoutMetrics(590, 380, insets(0, 0, 26, 26));
  assert.equal(promoted.homeColumnCount, 3);
});

test('bi-fold square expanded classifies as squareExpanded', () => {
  for (const [w, h, expectedCols] of [
    [740, 800, 2],
    [768, 820, 2],
    [700, 700, 2],
    [800, 740, 3],
  ]) {
    const m = new AdaptiveLayoutMetrics(w, h, insets(28, 16, 0, 0), FoldStatus.EXPANDED, []);
    assert.equal(m.layoutClass, ViewportLayoutClass.SquareExpanded, `${w}x${h}`);
    assert.equal(m.foldPosture, FoldPosture.Flat);
    assert.equal(m.isSquareExpanded, true);
    assert.equal(m.isHalfFoldedTabletop, false);
    assert.equal(m.tabletopSplitY, undefined);
    assert.equal(m.homeColumnCount, expectedCols, `${w}x${h} cols`);
    assert.equal(m.isExpandedTwoRowConsole, true);
    assert.equal(m.isWideSingleRowConsole, false);
    assert.equal(m.sheetPaneFraction, 0.45);
    assert.equal(m.isHudSingleRow, true);
  }

  // Square expanded landscape without top inset gets +10 breathing space and 22vp waveform
  const bareLandscape = new AdaptiveLayoutMetrics(800, 740, ZERO_INSETS_VP, FoldStatus.EXPANDED, []);
  assert.equal(bareLandscape.topHudExtraPadding, 10);
  assert.equal(bareLandscape.waveformHeight, 22);
  assert.equal(bareLandscape.controlBarTopPadding, 6);
  assert.equal(bareLandscape.controlBarBottomPadding, 8);
});

test('fold posture & bi-fold half-opened tabletop snap cleanly to crease rect', () => {
  const horizCrease = [{ left: 0, top: 388, width: 740, height: 24 }];
  const tabletop = new AdaptiveLayoutMetrics(
    740,
    800,
    insets(24, 18, 0, 0),
    FoldStatus.HALF_FOLDED,
    horizCrease
  );
  assert.equal(tabletop.foldPosture, FoldPosture.HalfOpenedHorizontal);
  assert.equal(tabletop.isHalfFoldedTabletop, true);
  assert.equal(tabletop.tabletopSplitY, 388);

  // Half-folded with no crease rect still reports tabletop posture, without split Y
  const noCrease = new AdaptiveLayoutMetrics(740, 800, ZERO_INSETS_VP, FoldStatus.HALF_FOLDED, []);
  assert.equal(noCrease.foldPosture, FoldPosture.HalfOpenedHorizontal);
  assert.equal(noCrease.isHalfFoldedTabletop, true);
  assert.equal(noCrease.tabletopSplitY, undefined);

  // Vertical book fold crease
  const vertCrease = [{ left: 388, top: 0, width: 24, height: 740 }];
  const book = new AdaptiveLayoutMetrics(800, 740, ZERO_INSETS_VP, FoldStatus.HALF_FOLDED, vertCrease);
  assert.equal(book.foldPosture, FoldPosture.HalfOpenedVertical);
  assert.equal(book.isHalfFoldedTabletop, false);
  assert.equal(book.tabletopSplitY, undefined);

  // Degenerate crease near top/bottom edge ignored for split Y
  assert.equal(
    new AdaptiveLayoutMetrics(740, 800, ZERO_INSETS_VP, FoldStatus.HALF_FOLDED, [
      { left: 0, top: 40, width: 740, height: 20 },
    ]).tabletopSplitY,
    undefined
  );
  assert.equal(
    new AdaptiveLayoutMetrics(740, 800, ZERO_INSETS_VP, FoldStatus.HALF_FOLDED, [
      { left: 0, top: 760, width: 740, height: 20 },
    ]).tabletopSplitY,
    undefined
  );

  // Folded and API 15 tri-fold numeric statuses
  assert.equal(resolveFoldPosture(FoldStatus.FOLDED, []), FoldPosture.Folded);
  assert.equal(resolveFoldPosture(FoldStatus.EXPANDED, []), FoldPosture.Flat);
  assert.equal(resolveFoldPosture(FoldStatus.UNKNOWN, []), FoldPosture.Unknown);
  assert.equal(resolveFoldPosture(FoldStatus.SECOND_EXPANDED, []), FoldPosture.Flat);
  assert.equal(
    resolveFoldPosture(FoldStatus.SECOND_HALF_FOLDED, horizCrease),
    FoldPosture.HalfOpenedHorizontal
  );
  assert.equal(
    resolveFoldPosture(FoldStatus.SECOND_HALF_FOLDED, vertCrease),
    FoldPosture.HalfOpenedVertical
  );
});

test('tri-fold / tablet wide classify as tabletRegular with single-row console at >= 1180vp', () => {
  // 1024x768 is shortSide=768>=560, longSide=1024<1050 -> squareExpanded (exact spec threshold!)
  assert.equal(classifyViewport(1024, 768), ViewportLayoutClass.SquareExpanded);
  assert.equal(new AdaptiveLayoutMetrics(1024, 768).homeColumnCount, 3);
  assert.equal(new AdaptiveLayoutMetrics(1024, 768).isWideSingleRowConsole, false);

  // >= 1050 longSide tablets / tri-fold expanded -> tabletRegular
  const midTablet = new AdaptiveLayoutMetrics(1179, 820, insets(24, 16, 0, 0), FoldStatus.SECOND_EXPANDED, []);
  assert.equal(midTablet.layoutClass, ViewportLayoutClass.TabletRegular);
  assert.equal(midTablet.foldPosture, FoldPosture.Flat);
  assert.equal(midTablet.isWide, true);
  assert.equal(midTablet.isWideSingleRowConsole, false);
  assert.equal(midTablet.isExpandedTwoRowConsole, true);
  assert.equal(midTablet.showBackButtonLabel, true);
  assert.equal(midTablet.showInfoButtonLabel, false);
  assert.equal(midTablet.homeMaxContentWidth, 1320);

  for (const [w, h] of [
    [1180, 820],
    [1280, 800],
    [1440, 960],
  ]) {
    const m = new AdaptiveLayoutMetrics(w, h, insets(24, 16, 0, 0), FoldStatus.EXPANDED, []);
    assert.equal(m.layoutClass, ViewportLayoutClass.TabletRegular, `${w}x${h}`);
    assert.equal(m.isWide, true);
    assert.equal(m.isWideSingleRowConsole, true, `${w}x${h} single row console`);
    assert.equal(m.isExpandedTwoRowConsole, false);
    assert.equal(m.isHudSingleRow, true);
    assert.equal(m.isTightSingleRowHud, false);
    assert.equal(m.showBackButtonLabel, true);
    assert.equal(m.showInfoButtonLabel, w >= 1220);
    assert.equal(m.homeColumnCount, 3);
    assert.equal(m.homeMaxContentWidth, 1320);
    assert.equal(m.sheetPaneFraction, 0.46);
  }

  // Portrait tablet (768x1080)
  const portTab = new AdaptiveLayoutMetrics(768, 1080, insets(28, 20, 0, 0));
  assert.equal(portTab.layoutClass, ViewportLayoutClass.TabletRegular);
  assert.equal(portTab.homeColumnCount, 2);
  assert.equal(portTab.isWide, false);
  assert.equal(portTab.isWideSingleRowConsole, false);
  assert.equal(portTab.isExpandedTwoRowConsole, true);
});

test('cutout, top breathing space, and sheetPaneHeight rules hold across all ranges', () => {
  // Top breathing space matrix
  assert.equal(new AdaptiveLayoutMetrics(393, 852, insets(0, 0, 0, 0)).topHudExtraPadding, 15);
  assert.equal(new AdaptiveLayoutMetrics(393, 852, insets(11, 0, 0, 0)).topHudExtraPadding, 15);
  assert.equal(new AdaptiveLayoutMetrics(393, 852, insets(12, 0, 0, 0)).topHudExtraPadding, 12);
  assert.equal(new AdaptiveLayoutMetrics(393, 852, insets(27, 0, 0, 0)).topHudExtraPadding, 12);
  assert.equal(new AdaptiveLayoutMetrics(393, 852, insets(28, 0, 0, 0)).topHudExtraPadding, 0);

  assert.equal(new AdaptiveLayoutMetrics(852, 393, insets(8, 0, 0, 0)).topHudExtraPadding, 12);
  assert.equal(new AdaptiveLayoutMetrics(852, 393, insets(12, 0, 0, 0)).topHudExtraPadding, 8);
  assert.equal(new AdaptiveLayoutMetrics(800, 740, insets(8, 0, 0, 0)).topHudExtraPadding, 10);
  assert.equal(new AdaptiveLayoutMetrics(800, 740, insets(16, 0, 0, 0)).topHudExtraPadding, 8);

  // Asymmetric cutout threshold (> 8vp difference)
  const rightCutout = new AdaptiveLayoutMetrics(852, 393, insets(0, 0, 0, 44));
  assert.equal(rightCutout.hasRightCutout, true);
  assert.equal(rightCutout.hasLeftCutout, false);
  assert.equal(rightCutout.isAsymmetricSideCutout, true);
  assert.equal(rightCutout.homeTrailingPadding, 12); // homeHorizontalPadding=13, capped <= 12 when inset >= 24
  assert.equal(rightCutout.hudTrailingPadding, 10); // capped <= 10 when inset >= 24
  assert.equal(rightCutout.homeLeadingPadding, 14); // corner edge target for 3-col 760..979

  const narrowLandCutout = new AdaptiveLayoutMetrics(700, 360, insets(0, 0, 0, 44));
  assert.equal(narrowLandCutout.homeTrailingPadding, 9); // homeHorizontalPadding=9 for 3-col <760
  assert.equal(narrowLandCutout.homeLeadingPadding, 11); // corner edge target for 3-col <760

  const symmetricSmall = new AdaptiveLayoutMetrics(852, 393, insets(0, 0, 4, 12));
  assert.equal(symmetricSmall.isAsymmetricSideCutout, false);

  // Leading/trailing corner edge target when no breathing space needed
  const safePortrait = new AdaptiveLayoutMetrics(393, 852, insets(44, 34, 0, 0));
  assert.equal(safePortrait.homeLeadingPadding, safePortrait.homeHorizontalPadding);
  assert.equal(safePortrait.hudLeadingPadding, safePortrait.hudHorizontalPadding);

  // sheetPaneHeight clamping & stage bounds
  const phone = new AdaptiveLayoutMetrics(393, 852);
  assert.equal(phone.sheetPaneHeight(50), 25); // use the real available height
  assert.equal(phone.sheetPaneHeight(600), 258); // 600 * 0.43
  assert.equal(phone.sheetPaneHeight(1200), 350); // capped at max 350

  const land = new AdaptiveLayoutMetrics(852, 393);
  assert.equal(land.sheetPaneHeight(300), 108); // 300 * 0.36
  assert.equal(land.sheetPaneHeight(700), 220); // capped at max 220

  const wide = new AdaptiveLayoutMetrics(1280, 800);
  assert.equal(wide.sheetPaneHeight(700), 322); // 700 * 0.46
  assert.equal(wide.sheetPaneHeight(1200), 396); // capped at max 396
});

function source(name) {
  return readFileSync(new URL('../entry/src/main/ets/' + name + '.ets', import.meta.url), 'utf8');
}

// Run the component's own event and drawing methods without loading ArkUI's declarative builders.
function methods(name, names, globals = {}) {
  const code = source(name);
  const members = names.map(method => {
    const start = code.search(new RegExp('^  private (?:async )?' + method + '\\(', 'm'));
    assert.ok(start >= 0, method);
    return code.slice(start, code.indexOf('\n  }', start) + 4);
  });
  const body = stripTypeScriptTypes('class Component {\n' + members.join('\n') + '\n}');
  return Function(...Object.keys(globals), body + '\nreturn new Component()')(...Object.values(globals));
}

test('[1] merge each window edge independently, round outward and survive unsupported avoid areas', () => {
  let stored;
  const ability = methods('entryability/EntryAbility', ['updateSafeAreaInsets'], {
    window: { AvoidAreaType: { TYPE_SYSTEM: 0, TYPE_CUTOUT: 1, TYPE_NAVIGATION_INDICATOR: 2 } },
    AppStorage: { setOrCreate(key, value) { assert.equal(key, 'safeAreaInsetsVp'); stored = value; } },
    hilog: { warn() {} }, LOG_DOMAIN: 0, LOG_TAG: '',
  });
  ability.pxToVpSafe = px => px / 3;
  const rects = (top, bottom, left, right) => ({
    topRect: { height: top }, bottomRect: { height: bottom },
    leftRect: { width: left }, rightRect: { width: right },
  });
  const areas = [rects(77, 30, 0, 1), rects(28, 0, 139, 0), rects(0, 103, 9, 21)];
  const win = { getWindowAvoidArea(index) {
    if (!areas[index]) throw new Error('unsupported');
    return areas[index];
  } };
  ability.updateSafeAreaInsets(win);
  assert.deepEqual(stored, insets(26, 35, 47, 7));
  areas[1] = rects(0, 0, 0, 139);
  areas[2] = undefined;
  ability.updateSafeAreaInsets(win);
  assert.deepEqual(stored, insets(26, 10, 0, 47));
});

test('[1,2] six window layouts reserve insets exactly once, including mirrored landscape and tabletop', () => {
  for (const [w, h, edges, expected, fold = 0] of [
    [360, 800, insets(32, 38), 'CompactPortrait'],
    [480, 770, insets(36, 28), 'WidePhonePortrait'],
    [852, 393, insets(18, 34, 47, 0), 'CompactLandscape'],
    [852, 393, insets(18, 34, 0, 47), 'CompactLandscape'],
    [740, 800, insets(28, 18), 'SquareExpanded', FoldStatus.EXPANDED],
    [740, 800, insets(28, 18), 'SquareExpanded', FoldStatus.HALF_FOLDED],
    [1280, 800, insets(28, 32, 6, 8), 'TabletRegular'],
  ]) {
    const crease = [{ top: 378, height: 54, width: 740, left: 0 }];
    const m = AdaptiveLayoutMetrics.fromWindow(w, h, edges, fold, crease);
    assert.equal(m.layoutClass, ViewportLayoutClass[expected]);
    assert.equal(m.fullBoundsWidth, w);
    assert.equal(m.fullBoundsHeight, h);
    assert.equal(m.hudWidth + m.hudLeadingPadding + m.hudTrailingPadding, w - edges.left - edges.right);
    assert.equal(m.consoleWidth + m.controlBarLeadingPadding + m.controlBarTrailingPadding, m.widthVp);
    assert.ok(m.controlBarBottomPadding >= edges.bottom + 6);
    assert.ok(m.volumeSliderWidth >= 52);
    if (fold === FoldStatus.HALF_FOLDED) {
      assert.equal(m.splitSheetHeight(580, 80), 298);
      assert.equal(m.tabletopGap(580, 80), 54);
      assert.equal(m.tabletopGap(320, 80), 0);
      assert.equal(m.splitSheetHeight(320, 80), m.sheetPaneHeight(320));
    } else {
      assert.equal(m.tabletopGap(580, 80), 0);
    }
    if (m.isCompactHeight) {
      for (const stage of [160, 182, 212, 300]) {
        const sheet = m.sheetPaneHeight(stage);
        assert.ok(sheet >= 66 && sheet <= stage / 2);
        assert.ok(m.widthVp / (stage - sheet) < 9.5, 'within tested shallow camera aspect');
      }
    }
  }
});

test('[2] console density and top row choose controls from usable width', () => {
  const view = methods('views/ControlBarView', ['useSingleRowLayout', 'isCompactDensity', 'controlHeight', 'playButtonSize']);
  for (const [width, height, tempo, volume, count, single] of [
    [360, 800, 0, 52, false, false], [480, 770, 0, 52, false, false],
    [510, 820, 68, 52, false, false], [600, 393, 68, 52, true, false],
    [805, 350, 92, 112, true, false], [800, 740, 92, 112, true, false], [850, 740, 120, 148, true, false],
    [1180, 800, 44, 76, true, true], [1440, 960, 78, 76, true, true],
  ]) {
    const m = view.metrics = new AdaptiveLayoutMetrics(width, height, insets(24, 35));
    assert.equal(m.tempoSliderWidth, tempo);
    assert.equal(m.volumeSliderWidth, volume);
    assert.equal(m.showPlaylistCount, count);
    assert.equal(view.useSingleRowLayout(), single);
    assert.ok(view.playButtonSize() > view.controlHeight());
    if (width === 360) assert.equal(m.showModeLabels, false);
    if (m.isHudSingleRow) assert.ok(m.hudTitleLimit <= m.hudWidth * 0.22);
  }
  view.metrics = AdaptiveLayoutMetrics.fromWindow(1200, 820, insets(24, 28, 46, 0), 0, []);
  assert.equal(view.useSingleRowLayout(), false);
});

test('[2] waveform draws the last bin, pedal, loop and playhead inside the track in both themes', () => {
  const canvas = methods('views/ControlBarView', ['redraw']);
  for (const isDarkMode of [true, false]) for (const progressRatio of [0, 0.5, 1]) {
    const rects = [];
    const ctx = {
      clearRect() {}, createLinearGradient: () => ({ addColorStop() {} }),
      fillRect(x, y, w, h) { rects.push({ x, y, w, h, color: this.fillStyle }); },
      beginPath() {}, arc(x, y, r) { assert.ok(x >= r + 1 && x + r + 1 <= 93); }, fill() {}, stroke() {},
    };
    Object.assign(canvas, { canvasW: 93, canvasH: 20, isDarkMode, progressRatio, ctx,
      waveformBars: [...Array(71).fill(0.5), 1], showPedal: true, waveformPedal: [0, 1],
      loopState: 'active', loopStartRatio: 0.999, loopEndRatio: 1 });
    canvas.redraw();
    assert.equal(rects.length, 78);
    assert.equal(rects[73].h, 14);
    assert.ok(rects[73].x > 91 && rects[1].y === 17.5);
    assert.equal(rects[75].color, isDarkMode ? '#7DD3FC' : '#005682');
    for (const { x, y, w, h } of rects) assert.ok(x >= 0 && y >= 0 && x + w <= 93 && y + h <= 20);
  }
});

test('[2] scrub release uses changed touches and cancel always clears dragging', () => {
  const TouchType = { Down: 0, Move: 1, Up: 2, Cancel: 3 };
  const control = methods('views/ControlBarView', ['safeTotalBeats', 'handleScrubTouch'], { TouchType });
  const seeks = [];
  Object.assign(control, { playback: { totalBeats: 80 }, scrubTrackWidth: 100, onSeekBeat: b => seeks.push(b) });
  const send = (type, touches = [], changedTouches = []) => control.handleScrubTouch({ type, touches, changedTouches });
  send(0, [{ x: -1 }]);
  assert.equal(control.isScrubbing, true);
  send(1, [{ x: 50 }]);
  send(2, [], [{ x: 101 }]);
  assert.equal(control.isScrubbing, false);
  send(0, [{ x: 25 }]);
  send(3);
  assert.equal(control.isScrubbing, false);
  assert.deepEqual(seeks, [0, 40, 80, 20]);
});

test('[2] orientation request survives intermediate portrait layouts and releases on return or exit', async () => {
  const calls = [];
  const win = { async setPreferredOrientation(o) { calls.push(o); } };
  const view = methods('views/VisualizerView', ['toggleOrientation', 'releaseOrientation', 'onMetricsChanged', 'showSheetPane'], {
    window: { getLastWindow: async () => win, Orientation: { PORTRAIT: 1, AUTO_ROTATION_LANDSCAPE: 2, AUTO_ROTATION_RESTRICTED: 3 } },
  });
  Object.assign(view, { orientationRequest: 0, metrics: { isLandscape: false, isHalfFoldedTabletop: true },
    getUIContext: () => ({ getHostContext: () => ({}) }), settings: { mode: 'waterfall' } });
  assert.equal(view.showSheetPane(), false);
  view.settings.mode = 'sheet';
  assert.equal(view.showSheetPane(), true);
  await view.toggleOrientation();
  view.onMetricsChanged();
  view.metrics.isLandscape = true;
  await view.toggleOrientation();
  view.metrics.isLandscape = false;
  view.onMetricsChanged();
  assert.deepEqual(calls, [2, 1, 3]);
  const pending = view.toggleOrientation();
  view.releaseOrientation();
  await pending;
  assert.deepEqual(calls, [2, 1, 3]);
});

test('[2] meter, pickup, full and compact badges in the eight shipped languages follow a backward seek', async () => {
  const { STANDARD_HARMONY_STUBS } = await import('./helpers/ets_loader.mjs');
  const { PlaybackEngine } = await loadEtsModule('entry/src/main/ets/engine/PlaybackEngine.ets', STANDARD_HARMONY_STUBS);
  const { ALL_APP_LANGUAGES, AppLanguageStore } = await loadEtsModule('entry/src/main/ets/app/AppLanguage.ets', STANDARD_HARMONY_STUBS);
  const languageStore = new AppLanguageStore({
    getRawFileContentSync: file => readFileSync(new URL('../entry/src/main/resources/rawfile/' + file, import.meta.url)),
  });
  const engine = new PlaybackEngine();
  engine.loadSong({
    meta: { id: 'meter-test', bpm: 120, timeSignature: { numerator: 4, denominator: 4 } },
    score: { notes: [], pedalEvents: [], dynamics: [], totalBeats: 9, pickupBeats: 1,
      timeSignatureChanges: [{ beat: 5, numerator: 3, denominator: 4 }] },
  });
  const view = methods('views/VisualizerView', ['measureBadgeText', 'dynamicsText'], {
    makeThreeArgMap: (a, b, c, d, e, f) => new Map([[a, b], [c, d], [e, f]]),
  });
  for (const [beat, measure, numerator] of [[0, 0, 4], [1, 1, 4], [5, 2, 3], [4, 1, 4]]) {
    engine.seekToBeat(beat);
    const snap = engine.snapshot;
    assert.equal(snap.currentMeasure, measure);
    assert.equal(snap.currentTimeSignature.numerator, numerator);
    view.playback = { isPickup: measure === 0, measureNumber: measure, beatInMeasure: snap.currentBeatInMeasure + 1,
      beatsPerMeasure: numerator, dynamicLabel: 'mf' };
    for (const language of ALL_APP_LANGUAGES) for (const compact of [true, false]) {
      Object.assign(view, { language, languageStore, metrics: { isCompactHeight: compact } });
      const key = !measure ? 'native.pickupBeat' : (compact ? 'native.compactMeasureBeat' : 'native.measureBeat');
      const args = [String(snap.currentBeatInMeasure + 1), String(numerator)];
      if (measure) args.unshift(String(measure));
      const expected = languageStore.text(language, key, new Map(args.map((arg, i) => ['p' + i, arg])));
      assert.equal(view.measureBadgeText(), expected);
      assert.doesNotMatch(expected, /\{|native\./);
      assert.equal(view.dynamicsText(), compact ? 'mf' : languageStore.text(language, 'music.dynamic.mf'));
    }
  }
});

test('[2] sheet touch-up and cancellation may have no remaining fingers', () => {
  const TouchType = { Down: 0, Move: 1, Up: 2, Cancel: 3 };
  const sheet = methods('sheet/SheetMusicView', ['handleTouchEvent'], {
    TouchType, SheetEngravingEngine: { hitTestBeat: () => 7 }, DRAG_THRESHOLD_VP: 4,
  });
  const seeks = [];
  Object.assign(sheet, { layout: { totalBeats: 24 }, metrics: { beatScale: 40 },
    resolveCurrentBeat: () => 10, emitSeek: beat => seeks.push(beat) });
  for (const end of [TouchType.Up, TouchType.Cancel]) {
    sheet.handleTouchEvent({ type: TouchType.Down, changedTouches: [], touches: [{ x: 200, y: 20 }] });
    sheet.handleTouchEvent({ type: end, changedTouches: [], touches: [] });
    assert.equal(sheet.isTouchDown, false);
  }
  assert.deepEqual(seeks, [7]);
});

test('[1,2,3] page and drawer bindings keep insets outside interactive controls', () => {
  const root = source('views/PianoVisRoot');
  for (const name of ['HomeView', 'ComposerSongsView', 'FavoritesView', 'VisualizerView', 'PianoVisRoot']) {
    const view = source('views/' + name);
    for (const edge of ['top', 'left', 'right']) assert.ok(view.includes('safeAreaInsets.' + edge), name + ' ' + edge);
    if (name !== 'VisualizerView') assert.ok(view.includes('bottom: this.metrics.safeAreaInsets.bottom'), name);
  }
  for (const name of ['SettingsSheet', 'SongInfoSheet', 'PlaylistSheet', 'LibraryManagerSheet']) {
    assert.ok(root.slice(root.indexOf('private activeSheetOverlay()'), root.indexOf('  build()')).includes(name + '({'));
    assert.ok(source('views/' + name).includes('FlexWrap.Wrap'));
  }
  const index = source('pages/Index');
  assert.match(index, /AdaptiveLayoutMetrics\.fromWindow/);
  assert.match(index, /expandSafeArea\(\[SafeAreaType.SYSTEM, SafeAreaType.CUTOUT\]/);
  assert.match(source('views/PlaylistSheet'), /this\.queueControls\(\)\s*\}\s*\.constraintSize\(\{ maxHeight: '42%'/);
  assert.match(source('views/SettingsSheet'), /flexGrow\(1\)\s*\.flexShrink\(0\)/);
  assert.match(source('views/SongCardView'), /maxLines\(2\)\s*\.layoutWeight\(1\)/);
  assert.match(source('views/SongInfoSheet'), /ui\.songInfoDrawer\.pickupNote/);
  assert.match(source('views/SolfegeRibbonView'), /width\(this\.maxRibbonWidth\)/);
  assert.match(source('views/PedalLyreView'), /constraintSize\(\{ minHeight: this\.compact/);
  assert.match(source('views/ControlBarView'), /bottom: this\.metrics\.controlBarBottomPadding/);
  assert.match(source('views/UiIcons'), /case 'rotateScreen'/);
  assert.match(source('pages/HarmonyAppBridge'), /snap\.playbackSnapshot\.currentTimeSignature/);
});

test('[2] grand staff paints ten lines and both time signatures at the current beat, with edge-safe bar numbers', async () => {
  const { STANDARD_HARMONY_STUBS } = await import('./helpers/ets_loader.mjs');
  const { computeStaffMetrics, lowerBound } = await loadEtsModule('entry/src/main/ets/sheet/SheetEngravingEngine.ets', STANDARD_HARMONY_STUBS);
  const { resolveSheetContrastPalette } = await loadEtsModule('entry/src/main/ets/sheet/SheetTypes.ets', STANDARD_HARMONY_STUBS);
  const sheet = methods('sheet/SheetMusicView', ['drawHeader', 'drawMeasures'], {
    lowerBound, drawTrebleClef() {}, drawBassClef() {},
    SheetEngravingEngine: { resolveBarlineX: x => ({ x, crowded: false }) },
  });
  const four = { numerator: 4, denominator: 4 };
  const three = { numerator: 3, denominator: 4 };
  const layout = { keySharps: 0, timeSignature: four, measureBarBeats: [1, 5],
    trebleExtension: 1, bassExtension: 1, hasChords: true, hasPedals: true,
    measures: [{ timeSignature: four, index: 1, barlineBeat: 180 }, { timeSignature: three, index: 125, barlineBeat: 749 }] };
  for (const dark of [true, false]) for (const height of [64, 76, 88, 96, 110, 170, 260]) {
    const metrics = computeStaffMetrics(760, height, layout, false);
    const palette = resolveSheetContrastPalette(dark);
    const texts = [], lines = [];
    const ctx = {
      createLinearGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, stroke() {},
      moveTo() {}, bezierCurveTo() {}, lineTo(x, y) { if (x > 12) lines.push(y); },
      fillText(text, x, y) { assert.ok(x >= 0 && x < 760 && y > 0 && y < height); texts.push(text); },
      measureText: label => ({ width: label.length * 6 }),
    };
    for (const beat of [0.5, 5, 4.9]) {
      texts.length = lines.length = 0;
      sheet.drawHeader(ctx, layout, metrics, palette, beat);
      assert.equal(new Set(lines).size, 10);
      assert.ok(Math.min(...lines) > 0 && Math.max(...lines) < height);
      const numerator = beat < 5 ? '4' : '3';
      assert.deepEqual(texts, [numerator, '4', numerator, '4']);
    }
    texts.length = 0;
    sheet.drawMeasures(ctx, layout, metrics, palette, 1, 200, 0, 1);
    assert.deepEqual(texts, ['1'], 'three-digit number that would be cut off is deferred');
  }
});
