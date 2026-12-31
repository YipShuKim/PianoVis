import { display } from '@kit.ArkUI';

export enum ViewportLayoutClass {
  CompactPortrait = 'compactPortrait',
  WidePhonePortrait = 'widePhonePortrait',
  CompactLandscape = 'compactLandscape',
  SquareExpanded = 'squareExpanded',
  TabletRegular = 'tabletRegular'
}

export enum FoldPosture {
  Unknown = 'unknown',
  Flat = 'flat',
  Folded = 'folded',
  HalfOpenedHorizontal = 'halfOpenedHorizontal',
  HalfOpenedVertical = 'halfOpenedVertical'
}

export interface EdgeInsetsVp {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface CreaseRectVp {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const ZERO_INSETS_VP: EdgeInsetsVp = {
  top: 0,
  bottom: 0,
  left: 0,
  right: 0
};

export function classifyViewport(widthVp: number, heightVp: number): ViewportLayoutClass {
  const width = Math.max(1, widthVp);
  const height = Math.max(1, heightVp);
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);

  if (height < 520 && width > height) {
    return ViewportLayoutClass.CompactLandscape;
  }
  if (width < 560 && height >= width) {
    const aspect = width / height;
    if (width >= 450 || (width >= 420 && aspect >= 0.58)) {
      return ViewportLayoutClass.WidePhonePortrait;
    }
    return ViewportLayoutClass.CompactPortrait;
  }
  if (shortSide >= 560 && longSide >= 1050) {
    return ViewportLayoutClass.TabletRegular;
  }
  if (shortSide >= 520) {
    return ViewportLayoutClass.SquareExpanded;
  }
  return width > height ? ViewportLayoutClass.CompactLandscape : ViewportLayoutClass.CompactPortrait;
}

// Tri-fold display statuses introduced in API 15; compared numerically to stay compatible with API 12.
const FOLD_STATUS_SECOND_EXPANDED = 11;
const FOLD_STATUS_SECOND_HALF_FOLDED = 21;

export function resolveFoldPosture(
  foldStatus: display.FoldStatus,
  creaseRects: ReadonlyArray<CreaseRectVp>
): FoldPosture {
  const statusCode = foldStatus as number;
  if (foldStatus === display.FoldStatus.FOLD_STATUS_FOLDED) {
    return FoldPosture.Folded;
  }
  if (
    foldStatus === display.FoldStatus.FOLD_STATUS_HALF_FOLDED ||
    statusCode === FOLD_STATUS_SECOND_HALF_FOLDED
  ) {
    if (creaseRects.length > 0) {
      const primary = creaseRects[0];
      return primary.width >= primary.height
        ? FoldPosture.HalfOpenedHorizontal
        : FoldPosture.HalfOpenedVertical;
    }
    return FoldPosture.HalfOpenedHorizontal;
  }
  if (
    foldStatus === display.FoldStatus.FOLD_STATUS_EXPANDED ||
    statusCode === FOLD_STATUS_SECOND_EXPANDED
  ) {
    return FoldPosture.Flat;
  }
  return FoldPosture.Unknown;
}

export class AdaptiveLayoutMetrics {
  readonly widthVp: number;
  readonly heightVp: number;
  readonly safeAreaInsets: EdgeInsetsVp;
  readonly foldStatus: display.FoldStatus;
  readonly creaseRects: ReadonlyArray<CreaseRectVp>;
  readonly foldPosture: FoldPosture;
  readonly layoutClass: ViewportLayoutClass;

  constructor(
    widthVp: number,
    heightVp: number,
    safeAreaInsets: EdgeInsetsVp = ZERO_INSETS_VP,
    foldStatus: display.FoldStatus = display.FoldStatus.FOLD_STATUS_UNKNOWN,
    creaseRects: ReadonlyArray<CreaseRectVp> = []
  ) {
    this.widthVp = Math.max(1, widthVp);
    this.heightVp = Math.max(1, heightVp);
    this.safeAreaInsets = safeAreaInsets;
    this.foldStatus = foldStatus;
    this.creaseRects = creaseRects;
    this.foldPosture = resolveFoldPosture(foldStatus, creaseRects);
    this.layoutClass = classifyViewport(this.widthVp, this.heightVp);
  }

  // [1] Window dimensions include avoid areas. Layout breakpoints use usable space.
  static fromWindow(width: number, height: number, insets: EdgeInsetsVp,
    status: display.FoldStatus, creases: ReadonlyArray<CreaseRectVp>): AdaptiveLayoutMetrics {
    return new AdaptiveLayoutMetrics(width - insets.left - insets.right,
      height - insets.top - insets.bottom, insets, status, creases);
  }

  get aspectRatio(): number {
    return this.widthVp / Math.max(1, this.heightVp);
  }

  get fullBoundsWidth(): number {
    return this.widthVp + this.safeAreaInsets.left + this.safeAreaInsets.right;
  }

  get fullBoundsHeight(): number {
    return this.heightVp + this.safeAreaInsets.top + this.safeAreaInsets.bottom;
  }

  get isCompactHeight(): boolean {
    return this.layoutClass === ViewportLayoutClass.CompactLandscape || this.heightVp < 520;
  }

  get isCompactWidth(): boolean {
    return (
      this.layoutClass === ViewportLayoutClass.CompactPortrait ||
      this.layoutClass === ViewportLayoutClass.WidePhonePortrait ||
      this.widthVp < 560
    );
  }

  get isWidePhonePortrait(): boolean {
    return this.layoutClass === ViewportLayoutClass.WidePhonePortrait;
  }

  get isSquareExpanded(): boolean {
    return this.layoutClass === ViewportLayoutClass.SquareExpanded;
  }

  get isLandscape(): boolean {
    return this.widthVp > this.heightVp;
  }

  get hasRightCutout(): boolean {
    return this.safeAreaInsets.right > this.safeAreaInsets.left + 8;
  }

  get hasLeftCutout(): boolean {
    return this.safeAreaInsets.left > this.safeAreaInsets.right + 8;
  }

  get isAsymmetricSideCutout(): boolean {
    return this.hasRightCutout || this.hasLeftCutout;
  }

  get isHalfFoldedTabletop(): boolean {
    return this.foldPosture === FoldPosture.HalfOpenedHorizontal;
  }

  get isWide(): boolean {
    return this.layoutClass === ViewportLayoutClass.TabletRegular && this.widthVp >= 1020;
  }

  get isWideSingleRowConsole(): boolean {
    return this.layoutClass === ViewportLayoutClass.TabletRegular && this.widthVp >= 1180;
  }

  get isExpandedTwoRowConsole(): boolean {
    return !this.isCompactWidth && !this.isWideSingleRowConsole;
  }

  get needsTopBreathingSpace(): boolean {
    return this.safeAreaInsets.top < 28;
  }

  get topHudExtraPadding(): number {
    if (this.safeAreaInsets.top < 12) {
      if (this.isSquareExpanded && this.isLandscape) {
        return 10;
      }
      if (this.layoutClass === ViewportLayoutClass.CompactLandscape) {
        return 12;
      }
      return 15;
    }
    if (this.safeAreaInsets.top < 28) {
      return this.layoutClass === ViewportLayoutClass.CompactLandscape ||
        (this.isSquareExpanded && this.isLandscape)
        ? 8
        : 12;
    }
    return 0;
  }

  /**
   * Returns the upper hinge edge (in vp) when the device is half-folded in tabletop posture.
   */
  get tabletopSplitY(): number | undefined {
    if (!this.isHalfFoldedTabletop || this.creaseRects.length === 0) {
      return undefined;
    }
    const crease = this.creaseRects[0];
    if (crease.top <= 40 || crease.top + crease.height >= this.fullBoundsHeight - this.safeAreaInsets.bottom - 40) {
      return undefined;
    }
    return crease.top;
  }

  // MARK: - Split-Screen Sheet Pane Metrics

  get sheetPaneFraction(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 0.43;
      case ViewportLayoutClass.CompactLandscape:
        return 0.36;
      case ViewportLayoutClass.SquareExpanded:
        return 0.45;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 1020 ? 0.46 : 0.45;
    }
  }

  get sheetPaneMinHeight(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 210;
      case ViewportLayoutClass.CompactLandscape:
        return 96;
      case ViewportLayoutClass.SquareExpanded:
        return 220;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 1020 ? 250 : 220;
    }
  }

  get sheetPaneMaxHeight(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 350;
      case ViewportLayoutClass.CompactLandscape:
        return 220;
      case ViewportLayoutClass.SquareExpanded:
        return 370;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 1020 ? 396 : 370;
    }
  }

  sheetPaneHeight(stageHeightVp: number): number {
    // [2] Never invent height on compact screens. Leave room for the entire keyboard.
    const safeStage = Math.max(0, stageHeightVp);
    const preferred = safeStage * this.sheetPaneFraction;
    const piano = this.isCompactHeight ? Math.min(safeStage * 0.58, this.widthVp / 6.8) : 0;
    const dynamicMax = Math.min(this.sheetPaneMaxHeight, safeStage * 0.50, safeStage - piano);
    const dynamicMin = Math.min(this.sheetPaneMinHeight, dynamicMax);
    return Math.min(Math.max(preferred, dynamicMin), dynamicMax);
  }

  // [1, 2] Both crease and HUD are in window coordinates. Reserve the full hinge only inside the stage.
  tabletopGap(stage: number, hud: number): number {
    const split = this.tabletopSplitY;
    if (split === undefined) return 0;
    const gap = Math.max(0, this.creaseRects[0].height);
    return split - hud >= 64 && split - hud + gap <= stage - 64 ? gap : 0;
  }

  splitSheetHeight(stage: number, hud: number): number {
    const split = this.tabletopSplitY;
    if (split !== undefined && this.tabletopGap(stage, hud) > 0) return split - hud;
    return this.sheetPaneHeight(stage);
  }

  // MARK: - Home Catalog Grid Metrics

  get homeColumnCount(): number {
    if (this.widthVp > this.heightVp) {
      if (this.widthVp >= 600 || this.fullBoundsWidth >= 640) {
        return 3;
      }
      return 2;
    }
    if (this.widthVp >= 980) {
      return 3;
    }
    const aspect = this.aspectRatio;
    const fullWidth = this.fullBoundsWidth;
    const fullAspect = fullWidth / Math.max(1, this.fullBoundsHeight);
    if (
      fullWidth >= 450 ||
      this.widthVp >= 450 ||
      (fullWidth >= 420 && fullAspect >= 0.58) ||
      (this.widthVp >= 420 && aspect >= 0.58)
    ) {
      return 2;
    }
    return 1;
  }

  get isCompactTwoColumn(): boolean {
    return this.homeColumnCount === 2 && this.widthVp < 600;
  }

  get isCompactGridCard(): boolean {
    return (this.homeColumnCount === 2 && this.widthVp < 600) ||
      (this.homeColumnCount >= 3 && this.widthVp < 920);
  }

  get homeHorizontalPadding(): number {
    if (this.homeColumnCount >= 3 && this.widthVp < 760) {
      return 9;
    }
    if (this.homeColumnCount >= 3 && this.widthVp < 980) {
      return 13;
    }
    if (this.isCompactTwoColumn) {
      return this.widthVp < 420 ? 12 : 14;
    }
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 14;
      case ViewportLayoutClass.CompactLandscape:
        return 16;
      case ViewportLayoutClass.SquareExpanded:
        return 18;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 980 ? 26 : 20;
    }
  }

  private cornerEdgeTarget(): number {
    if (this.homeColumnCount >= 3 && this.widthVp < 760) {
      return 11;
    }
    if (this.isCompactGridCard || (this.homeColumnCount >= 3 && this.widthVp < 980)) {
      return 14;
    }
    return 20;
  }

  get homeLeadingPadding(): number {
    const base = this.homeHorizontalPadding;
    if (this.safeAreaInsets.left >= 24) {
      return Math.min(base, 12);
    }
    if (!this.needsTopBreathingSpace) {
      return base;
    }
    return Math.max(base, this.cornerEdgeTarget() - this.safeAreaInsets.left);
  }

  get homeTrailingPadding(): number {
    const base = this.homeHorizontalPadding;
    if (this.safeAreaInsets.right >= 24) {
      return Math.min(base, 12);
    }
    if (!this.needsTopBreathingSpace) {
      return base;
    }
    return Math.max(base, this.cornerEdgeTarget() - this.safeAreaInsets.right);
  }

  get homeTopPadding(): number {
    return (this.isCompactHeight ? 4 : 6) + this.topHudExtraPadding;
  }

  get homeGridSpacing(): number {
    if (this.homeColumnCount >= 3 && this.widthVp < 760) {
      return 8;
    }
    if (this.homeColumnCount >= 3 && this.widthVp < 980) {
      return 12;
    }
    if (this.isCompactTwoColumn) {
      return 10;
    }
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 12;
      case ViewportLayoutClass.CompactLandscape:
        return 12;
      case ViewportLayoutClass.SquareExpanded:
        return 14;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 980 ? 16 : 14;
    }
  }

  get homeCoverHeight(): number {
    if (this.homeColumnCount >= 3) {
      if (this.widthVp < 760) {
        return 62;
      }
      if (this.widthVp < 980) {
        return 76;
      }
      return 116;
    }
    if (this.isCompactTwoColumn) {
      return this.widthVp < 420 ? 72 : 76;
    }
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 104;
      case ViewportLayoutClass.CompactLandscape:
        return 96;
      case ViewportLayoutClass.SquareExpanded:
        return 108;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 980 ? 116 : 108;
    }
  }

  get homeMaxContentWidth(): number | undefined {
    return this.isWide ? 1320 : undefined;
  }

  // MARK: - Concert HUD & ControlBar Metrics

  get isHudSingleRow(): boolean {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return false;
      case ViewportLayoutClass.CompactLandscape:
        return this.widthVp >= 560;
      case ViewportLayoutClass.SquareExpanded:
        return this.widthVp >= 620;
      case ViewportLayoutClass.TabletRegular:
        return true;
    }
  }

  get isTightSingleRowHud(): boolean {
    return this.isHudSingleRow && this.widthVp < 920;
  }

  get showBackButtonLabel(): boolean {
    return this.layoutClass === ViewportLayoutClass.TabletRegular && this.widthVp >= 1150;
  }

  get showInfoButtonLabel(): boolean {
    return this.layoutClass === ViewportLayoutClass.TabletRegular && this.widthVp >= 1220;
  }

  get hudHorizontalPadding(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 12;
      case ViewportLayoutClass.CompactLandscape:
        return this.widthVp < 700 ? 10 : 12;
      case ViewportLayoutClass.SquareExpanded:
        return this.widthVp < 720 ? 12 : 16;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 1020 ? 18 : 16;
    }
  }

  private hudCornerTarget(): number {
    if (this.layoutClass === ViewportLayoutClass.CompactLandscape) {
      return this.widthVp < 700 ? 14 : 20;
    }
    if (this.isSquareExpanded && this.isLandscape) {
      return 18;
    }
    return this.widthVp < 720 ? 16 : 22;
  }

  get hudLeadingPadding(): number {
    const base = this.hudHorizontalPadding;
    if (this.safeAreaInsets.left >= 24) {
      return Math.min(base, 10);
    }
    if (!this.needsTopBreathingSpace) {
      return base;
    }
    return Math.max(base, this.hudCornerTarget() - this.safeAreaInsets.left);
  }

  get hudTrailingPadding(): number {
    const base = this.hudHorizontalPadding;
    if (this.safeAreaInsets.right >= 24) {
      return Math.min(base, 10);
    }
    if (!this.needsTopBreathingSpace) {
      return base;
    }
    return Math.max(base, this.hudCornerTarget() - this.safeAreaInsets.right);
  }

  get hudVerticalPadding(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 4.5;
      case ViewportLayoutClass.CompactLandscape:
        return 4;
      case ViewportLayoutClass.SquareExpanded:
        return this.isLandscape ? 5 : 5.5;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 980 ? 7 : 5.5;
    }
  }

  get hudTopPadding(): number {
    return this.hudVerticalPadding + this.topHudExtraPadding;
  }

  get controlBarHorizontalPadding(): number {
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 10;
      case ViewportLayoutClass.CompactLandscape:
        return 8;
      case ViewportLayoutClass.SquareExpanded:
        return 14;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 1020 ? 18 : 14;
    }
  }

  get controlBarLeadingPadding(): number {
    if (this.isSquareExpanded && this.isLandscape) {
      return this.safeAreaInsets.left >= 24 ? 8 : 16;
    }
    const base = this.controlBarHorizontalPadding;
    if (this.safeAreaInsets.left >= 24) {
      return Math.min(base, 8);
    }
    const edgeTarget = 16;
    if (this.safeAreaInsets.bottom <= 1 && this.safeAreaInsets.left < edgeTarget) {
      return Math.max(base, edgeTarget - this.safeAreaInsets.left);
    }
    return base;
  }

  get controlBarTrailingPadding(): number {
    if (this.isSquareExpanded && this.isLandscape) {
      return this.safeAreaInsets.right >= 24 ? 8 : 16;
    }
    const base = this.controlBarHorizontalPadding;
    if (this.safeAreaInsets.right >= 24) {
      return Math.min(base, 8);
    }
    const edgeTarget = 16;
    if (this.safeAreaInsets.bottom <= 1 && this.safeAreaInsets.right < edgeTarget) {
      return Math.max(base, edgeTarget - this.safeAreaInsets.right);
    }
    return base;
  }

  get controlBarTopPadding(): number {
    if (this.isSquareExpanded && this.isLandscape) {
      return 6;
    }
    switch (this.layoutClass) {
      case ViewportLayoutClass.CompactPortrait:
      case ViewportLayoutClass.WidePhonePortrait:
        return 6;
      case ViewportLayoutClass.CompactLandscape:
        return 3;
      case ViewportLayoutClass.SquareExpanded:
        return 7;
      case ViewportLayoutClass.TabletRegular:
        return this.widthVp >= 980 ? 8 : 7;
    }
  }

  // [1] Keep the gradient behind the gesture indicator and all controls above it.
  get controlBarBottomPadding(): number {
    return this.safeAreaInsets.bottom + (this.isCompactHeight ? 6 : 8);
  }

  get consoleWidth(): number {
    return Math.max(1, this.widthVp - this.controlBarLeadingPadding - this.controlBarTrailingPadding);
  }

  // [2] Fit the transport, playlist, tempo, volume and their gaps before widening sliders.
  get compactConsole(): boolean {
    return this.isCompactHeight || this.consoleWidth < 780 ||
      (this.isWideSingleRowConsole && this.consoleWidth < 1360);
  }

  get showPlaylistCount(): boolean {
    return this.consoleWidth >= 526;
  }

  get tempoSliderWidth(): number {
    if (this.consoleWidth < 464) return 0;
    if (this.isWideSingleRowConsole) return this.compactConsole ? 44 : 78;
    if (!this.compactConsole) return 120;
    return this.consoleWidth >= 610 ? 92 : 68;
  }

  get volumeSliderWidth(): number {
    if (this.isWideSingleRowConsole) return 76;
    if (!this.compactConsole) return 148;
    return this.consoleWidth >= 610 ? 112 : 52;
  }

  get hudWidth(): number {
    return Math.max(1, this.widthVp - this.hudLeadingPadding - this.hudTrailingPadding);
  }

  // [2] Leave space for the title, orientation, settings and live badges.
  get showModeLabels(): boolean {
    return this.hudWidth >= (this.isHudSingleRow ? 730 : 420);
  }

  get hudTitleLimit(): number {
    return this.isHudSingleRow ? Math.min(220, this.hudWidth * 0.22) : this.hudWidth;
  }

  get waveformHeight(): number {
    if (this.isSquareExpanded && this.isLandscape) {
      return 22;
    }
    if (this.layoutClass === ViewportLayoutClass.CompactLandscape) {
      return 20;
    }
    return 24;
  }

  get stageOverlayUsesSeparateRows(): boolean {
    return this.hudWidth < 840;
  }
}
