import assert from 'node:assert/strict';
import test from 'node:test';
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
    assert.equal(m.controlBarBottomPadding, 22);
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
    assert.equal(m.controlBarBottomPadding, 18);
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
  assert.equal(phone.sheetPaneHeight(50), 60); // safeStage clamped to 120, dynamicMax = 60
  assert.equal(phone.sheetPaneHeight(600), 258); // 600 * 0.43
  assert.equal(phone.sheetPaneHeight(1200), 350); // capped at max 350

  const land = new AdaptiveLayoutMetrics(852, 393);
  assert.equal(land.sheetPaneHeight(300), 126); // 300 * 0.42
  assert.equal(land.sheetPaneHeight(700), 220); // capped at max 220

  const wide = new AdaptiveLayoutMetrics(1280, 800);
  assert.equal(wide.sheetPaneHeight(700), 322); // 700 * 0.46
  assert.equal(wide.sheetPaneHeight(1200), 396); // capped at max 396
});
