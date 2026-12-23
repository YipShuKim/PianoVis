import SwiftUI

struct ControlBarView: View {
    @Environment(\.pianoTheme) private var theme

    let song: SongDefinition
    let engine: PlaybackEngine
    let hudState: PlaybackHudState
    let snapshot: PlaybackSnapshot
    let settings: VisualizerSettings
    let metrics: AdaptiveLayoutMetrics
    let isEnglish: Bool
    let manualPedal: Bool
    let onManualPedalChange: (Bool) -> Void
    let onTogglePlay: () -> Void
    let onRestart: () -> Void
    let onSeekBeat: (Double) -> Void
    let onResetCamera: () -> Void
    let onUpdateSettings: ((inout VisualizerSettings) -> Void) -> Void
    let playlistState: PlaylistState
    let onPrevTrack: (() -> Void)?
    let onNextTrack: (() -> Void)?
    let onCyclePlayOrderMode: (() -> Void)?
    let onOpenPlaylist: (() -> Void)?

    @State private var isScrubbing = false
    @State private var scrubBeat: Double = 0
    @State private var scrubRatio: CGFloat = 0
    @State private var lastNonZeroVolume: Double = 0.85

    private let waveformProfile: WaveformProfile

    init(
        song: SongDefinition,
        engine: PlaybackEngine,
        hudState: PlaybackHudState,
        snapshot: PlaybackSnapshot,
        settings: VisualizerSettings,
        metrics: AdaptiveLayoutMetrics,
        isEnglish: Bool,
        manualPedal: Bool,
        onManualPedalChange: @escaping (Bool) -> Void,
        onTogglePlay: @escaping () -> Void,
        onRestart: @escaping () -> Void,
        onSeekBeat: @escaping (Double) -> Void,
        onResetCamera: @escaping () -> Void,
        onUpdateSettings: @escaping ((inout VisualizerSettings) -> Void) -> Void,
        playlistState: PlaylistState = .empty,
        onPrevTrack: (() -> Void)? = nil,
        onNextTrack: (() -> Void)? = nil,
        onCyclePlayOrderMode: (() -> Void)? = nil,
        onOpenPlaylist: (() -> Void)? = nil
    ) {
        self.song = song
        self.engine = engine
        self.hudState = hudState
        self.snapshot = snapshot
        self.settings = settings
        self.metrics = metrics
        self.isEnglish = isEnglish
        self.manualPedal = manualPedal
        self.onManualPedalChange = onManualPedalChange
        self.onTogglePlay = onTogglePlay
        self.onRestart = onRestart
        self.onSeekBeat = onSeekBeat
        self.onResetCamera = onResetCamera
        self.onUpdateSettings = onUpdateSettings
        self.playlistState = playlistState
        self.onPrevTrack = onPrevTrack
        self.onNextTrack = onNextTrack
        self.onCyclePlayOrderMode = onCyclePlayOrderMode
        self.onOpenPlaylist = onOpenPlaylist
        self.waveformProfile = WaveformProfile.cached(for: song)
    }

    private var safeTotalBeats: Double {
        max(1.0, song.totalBeats)
    }

    private var isDefaultTempo: Bool {
        abs(settings.tempoScale - 1.0) < 0.005
    }

    private var tempoBinding: Binding<Double> {
        Binding(
            get: { settings.tempoScale },
            set: { next in
                let snapped = (next * 20).rounded() / 20
                onUpdateSettings { $0.tempoScale = min(1.5, max(0.25, snapped)) }
            }
        )
    }

    private var volumeBinding: Binding<Double> {
        Binding(
            get: { settings.volume },
            set: { next in
                let clamped = min(1.0, max(0.0, next))
                if clamped > 0.02 {
                    lastNonZeroVolume = clamped
                }
                onUpdateSettings { $0.volume = clamped }
            }
        )
    }

    private enum ControlDensity {
        case regular
        case portraitMedium
        case compact
    }

    var body: some View {
        let rowSpacing: CGFloat = metrics.isCompactHeight
            ? (metrics.size.width < 760 ? 3 : 4)
            : (metrics.isDuoInnerLandscape ? 5 : 6)

        VStack(spacing: rowSpacing) {
            Group {
                if metrics.isWideSingleRowConsole {
                    tabletWideControlsRow
                } else if metrics.isExpandedTwoRowConsole {
                    expandedTwoRowControls
                } else if metrics.layoutClass == .compactLandscape {
                    compactLandscapeControlsRow
                } else {
                    compactPortraitControlsRows
                }
            }
            .zIndex(1)

            waveformTimelineRow
                .zIndex(20)
        }
        .padding(.leading, metrics.controlBarLeadingPadding)
        .padding(.trailing, metrics.controlBarTrailingPadding)
        .padding(.top, metrics.controlBarTopPadding)
        .padding(.bottom, metrics.controlBarBottomPadding)
        .background(controlBarBackground)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(Color(hex: 0xD4AF5A, opacity: theme.isDark ? 0.28 : 0.34))
                .frame(height: 1)
        }
    }

    private var controlBarBackground: some View {
        LinearGradient(
            colors: theme.isDark
                ? [Color(red: 16 / 255, green: 20 / 255, blue: 30 / 255, opacity: 0.96),
                   Color(red: 9 / 255, green: 12 / 255, blue: 18 / 255, opacity: 0.99)]
                : [Color(hex: 0xFAF6EE, opacity: 0.97), Color(hex: 0xEFE8DA, opacity: 0.99)],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea(edges: .bottom)
    }

    // MARK: - 120-Bar Hand-Colored Waveform Timeline Scrubber

    private var waveformTimelineRow: some View {
        TimelineView(.animation(minimumInterval: isScrubbing ? (1.0 / 30.0) : (1.0 / 4.0), paused: !snapshot.isPlaying && !isScrubbing)) { _ in
            let liveBeat = isScrubbing ? scrubBeat : engine.liveState.currentBeat
            let ratio = CGFloat(min(1.0, max(0.0, liveBeat / safeTotalBeats)))
            let liveTimeSec = (snapshot.totalTimeSec > 0)
                ? Double(ratio) * snapshot.totalTimeSec
                : snapshot.currentTimeSec

            HStack(spacing: 8) {
                timePill(formatDuration(liveTimeSec), highlighted: true)

                GeometryReader { geo in
                    let trackWidth = max(1, geo.size.width)
                    let trackHeight = geo.size.height
                    let playheadX = trackWidth * ratio
                    let pair = WaveformImageCache.images(
                        songId: song.id,
                        profile: waveformProfile,
                        size: CGSize(width: trackWidth, height: trackHeight),
                        isDark: theme.isDark,
                        showPedal: settings.showPedal
                    )

                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(
                                LinearGradient(
                                    colors: theme.isDark
                                        ? [Color(hex: 0x06080E, opacity: 0.90), Color(hex: 0x0D111B, opacity: 0.94)]
                                        : [Color(hex: 0xE6DFD0, opacity: 0.90), Color(hex: 0xEFE9DC, opacity: 0.96)],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )

                        if let pair {
                            Image(uiImage: pair.unplayed)
                                .resizable()
                                .interpolation(.none)
                                .frame(width: trackWidth, height: trackHeight)
                                .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))

                            if playheadX > 0.5 {
                                Image(uiImage: pair.played)
                                    .resizable()
                                    .interpolation(.none)
                                    .frame(width: trackWidth, height: trackHeight)
                                    .frame(width: playheadX, height: trackHeight, alignment: .leading)
                                    .clipped()
                                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                            }
                        }

                        Rectangle()
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: 0xFEF08A), Color(hex: 0xF59E0B), Color(hex: 0xD97706)],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                            .frame(width: 2, height: trackHeight)
                            .offset(x: max(0, min(trackWidth - 2, playheadX - 1)))

                        Circle()
                            .fill(Color(hex: 0xFFFBEB))
                            .frame(width: isScrubbing ? 13 : 11, height: isScrubbing ? 13 : 11)
                            .overlay(
                                Circle()
                                    .strokeBorder(Color(hex: 0xD97706), lineWidth: 2)
                            )
                            .position(
                                x: max(6, min(trackWidth - 6, playheadX)),
                                y: trackHeight * 0.5
                            )
                    }
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .strokeBorder(
                                isScrubbing
                                    ? Color(hex: 0xD4AF5A, opacity: 0.52)
                                    : (theme.isDark ? Color.white.opacity(0.09) : Color.black.opacity(0.10)),
                                lineWidth: 1
                            )
                    )
                    .overlay(alignment: .topLeading) {
                        if isScrubbing {
                            scrubPreviewBubble(
                                beat: scrubBeat,
                                ratio: scrubRatio,
                                trackWidth: trackWidth
                            )
                        }
                    }
                    .contentShape(Rectangle().inset(by: -6))
                    .gesture(
                        DragGesture(minimumDistance: 0)
                            .onChanged { value in
                                let clampedRatio = min(1.0, max(0.0, value.location.x / trackWidth))
                                let targetBeat = Double(clampedRatio) * safeTotalBeats
                                if !isScrubbing {
                                    isScrubbing = true
                                    HapticsManager.selection()
                                }
                                scrubRatio = clampedRatio
                                scrubBeat = targetBeat
                                onSeekBeat(targetBeat)
                            }
                            .onEnded { value in
                                let clampedRatio = min(1.0, max(0.0, value.location.x / trackWidth))
                                let targetBeat = Double(clampedRatio) * safeTotalBeats
                                onSeekBeat(targetBeat)
                                isScrubbing = false
                            }
                    )
                }
                .frame(height: metrics.waveformHeight)

                timePill(formatDuration(snapshot.totalTimeSec), highlighted: false)
            }
        }
    }

    private func scrubPreviewBubble(beat: Double, ratio: CGFloat, trackWidth: CGFloat) -> some View {
        let info = MusicTheory.beatToMeasureInfo(
            beat: beat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let barLabel: String
        if info.isPickup {
            barLabel = isEnglish ? "Pickup" : "弱起"
        } else {
            barLabel = isEnglish ? "Bar \(info.measure)" : "第 \(info.measure) 小节"
        }
        let previewTime = Double(ratio) * max(0, snapshot.totalTimeSec)
        let labelText = "\(barLabel) · \(formatDuration(previewTime))"
        let clampedX = min(max(trackWidth * 0.14, trackWidth * ratio), trackWidth * 0.86)

        return Text(labelText)
            .font(PianoFont.mono(10.5, weight: .semibold))
            .foregroundColor(Color(hex: 0xFDE68A))
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 9)
            .padding(.vertical, 4)
            .background(
                Capsule()
                    .fill(Color(hex: 0x0C1018, opacity: 0.96))
            )
            .overlay(
                Capsule()
                    .strokeBorder(Color(hex: 0xD4AF5A, opacity: 0.52), lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(0.45), radius: 8, y: 3)
            .position(x: clampedX, y: -18)
            .allowsHitTesting(false)
    }

    private func timePill(_ text: String, highlighted: Bool) -> some View {
        let sleek = metrics.isCompactHeight || metrics.isDuoInnerLandscape
        return Text(text)
            .font(PianoFont.mono(sleek ? 10 : 10.5, weight: .semibold))
            .foregroundColor(highlighted ? theme.goldBright : theme.textMuted)
            .frame(minWidth: sleek ? 40 : 42)
            .padding(.horizontal, sleek ? 6 : 7)
            .frame(height: sleek ? 20 : 22)
            .background(
                Capsule()
                    .fill(highlighted ? theme.goldSoft : theme.surfaceHover.opacity(0.65))
            )
            .overlay(
                Capsule()
                    .strokeBorder(highlighted ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
            )
    }

    // MARK: - Responsive Console Layouts

    private var tabletWideControlsRow: some View {
        let isMediumWide = metrics.size.width < 1020
        let isTightWide = metrics.size.width < 900
        let isUltraTightWide = metrics.size.width < 820
        let density: ControlDensity = isTightWide ? .compact : (isMediumWide ? .portraitMedium : .regular)
        let outerSpacing: CGFloat = isUltraTightWide ? 4 : (isTightWide ? 5 : (isMediumWide ? 6 : 10))
        let middleSpacing: CGFloat = isUltraTightWide ? 3 : (isTightWide ? 3.5 : (isMediumWide ? 5 : 8))
        let speedSliderWidth: CGFloat = isUltraTightWide ? 26 : (isTightWide ? 32 : (isMediumWide ? 42 : 66))
        let volumeSliderWidth: CGFloat = isUltraTightWide ? 32 : (isTightWide ? 38 : (isMediumWide ? 46 : 62))
        let showSeparators = !isMediumWide

        return HStack(spacing: outerSpacing) {
            transportAndSpeedGroup(
                compact: isMediumWide,
                showSlider: true,
                showBpmPill: !isMediumWide,
                sliderWidth: speedSliderWidth,
                playSize: isTightWide ? 30 : nil,
                restartSize: isTightWide ? 25 : nil,
                showSeparator: !isTightWide
            )

            if !isMediumWide {
                Spacer(minLength: 4)
            }

            ViewThatFits(in: .horizontal) {
                wideMiddleControlsCluster(
                    density: density,
                    spacing: middleSpacing,
                    showSeparators: showSeparators
                )
                trailingFadeScroll(fadeWidth: isMediumWide ? 10 : 12) {
                    wideMiddleControlsCluster(
                        density: density,
                        spacing: middleSpacing,
                        showSeparators: showSeparators
                    )
                    .padding(.trailing, isMediumWide ? 10 : 12)
                }
            }
            .frame(maxWidth: .infinity)

            if !isMediumWide {
                Spacer(minLength: 4)
            }

            HStack(spacing: isTightWide ? 4 : (isMediumWide ? 6 : 8)) {
                if settings.showPedal {
                    if showSeparators {
                        verticalSeparator
                    }
                    PedalLyreObserverView(
                        hudState: hudState,
                        manualPedal: manualPedal,
                        isEnglish: isEnglish,
                        compact: isMediumWide,
                        onManualPedalChange: onManualPedalChange
                    )
                }
                if !isTightWide {
                    verticalSeparator
                }
                volumeControl(sliderWidth: volumeSliderWidth, compact: isMediumWide)
            }
        }
    }

    private func wideMiddleControlsCluster(
        density: ControlDensity,
        spacing: CGFloat,
        showSeparators: Bool
    ) -> some View {
        HStack(spacing: spacing) {
            if hasPlaylistControls {
                playlistModeAndToggleGroup(density: density)
                if showSeparators {
                    verticalSeparator
                }
            }
            handModeSegmented(density: density)
            if showSeparators {
                verticalSeparator
            }
            noteBadgeSegmented(density: density)
            if showSeparators {
                verticalSeparator
            }
            metronomeButton(density: density)
            vocalSolfegeButton(density: density)
            cameraPresetSegmented(density: density)
        }
        .padding(.vertical, 1)
    }

    private var expandedTwoRowControls: some View {
        let compactRow1 = metrics.size.width < 720
        let row2Density: ControlDensity = metrics.size.width < 760 ? .portraitMedium : .regular

        return VStack(spacing: 6) {
            HStack(spacing: compactRow1 ? 6 : 8) {
                transportAndSpeedGroup(
                    compact: compactRow1,
                    showSlider: metrics.size.width >= 600,
                    showBpmPill: metrics.size.width >= 760
                )
                Spacer(minLength: 6)
                if settings.showPedal {
                    PedalLyreObserverView(
                        hudState: hudState,
                        manualPedal: manualPedal,
                        isEnglish: isEnglish,
                        compact: compactRow1,
                        onManualPedalChange: onManualPedalChange
                    )
                }
                volumeControl(
                    sliderWidth: metrics.size.width >= 740 ? 58 : 42,
                    compact: compactRow1
                )
            }

            trailingFadeScroll(fadeWidth: 10) {
                HStack(spacing: row2Density == .portraitMedium ? 5.5 : 7) {
                    if hasPlaylistControls {
                        playlistModeAndToggleGroup(density: row2Density)
                        verticalSeparator
                    }
                    handModeSegmented(density: row2Density)
                    verticalSeparator
                    noteBadgeSegmented(density: row2Density)
                    verticalSeparator
                    metronomeButton(density: row2Density)
                    vocalSolfegeButton(density: row2Density)
                    cameraPresetSegmented(density: row2Density)
                }
                .padding(.vertical, 1)
            }
        }
    }

    private var compactLandscapeControlsRow: some View {
        let showSpeedSlider = metrics.size.width >= 740
        let isTightLandscape = !showSpeedSlider

        return HStack(spacing: isTightLandscape ? 3.5 : 4) {
            transportButtons(
                playSize: isTightLandscape ? 28 : 29,
                restartSize: isTightLandscape ? 23 : 24,
                spacing: isTightLandscape ? 2.5 : 3.5
            )

            trailingFadeScroll(fadeWidth: isTightLandscape ? 8 : 6) {
                HStack(spacing: isTightLandscape ? 3 : 3.5) {
                    if hasPlaylistControls {
                        playlistModeAndToggleGroup(density: .compact)
                    }
                    speedControlPill(
                        compact: true,
                        showSlider: showSpeedSlider,
                        showBpmPill: false,
                        sliderWidth: 26
                    )
                    handModeSegmented(density: .compact)
                    noteBadgeSegmented(density: .compact)
                    metronomeButton(density: .compact)
                    vocalSolfegeButton(density: .compact)
                    cameraPresetSegmented(density: .compact)
                    volumeControl(sliderWidth: 28, compact: true)
                }
                .padding(.vertical, 1)
                .padding(.trailing, isTightLandscape ? 8 : 4)
            }
            .frame(maxWidth: .infinity)

            // Keep docked frameless brass 3-pedal lyre pinned visibly on landscape!
            if settings.showPedal {
                PedalLyreObserverView(
                    hudState: hudState,
                    manualPedal: manualPedal,
                    isEnglish: isEnglish,
                    compact: true,
                    onManualPedalChange: onManualPedalChange
                )
            }
        }
    }

    private var compactPortraitControlsRows: some View {
        let density: ControlDensity = metrics.size.width < 415 ? .compact : .portraitMedium
        let itemSpacing: CGFloat = density == .compact ? 4 : 5

        return VStack(spacing: 6) {
            HStack(spacing: 5) {
                transportButtons(playSize: 33, restartSize: 27, spacing: 3.5)
                speedControlPill(
                    compact: true,
                    showSlider: metrics.size.width >= 400,
                    showBpmPill: false,
                    sliderWidth: metrics.size.width >= 430 ? 44 : 32
                )
                Spacer(minLength: 2)
                if settings.showPedal {
                    PedalLyreObserverView(
                        hudState: hudState,
                        manualPedal: manualPedal,
                        isEnglish: isEnglish,
                        compact: true,
                        onManualPedalChange: onManualPedalChange
                    )
                }
            }

            trailingFadeScroll(fadeWidth: density == .compact ? 10 : 12) {
                HStack(spacing: itemSpacing) {
                    if hasPlaylistControls {
                        playlistModeAndToggleGroup(density: density)
                        verticalSeparator
                    }
                    handModeSegmented(density: density)
                    noteBadgeSegmented(density: density)
                    metronomeButton(density: density)
                    vocalSolfegeButton(density: density)
                    verticalSeparator
                    cameraPresetSegmented(density: density)
                    volumeControl(sliderWidth: 48, compact: density == .compact)
                }
                .padding(.vertical, 1)
                .padding(.trailing, 12)
            }
        }
    }

    private func trailingFadeScroll<Content: View>(
        fadeWidth: CGFloat = 12,
        @ViewBuilder content: () -> Content
    ) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            content()
        }
        .mask(
            HStack(spacing: 0) {
                Color.black
                LinearGradient(
                    colors: [Color.black, Color.black.opacity(0.0)],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(width: fadeWidth)
            }
        )
    }

    // MARK: - Console Sub-Controls

    private func transportAndSpeedGroup(
        compact: Bool,
        showSlider: Bool,
        showBpmPill: Bool,
        sliderWidth: CGFloat? = nil,
        playSize: CGFloat? = nil,
        restartSize: CGFloat? = nil,
        showSeparator: Bool = true
    ) -> some View {
        HStack(spacing: showSeparator ? (compact ? 5 : 7) : 4) {
            transportButtons(
                playSize: playSize ?? (compact ? 31 : 38),
                restartSize: restartSize ?? (compact ? 26 : 32),
                spacing: showSeparator ? (compact ? 4 : 5) : 3.5
            )
            if showSeparator {
                verticalSeparator
            }
            speedControlPill(
                compact: compact,
                showSlider: showSlider,
                showBpmPill: showBpmPill,
                sliderWidth: sliderWidth ?? (compact ? 48 : 66)
            )
        }
    }

    private var hasPlaylistControls: Bool {
        onPrevTrack != nil || onNextTrack != nil || onCyclePlayOrderMode != nil || onOpenPlaylist != nil
    }

    private func playlistModeAndToggleGroup(density: ControlDensity) -> some View {
        let height: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)
        let iconSize: CGFloat = density == .compact ? 10.5 : (density == .portraitMedium ? 11.5 : 12)
        let fontSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11)
        let mode = playlistState.mode
        let isSpecial = mode != .listLoop

        return HStack(spacing: density == .compact ? 3 : 4) {
            if let onCyclePlayOrderMode {
                Button {
                    HapticsManager.selection()
                    onCyclePlayOrderMode()
                } label: {
                    Image(systemName: mode.systemImage)
                        .font(.system(size: iconSize, weight: isSpecial ? .bold : .semibold))
                        .foregroundColor(isSpecial ? theme.goldBright : theme.textSecondary)
                        .frame(width: height, height: height)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(isSpecial ? theme.goldSoft : theme.surfaceHover)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .strokeBorder(isSpecial ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
                        )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(mode.label(isEnglish: isEnglish))
            }

            if let onOpenPlaylist {
                Button {
                    HapticsManager.selection()
                    onOpenPlaylist()
                } label: {
                    HStack(spacing: 3.5) {
                        Image(systemName: "list.bullet")
                            .font(.system(size: iconSize - 0.5, weight: .semibold))
                        if playlistState.totalCount > 0 {
                            Text("\(playlistState.displayPosition)/\(playlistState.totalCount)")
                                .font(PianoFont.mono(fontSize, weight: .semibold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                    .foregroundColor(theme.textPrimary)
                    .padding(.horizontal, density == .compact ? 6.5 : 8)
                    .frame(height: height)
                    .background(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(theme.surfaceHover)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(isEnglish ? "Playlist" : "播放列表")
            }
        }
    }

    private func transportButtons(playSize: CGFloat, restartSize: CGFloat, spacing: CGFloat = 5) -> some View {
        let canStep = playlistState.canStep

        return HStack(spacing: spacing) {
            if let onPrevTrack {
                Button {
                    HapticsManager.light()
                    onPrevTrack()
                } label: {
                    Image(systemName: "backward.end.fill")
                        .font(.system(size: restartSize * 0.40, weight: .semibold))
                        .foregroundColor(canStep ? theme.textPrimary : theme.textMuted.opacity(0.45))
                        .frame(width: restartSize, height: restartSize)
                        .background(Circle().fill(theme.surfaceHover))
                        .overlay(Circle().strokeBorder(theme.borderHairline, lineWidth: 0.8))
                }
                .buttonStyle(.plain)
                .disabled(!canStep)
                .accessibilityLabel(isEnglish ? "Previous track" : "上一首")
            }

            Button {
                HapticsManager.light()
                onTogglePlay()
            } label: {
                Image(systemName: snapshot.isPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: playSize * 0.42, weight: .bold))
                    .foregroundColor(Color(hex: 0x0B0D14))
                    .offset(x: snapshot.isPlaying ? 0 : 1.5)
                    .frame(width: playSize, height: playSize)
                    .background(
                        Circle()
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: 0xFBE08C), theme.goldBright, theme.gold],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            )
                    )
                    .overlay(
                        Circle()
                            .strokeBorder(Color(hex: 0xFFF0BE, opacity: 0.42), lineWidth: 1)
                    )
                    .shadow(color: theme.gold.opacity(0.36), radius: 8, y: 2)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(snapshot.isPlaying ? (isEnglish ? "Pause" : "暂停") : (isEnglish ? "Play" : "播放"))

            if let onNextTrack {
                Button {
                    HapticsManager.light()
                    onNextTrack()
                } label: {
                    Image(systemName: "forward.end.fill")
                        .font(.system(size: restartSize * 0.40, weight: .semibold))
                        .foregroundColor(canStep ? theme.textPrimary : theme.textMuted.opacity(0.45))
                        .frame(width: restartSize, height: restartSize)
                        .background(Circle().fill(theme.surfaceHover))
                        .overlay(Circle().strokeBorder(theme.borderHairline, lineWidth: 0.8))
                }
                .buttonStyle(.plain)
                .disabled(!canStep)
                .accessibilityLabel(isEnglish ? "Next track" : "下一首")
            }

            Button {
                HapticsManager.light()
                onRestart()
            } label: {
                Image(systemName: "arrow.counterclockwise")
                    .font(.system(size: restartSize * 0.44, weight: .semibold))
                    .foregroundColor(theme.textSecondary)
                    .frame(width: restartSize, height: restartSize)
                    .background(Circle().fill(theme.surfaceHover))
                    .overlay(Circle().strokeBorder(theme.borderHairline, lineWidth: 0.8))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(isEnglish ? "Restart" : "重新开始")
        }
    }

    private func speedControlPill(
        compact: Bool,
        showSlider: Bool,
        showBpmPill: Bool,
        sliderWidth: CGFloat
    ) -> some View {
        HStack(spacing: compact ? 2.5 : 5) {
            Button {
                HapticsManager.selection()
                stepTempo(delta: -0.1)
            } label: {
                Image(systemName: "minus")
                    .font(.system(size: compact ? 9 : 9.5, weight: .bold))
                    .foregroundColor(theme.textSecondary)
                    .frame(width: compact ? 18 : 22, height: compact ? 18 : 22)
                    .background(Circle().fill(theme.surfaceHover))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(isEnglish ? "Decrease Speed" : "减速")

            if showSlider {
                SlimGoldSlider(
                    value: tempoBinding,
                    range: 0.25...1.5,
                    step: 0.05,
                    isDark: theme.isDark
                )
                .frame(width: sliderWidth, height: compact ? 22 : 24)
            } else {
                Text(String(format: "%.2fx", settings.tempoScale))
                    .font(PianoFont.mono(compact ? 9.5 : 11, weight: .semibold))
                    .foregroundColor(isDefaultTempo ? theme.textPrimary : theme.goldBright)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }

            Button {
                HapticsManager.selection()
                stepTempo(delta: 0.1)
            } label: {
                Image(systemName: "plus")
                    .font(.system(size: compact ? 9 : 9.5, weight: .bold))
                    .foregroundColor(theme.textSecondary)
                    .frame(width: compact ? 18 : 22, height: compact ? 18 : 22)
                    .background(Circle().fill(theme.surfaceHover))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(isEnglish ? "Increase Speed" : "加速")

            if showSlider {
                Text(String(format: "%.2fx", settings.tempoScale))
                    .font(PianoFont.mono(compact ? 9.5 : 11, weight: .semibold))
                    .foregroundColor(isDefaultTempo ? theme.textPrimary : theme.goldBright)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }

            Button {
                HapticsManager.selection()
                onUpdateSettings { $0.tempoScale = 1.0 }
            } label: {
                Text(isEnglish ? "1x" : "原速")
                    .font(.system(size: compact ? 9.5 : 10.5, weight: .semibold))
                    .foregroundColor(isDefaultTempo ? theme.textMuted : theme.goldBright)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.horizontal, compact ? 4 : 6)
                    .padding(.vertical, 2.5)
                    .background(
                        Capsule()
                            .fill(isDefaultTempo ? theme.surfaceHover.opacity(0.6) : theme.goldSoft)
                    )
                    .overlay(
                        Capsule()
                            .strokeBorder(isDefaultTempo ? theme.borderSubtle : theme.borderGold, lineWidth: 0.7)
                    )
            }
            .buttonStyle(.plain)
            .disabled(isDefaultTempo)

            if showBpmPill {
                Text("\(Int(snapshot.effectiveBpm.rounded())) BPM")
                    .font(PianoFont.mono(compact ? 9.5 : 10.5, weight: .semibold))
                    .foregroundColor(theme.gold)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(theme.goldSoft.opacity(0.75)))
            }
        }
        .padding(.horizontal, compact ? 4 : 8)
        .frame(height: compact ? 29 : 34)
        .background(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(theme.surfaceHover.opacity(0.55))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.8)
        )
    }

    private func handModeSegmented(density: ControlDensity) -> some View {
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? 4 : (density == .portraitMedium ? 5 : 8.5)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        return HStack(spacing: density == .compact ? 1 : 1.5) {
            ForEach(HandPracticeMode.allCases, id: \.self) { mode in
                let selected = settings.handMode == mode
                Button {
                    HapticsManager.selection()
                    onUpdateSettings { $0.handMode = mode }
                } label: {
                    Text(handModeLabel(mode))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? handModeActiveColor(mode) : theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? handModeBgColor(mode) : Color.clear)
                        )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(2.5)
        .background(segmentedShell)
    }

    private func noteBadgeSegmented(density: ControlDensity) -> some View {
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? 4 : (density == .portraitMedium ? 5 : 8)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        return HStack(spacing: density == .compact ? 1 : 1.5) {
            ForEach(NoteBadgeMode.allCases, id: \.self) { mode in
                let selected = settings.noteBadgeMode == mode
                Button {
                    HapticsManager.selection()
                    onUpdateSettings {
                        $0.noteBadgeMode = mode
                        $0.showFingering = (mode != .none)
                    }
                } label: {
                    Text(noteBadgeLabel(mode))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? theme.goldBright : theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? theme.goldSoft : Color.clear)
                        )
                }
                .buttonStyle(.plain)
            }
        }
        .padding(2.5)
        .background(segmentedShell)
    }

    private func metronomeButton(density: ControlDensity) -> some View {
        let active = settings.metronomeEnabled
        let iconSize: CGFloat = density == .compact ? 11.5 : (density == .portraitMedium ? 12.5 : 14)
        let buttonWidth: CGFloat = density == .compact ? 26 : (density == .portraitMedium ? 29 : 34)
        let buttonHeight: CGFloat = density == .compact ? 29 : (density == .portraitMedium ? 31 : 34)

        return Button {
            HapticsManager.selection()
            onUpdateSettings { $0.metronomeEnabled.toggle() }
        } label: {
            Image(systemName: "metronome")
                .font(.system(size: iconSize, weight: .semibold))
                .foregroundColor(active ? theme.goldBright : theme.textSecondary)
                .frame(width: buttonWidth, height: buttonHeight)
                .background(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .fill(active ? theme.goldSoft : theme.surfaceHover.opacity(0.7))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isEnglish ? "Metronome" : "节拍器")
    }

    private func vocalSolfegeButton(density: ControlDensity) -> some View {
        let active = settings.vocalSolfegeMode != .off
        let iconSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 11 : 12)
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? 4.5 : (density == .portraitMedium ? 6 : 9)
        let buttonHeight: CGFloat = density == .compact ? 29 : (density == .portraitMedium ? 31 : 34)

        return Button {
            HapticsManager.selection()
            onUpdateSettings {
                if $0.vocalSolfegeMode == .off {
                    $0.vocalSolfegeMode = ($0.solfegeSystem == .movable) ? .movable : .fixed
                } else {
                    $0.vocalSolfegeMode = .off
                }
            }
        } label: {
            HStack(spacing: density == .compact ? 2.5 : 3.5) {
                Image(systemName: active ? "mic.fill" : "mic")
                    .font(.system(size: iconSize, weight: .semibold))
                Text(isEnglish ? "Vocal" : "唱名")
                    .font(.system(size: fontSize, weight: .semibold))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(active ? theme.goldBright : theme.textSecondary)
            .padding(.horizontal, hPad)
            .frame(height: buttonHeight)
            .background(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .fill(active ? theme.goldSoft : theme.surfaceHover.opacity(0.7))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(isEnglish ? "Vocal Solfege" : "人声唱名")
    }

    private func cameraPresetSegmented(density: ControlDensity) -> some View {
        let iconSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11.5)
        let iconWidth: CGFloat = density == .compact ? 18 : (density == .portraitMedium ? 20 : 24)
        let fontSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? 3.5 : (density == .portraitMedium ? 5 : 8)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        return HStack(spacing: 1) {
            Button {
                HapticsManager.selection()
                onResetCamera()
            } label: {
                Image(systemName: "video")
                    .font(.system(size: iconSize, weight: .semibold))
                    .foregroundColor(theme.textMuted)
                    .frame(width: iconWidth, height: itemHeight)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(isEnglish ? "Reset Camera View" : "恢复默认视角")

            ForEach(CameraPreset.allCases, id: \.self) { preset in
                let selected = settings.cameraPreset == preset
                Button {
                    HapticsManager.selection()
                    onUpdateSettings { $0.cameraPreset = preset }
                    onResetCamera()
                } label: {
                    Text(cameraPresetLabel(preset))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? theme.goldBright : theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? theme.goldSoft : Color.clear)
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(2.5)
        .background(segmentedShell)
    }

    private func volumeControl(sliderWidth: CGFloat, compact: Bool) -> some View {
        HStack(spacing: compact ? 3 : 4) {
            Button {
                HapticsManager.selection()
                toggleMute()
            } label: {
                Image(systemName: settings.volume > 0.01 ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .font(.system(size: compact ? 11 : 13, weight: .semibold))
                    .foregroundColor(settings.volume > 0.01 ? theme.textSecondary : theme.rose)
                    .frame(width: compact ? 22 : 28, height: compact ? 22 : 28)
                    .background(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(theme.surfaceHover.opacity(0.7))
                    )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(settings.volume > 0.01 ? (isEnglish ? "Mute" : "静音") : (isEnglish ? "Unmute" : "取消静音"))

            SlimGoldSlider(
                value: volumeBinding,
                range: 0.0...1.0,
                step: 0.01,
                isDark: theme.isDark
            )
            .frame(width: sliderWidth, height: compact ? 22 : 24)
        }
        .padding(.horizontal, compact ? 4 : 5)
        .frame(height: compact ? 29 : 34)
        .background(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(theme.surfaceHover.opacity(0.45))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.8)
        )
    }

    private var segmentedShell: some View {
        RoundedRectangle(cornerRadius: 9, style: .continuous)
            .fill(theme.isDark ? Color.black.opacity(0.36) : Color.black.opacity(0.05))
            .overlay(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 0.8)
            )
    }

    private var verticalSeparator: some View {
        Rectangle()
            .fill(theme.borderHairline)
            .frame(width: 1, height: 20)
    }

    // MARK: - Helpers

    private func stepTempo(delta: Double) {
        let next = min(1.5, max(0.25, ((settings.tempoScale + delta) * 20).rounded() / 20))
        onUpdateSettings { $0.tempoScale = next }
    }

    private func toggleMute() {
        if settings.volume > 0.01 {
            lastNonZeroVolume = settings.volume
            onUpdateSettings { $0.volume = 0 }
        } else {
            onUpdateSettings { $0.volume = max(0.2, lastNonZeroVolume) }
        }
    }

    private func handModeLabel(_ mode: HandPracticeMode) -> String {
        switch mode {
        case .both: return isEnglish ? "Both" : "双手"
        case .right: return isEnglish ? "RH" : "右手"
        case .left: return isEnglish ? "LH" : "左手"
        }
    }

    private func handModeActiveColor(_ mode: HandPracticeMode) -> Color {
        switch mode {
        case .both: return theme.goldBright
        case .right: return theme.rightHandBright
        case .left: return theme.leftHandBright
        }
    }

    private func handModeBgColor(_ mode: HandPracticeMode) -> Color {
        switch mode {
        case .both: return theme.goldSoft
        case .right: return theme.rightHandSoft
        case .left: return theme.leftHandSoft
        }
    }

    private func noteBadgeLabel(_ mode: NoteBadgeMode) -> String {
        switch mode {
        case .finger: return isEnglish ? "Finger" : "指法"
        case .solfege: return isEnglish ? "Solfege" : "唱名"
        case .note: return isEnglish ? "Note" : "音名"
        case .jianpu: return isEnglish ? "Jianpu" : "简谱"
        case .none: return isEnglish ? "Off" : "关"
        }
    }

    private func cameraPresetLabel(_ preset: CameraPreset) -> String {
        switch preset {
        case .classic: return isEnglish ? "Classic" : "经典"
        case .performer: return isEnglish ? "Player" : "演奏者"
        case .cinematic: return isEnglish ? "Cinema" : "电影"
        }
    }

    private func formatDuration(_ sec: Double) -> String {
        let clamped = max(0, Int(sec.rounded()))
        return String(format: "%d:%02d", clamped / 60, clamped % 60)
    }
}

// MARK: - Custom Slim Gold Capsule Slider (Avoids oversized iOS 27 Liquid Glass Slider thumb)

private struct SlimGoldSlider: View {
    @Binding var value: Double
    let range: ClosedRange<Double>
    let step: Double
    let isDark: Bool

    @State private var isDragging = false

    private var fraction: CGFloat {
        let span = max(0.0001, range.upperBound - range.lowerBound)
        let raw = (value - range.lowerBound) / span
        return CGFloat(min(1.0, max(0.0, raw)))
    }

    var body: some View {
        GeometryReader { geo in
            let width = max(1, geo.size.width)
            let height = geo.size.height
            let thumbSize: CGFloat = isDragging ? 13 : 11
            let usable = max(1, width - thumbSize)
            let thumbCenterX = thumbSize * 0.5 + usable * fraction

            ZStack(alignment: .leading) {
                Capsule()
                    .fill(isDark ? Color.white.opacity(0.16) : Color.black.opacity(0.14))
                    .frame(height: 3.5)

                Capsule()
                    .fill(
                        LinearGradient(
                            colors: [Color(hex: 0xF5C85B), Color(hex: 0xD4AF5A)],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .frame(width: max(3.5, thumbCenterX), height: 3.5)

                Circle()
                    .fill(Color(hex: 0xFFFBEB))
                    .frame(width: thumbSize, height: thumbSize)
                    .overlay(
                        Circle()
                            .strokeBorder(Color(hex: 0xD97706), lineWidth: 1.5)
                    )
                    .shadow(
                        color: Color(hex: 0xF59E0B, opacity: isDragging ? 0.85 : 0.45),
                        radius: isDragging ? 5 : 2.5
                    )
                    .position(x: thumbCenterX, y: height * 0.5)
            }
            .contentShape(Rectangle().inset(by: -6))
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { gesture in
                        if !isDragging {
                            isDragging = true
                        }
                        let norm = Double(min(1.0, max(0.0, (gesture.location.x - thumbSize * 0.5) / usable)))
                        let rawVal = range.lowerBound + norm * (range.upperBound - range.lowerBound)
                        let stepped = step > 0 ? (rawVal / step).rounded() * step : rawVal
                        let clamped = min(range.upperBound, max(range.lowerBound, stepped))
                        if abs(clamped - value) >= step * 0.4 {
                            value = clamped
                        }
                    }
                    .onEnded { _ in
                        isDragging = false
                    }
            )
        }
    }
}

// MARK: - 120-Bar Waveform Profile & Pre-Rendered Image Cache

private final class WaveformProfileBox {
    let profile: WaveformProfile

    init(profile: WaveformProfile) {
        self.profile = profile
    }
}

private final class RenderedWaveformPair {
    let unplayed: UIImage
    let played: UIImage

    init(unplayed: UIImage, played: UIImage) {
        self.unplayed = unplayed
        self.played = played
    }
}

private enum WaveformImageCache {
    private static let cache: NSCache<NSString, RenderedWaveformPair> = {
        let c = NSCache<NSString, RenderedWaveformPair>()
        c.countLimit = 8
        return c
    }()

    static func images(
        songId: String,
        profile: WaveformProfile,
        size: CGSize,
        isDark: Bool,
        showPedal: Bool
    ) -> RenderedWaveformPair? {
        guard size.width > 4, size.height > 4 else { return nil }
        let widthBucket = Int(round(size.width))
        let heightBucket = Int(round(size.height))
        let key = "\(songId)|\(widthBucket)x\(heightBucket)|\(isDark ? 1 : 0)|\(showPedal ? 1 : 0)" as NSString
        if let existing = cache.object(forKey: key) {
            return existing
        }

        let targetSize = CGSize(width: CGFloat(widthBucket), height: CGFloat(heightBucket))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 2.0
        format.opaque = false

        let bars = profile.bars
        let count = bars.count
        guard count > 0 else { return nil }

        let pitch = targetSize.width / CGFloat(count)
        let barW = max(1.4, pitch * 0.64)
        let usableH = max(4, targetSize.height - 6)

        let unplayedImg = UIGraphicsImageRenderer(size: targetSize, format: format).image { ctx in
            let cg = ctx.cgContext
            let lhMuted = (isDark
                ? UIColor(red: 0x38 / 255.0, green: 0xBD / 255.0, blue: 0xF8 / 255.0, alpha: 0.36)
                : UIColor(red: 0x02 / 255.0, green: 0x84 / 255.0, blue: 0xC7 / 255.0, alpha: 0.34)).cgColor
            let rhMuted = (isDark
                ? UIColor(red: 0xF5 / 255.0, green: 0xBD / 255.0, blue: 0x58 / 255.0, alpha: 0.36)
                : UIColor(red: 0xD9 / 255.0, green: 0x77 / 255.0, blue: 0x06 / 255.0, alpha: 0.34)).cgColor
            let neutralMuted = (isDark
                ? UIColor(red: 0x94 / 255.0, green: 0xA3 / 255.0, blue: 0xB8 / 255.0, alpha: 0.40)
                : UIColor(red: 0x64 / 255.0, green: 0x74 / 255.0, blue: 0x8B / 255.0, alpha: 0.34)).cgColor

            let lhPath = CGMutablePath()
            let rhPath = CGMutablePath()
            let neutralPath = CGMutablePath()

            for idx in 0..<count {
                let bar = bars[idx]
                let barH = max(2.0, bar.heightRatio * usableH)
                let x = CGFloat(idx) * pitch + (pitch - barW) * 0.5
                let y = (targetSize.height - 3 - barH) * 0.5 + 1.0
                let rect = CGRect(x: x, y: y, width: barW, height: barH)
                let corner = min(1.8, barW * 0.45)
                if bar.bias < -0.25 {
                    lhPath.addRoundedRect(in: rect, cornerWidth: corner, cornerHeight: corner)
                } else if bar.bias > 0.25 {
                    rhPath.addRoundedRect(in: rect, cornerWidth: corner, cornerHeight: corner)
                } else {
                    neutralPath.addRoundedRect(in: rect, cornerWidth: corner, cornerHeight: corner)
                }
            }

            cg.setFillColor(neutralMuted)
            cg.addPath(neutralPath)
            cg.fillPath()
            cg.setFillColor(lhMuted)
            cg.addPath(lhPath)
            cg.fillPath()
            cg.setFillColor(rhMuted)
            cg.addPath(rhPath)
            cg.fillPath()

            let minorTicks = CGMutablePath()
            let majorTicks = CGMutablePath()
            for tick in profile.ticks {
                let tx = tick.xNorm * targetSize.width
                let topY = tick.isMajor ? targetSize.height - 9.0 : targetSize.height - 6.0
                if tick.isMajor {
                    majorTicks.move(to: CGPoint(x: tx, y: topY))
                    majorTicks.addLine(to: CGPoint(x: tx, y: targetSize.height - 2.0))
                } else {
                    minorTicks.move(to: CGPoint(x: tx, y: topY))
                    minorTicks.addLine(to: CGPoint(x: tx, y: targetSize.height - 2.0))
                }
            }
            cg.setStrokeColor(isDark ? UIColor.white.withAlphaComponent(0.15).cgColor : UIColor.black.withAlphaComponent(0.14).cgColor)
            cg.setLineWidth(0.9)
            cg.addPath(minorTicks)
            cg.strokePath()

            cg.setStrokeColor(UIColor(red: 0xF5 / 255.0, green: 0xC8 / 255.0, blue: 0x5B / 255.0, alpha: isDark ? 0.40 : 0.58).cgColor)
            cg.setLineWidth(1.2)
            cg.addPath(majorTicks)
            cg.strokePath()

            if showPedal && !profile.pedals.isEmpty {
                let pedalPath = CGMutablePath()
                for p in profile.pedals {
                    let px = p.startNorm * targetSize.width
                    let pw = max(2.5, (p.endNorm - p.startNorm) * targetSize.width)
                    pedalPath.addRoundedRect(
                        in: CGRect(x: px, y: targetSize.height - 2.4, width: pw, height: 2.0),
                        cornerWidth: 1.0,
                        cornerHeight: 1.0
                    )
                }
                cg.setFillColor(UIColor(red: 0xD4 / 255.0, green: 0xAF / 255.0, blue: 0x5A / 255.0, alpha: 0.56).cgColor)
                cg.addPath(pedalPath)
                cg.fillPath()
            }
        }

        let playedImg = UIGraphicsImageRenderer(size: targetSize, format: format).image { ctx in
            let cg = ctx.cgContext
            let allBarsPath = CGMutablePath()
            for idx in 0..<count {
                let bar = bars[idx]
                let barH = max(2.0, bar.heightRatio * usableH)
                let x = CGFloat(idx) * pitch + (pitch - barW) * 0.5
                let y = (targetSize.height - 3 - barH) * 0.5 + 1.0
                let rect = CGRect(x: x, y: y, width: barW, height: barH)
                let corner = min(1.8, barW * 0.45)
                allBarsPath.addRoundedRect(in: rect, cornerWidth: corner, cornerHeight: corner)
            }
            cg.addPath(allBarsPath)
            cg.clip()

            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let colors = [
                UIColor(red: 0xFD / 255.0, green: 0xE6 / 255.0, blue: 0x8A / 255.0, alpha: 1.0).cgColor,
                UIColor(red: 0xF5 / 255.0, green: 0x9E / 255.0, blue: 0x0B / 255.0, alpha: 1.0).cgColor,
                UIColor(red: 0xB4 / 255.0, green: 0x53 / 255.0, blue: 0x09 / 255.0, alpha: 1.0).cgColor,
            ] as CFArray
            if let gradient = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 0.5, 1.0]) {
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: 0, y: targetSize.height),
                    options: []
                )
            }
        }

        let pair = RenderedWaveformPair(unplayed: unplayedImg, played: playedImg)
        cache.setObject(pair, forKey: key)
        return pair
    }
}

private struct WaveformProfile {
    private static let profileCache: NSCache<NSString, WaveformProfileBox> = {
        let c = NSCache<NSString, WaveformProfileBox>()
        c.countLimit = 16
        return c
    }()

    struct Bar {
        let heightRatio: CGFloat
        let bias: Double
    }

    struct Tick {
        let xNorm: CGFloat
        let isMajor: Bool
    }

    struct PedalSpan {
        let startNorm: CGFloat
        let endNorm: CGFloat
    }

    let bars: [Bar]
    let ticks: [Tick]
    let pedals: [PedalSpan]

    static let barCount = 120

    static func cached(for song: SongDefinition) -> WaveformProfile {
        let key = "\(song.id)#\(song.notes.count)#\(song.pedalEvents.count)" as NSString
        if let existing = profileCache.object(forKey: key) {
            return existing.profile
        }
        let built = build(for: song)
        profileCache.setObject(WaveformProfileBox(profile: built), forKey: key)
        return built
    }

    static func build(for song: SongDefinition) -> WaveformProfile {
        let total = max(1.0, song.totalBeats)
        let beatsPerMeasure = max(0.5, MusicTheory.beatsPerMeasure(song.meta.timeSignature))
        let pickup = song.pickupBeats

        var rawEnergy = Array(repeating: 0.0, count: barCount)
        var rhEnergy = Array(repeating: 0.0, count: barCount)
        var lhEnergy = Array(repeating: 0.0, count: barCount)

        for note in song.notes {
            let start = max(0.0, note.startBeat)
            let end = min(total, note.startBeat + max(0.18, note.durationBeats))
            let b0 = max(0, min(barCount - 1, Int(floor((start / total) * Double(barCount)))))
            let b1 = max(b0, min(barCount - 1, Int(floor((end / total) * Double(barCount)))))
            let vel = max(0.2, min(1.0, note.velocity))
            let span = Double(b1 - b0 + 1)
            let contrib = vel / pow(span, 0.45)
            for b in b0...b1 {
                rawEnergy[b] += contrib
                if note.hand == .right {
                    rhEnergy[b] += contrib
                } else {
                    lhEnergy[b] += contrib
                }
            }
        }

        var smoothed = Array(repeating: 0.0, count: barCount)
        var maxVal = 0.001
        for i in 0..<barCount {
            let prev = i > 0 ? rawEnergy[i - 1] : rawEnergy[i]
            let next = i < barCount - 1 ? rawEnergy[i + 1] : rawEnergy[i]
            let val = prev * 0.2 + rawEnergy[i] * 0.6 + next * 0.2
            smoothed[i] = val
            if val > maxVal { maxVal = val }
        }

        var bars: [Bar] = []
        bars.reserveCapacity(barCount)
        for i in 0..<barCount {
            let norm = smoothed[i] <= 0 ? 0.0 : pow(smoothed[i] / maxVal, 0.68)
            let heightRatio = CGFloat(max(0.15, min(1.0, 0.15 + norm * 0.85)))
            let totalHand = rhEnergy[i] + lhEnergy[i]
            let bias = totalHand > 0 ? (rhEnergy[i] - lhEnergy[i]) / totalHand : 0.0
            bars.append(Bar(heightRatio: heightRatio, bias: bias))
        }

        let totalMeasures = max(1, Int(ceil(max(0, total - pickup) / beatsPerMeasure)))
        let tickStride = totalMeasures > 64 ? 8 : 4
        var ticks: [Tick] = []
        var barIdx = 0
        var beat = pickup
        while beat < total {
            if beat > 0.01 && barIdx % tickStride == 0 {
                ticks.append(
                    Tick(
                        xNorm: CGFloat(beat / total),
                        isMajor: barIdx % (tickStride * 2) == 0
                    )
                )
            }
            barIdx += 1
            beat += beatsPerMeasure
        }

        let pedals = song.pedalEvents.map { p in
            PedalSpan(
                startNorm: CGFloat(max(0.0, min(1.0, p.startBeat / total))),
                endNorm: CGFloat(max(0.0, min(1.0, p.endBeat / total)))
            )
        }

        return WaveformProfile(bars: bars, ticks: ticks, pedals: pedals)
    }
}

private struct PedalLyreObserverView: View {
    @ObservedObject var hudState: PlaybackHudState
    let manualPedal: Bool
    let isEnglish: Bool
    let compact: Bool
    let onManualPedalChange: (Bool) -> Void

    var body: some View {
        PedalLyreView(
            pedalActive: hudState.pedalActive || manualPedal,
            isEnglish: isEnglish,
            compact: compact,
            onManualPedalChange: onManualPedalChange
        )
    }
}
