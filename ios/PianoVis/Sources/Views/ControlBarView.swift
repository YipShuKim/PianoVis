import SwiftUI

struct ControlBarView: View {
    @Environment(\.pianoTheme) private var theme

    let song: SongDefinition
    let engine: PlaybackEngine
    let hudState: PlaybackHudState
    let snapshot: PlaybackSnapshot
    let settings: VisualizerSettings
    let metrics: AdaptiveLayoutMetrics
    let language: AppLanguage
    let manualPedal: Bool
    let onManualPedalChange: (Bool) -> Void
    let onTogglePlay: () -> Void
    let onRestart: () -> Void
    let onToggleLoop: () -> Void
    let onSeekBeat: (Double) -> Void
    let onResetCamera: () -> Void
    let onUpdateSettings: ((inout VisualizerSettings) -> Void) -> Void
    let playlistState: PlaylistState
    let onPrevTrack: (() -> Void)?
    let onNextTrack: (() -> Void)?
    let onCyclePlayOrderMode: (() -> Void)?
    let onOpenPlaylist: (() -> Void)?
    let isFavorite: Bool
    let showFavoriteButton: Bool
    let onToggleFavorite: (() -> Void)?
    let edgeLeadingInset: CGFloat
    let edgeTrailingInset: CGFloat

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
        language: AppLanguage,
        manualPedal: Bool,
        onManualPedalChange: @escaping (Bool) -> Void,
        onTogglePlay: @escaping () -> Void,
        onRestart: @escaping () -> Void,
        onToggleLoop: @escaping () -> Void,
        onSeekBeat: @escaping (Double) -> Void,
        onResetCamera: @escaping () -> Void,
        onUpdateSettings: @escaping ((inout VisualizerSettings) -> Void) -> Void,
        playlistState: PlaylistState = .empty,
        onPrevTrack: (() -> Void)? = nil,
        onNextTrack: (() -> Void)? = nil,
        onCyclePlayOrderMode: (() -> Void)? = nil,
        onOpenPlaylist: (() -> Void)? = nil,
        isFavorite: Bool = false,
        showFavoriteButton: Bool = false,
        onToggleFavorite: (() -> Void)? = nil,
        edgeLeadingInset: CGFloat = 0,
        edgeTrailingInset: CGFloat = 0
    ) {
        self.song = song
        self.engine = engine
        self.hudState = hudState
        self.snapshot = snapshot
        self.settings = settings
        self.metrics = metrics
        self.language = language
        self.manualPedal = manualPedal
        self.onManualPedalChange = onManualPedalChange
        self.onTogglePlay = onTogglePlay
        self.onRestart = onRestart
        self.onToggleLoop = onToggleLoop
        self.onSeekBeat = onSeekBeat
        self.onResetCamera = onResetCamera
        self.onUpdateSettings = onUpdateSettings
        self.playlistState = playlistState
        self.onPrevTrack = onPrevTrack
        self.onNextTrack = onNextTrack
        self.onCyclePlayOrderMode = onCyclePlayOrderMode
        self.onOpenPlaylist = onOpenPlaylist
        self.isFavorite = isFavorite
        self.showFavoriteButton = showFavoriteButton
        self.onToggleFavorite = onToggleFavorite
        self.edgeLeadingInset = edgeLeadingInset
        self.edgeTrailingInset = edgeTrailingInset
        self.waveformProfile = WaveformProfile.cached(for: song)
    }

    private var safeTotalBeats: Double {
        max(1.0, song.totalBeats)
    }

    private var isDefaultTempo: Bool {
        abs(settings.tempoScale - 1.0) < 0.005
    }

    private let tempoRange = 0.25...1.5
    private let tempoStep = 0.05

    private var tempoBinding: Binding<Double> {
        Binding(
            get: { settings.tempoScale },
            set: { value in
                let stepped = (value / tempoStep).rounded() * tempoStep
                let scale = min(tempoRange.upperBound, max(tempoRange.lowerBound, stepped))
                onUpdateSettings { $0.tempoScale = scale }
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

    private var renderContext: ControlBarContext {
        ControlBarContext(
            theme: theme,
            hudState: hudState,
            snapshot: snapshot,
            settings: settings,
            metrics: metrics,
            language: language,
            manualPedal: manualPedal,
            playlistState: playlistState,
            isFavorite: isFavorite,
            showFavoriteButton: showFavoriteButton,
            tempoRange: tempoRange,
            tempoStep: tempoStep,
            tempoBinding: tempoBinding,
            volumeBinding: volumeBinding,
            onManualPedalChange: onManualPedalChange,
            onTogglePlay: onTogglePlay,
            onRestart: onRestart,
            onResetCamera: onResetCamera,
            onUpdateSettings: onUpdateSettings,
            onPrevTrack: onPrevTrack,
            onNextTrack: onNextTrack,
            onCyclePlayOrderMode: onCyclePlayOrderMode,
            onOpenPlaylist: onOpenPlaylist,
            onToggleFavorite: onToggleFavorite,
            onToggleMute: toggleMute
        )
    }

    var body: some View {
        let ctx = renderContext
        VStack(spacing: metrics.isCompactHeight ? 4 : 6) {
            if metrics.isWideSingleRowConsole {
                ViewThatFits(in: .horizontal) {
                    ControlBarWideSection(ctx: ctx, density: .regular)
                    ControlBarWideSection(ctx: ctx, density: .portraitMedium)
                    ControlBarWideSection(ctx: ctx, density: .compact)
                    ControlBarTwoRowSection(ctx: ctx)
                }
            } else {
                ControlBarTwoRowSection(ctx: ctx)
            }

            ControlBarWaveformRow(
                song: song,
                engine: engine,
                snapshot: snapshot,
                settings: settings,
                metrics: metrics,
                theme: theme,
                language: language,
                waveformProfile: waveformProfile,
                safeTotalBeats: safeTotalBeats,
                isScrubbing: $isScrubbing,
                scrubBeat: $scrubBeat,
                scrubRatio: $scrubRatio,
                onToggleLoop: onToggleLoop,
                onSeekBeat: onSeekBeat
            )
            .zIndex(20)
        }
        .padding(.leading, edgeLeadingInset + metrics.controlBarLeadingPadding)
        .padding(.trailing, edgeTrailingInset + metrics.controlBarTrailingPadding)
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

    // MARK: - Helpers

    private func toggleMute() {
        if settings.volume > 0.01 {
            lastNonZeroVolume = settings.volume
            onUpdateSettings { $0.volume = 0 }
        } else {
            onUpdateSettings { $0.volume = max(0.2, lastNonZeroVolume) }
        }
    }
}

// MARK: - Shallow Nominal Subviews (Prevents Deep Generic Type Metadata Stack Overflow on iOS Devices)

private struct PracticeLoopButton: View {
    let loop: PracticeLoop
    let language: AppLanguage
    let theme: PianoTheme
    let height: CGFloat
    let action: () -> Void

    private var label: String {
        switch loop {
        case .off: return language.text("ui.violin.loopSetA")
        case .start: return language.text("ui.violin.loopSetB")
        case .active: return language.text("ui.violin.loopClear")
        }
    }

    var body: some View {
        Button {
            HapticsManager.selection()
            action()
        } label: {
            HStack(spacing: 3) {
                Image(systemName: "repeat")
                Text(loop == .off || loop.range != nil ? "A–B" : "A…")
            }
            .font(PianoFont.mono(10.5, weight: .bold))
            .foregroundColor(loop == .off ? theme.textSecondary : theme.goldBright)
            .frame(width: 48, height: height)
            .background(Capsule().fill(loop == .off ? theme.surfaceHover : theme.goldSoft))
            .overlay(Capsule().strokeBorder(loop == .off ? theme.borderHairline : theme.borderGold))
            .contentShape(Rectangle().inset(by: -4))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("controlBar.practiceLoop")
        .accessibilityLabel(label)
    }
}

private struct PracticeLoopMarkers: View {
    let loop: PracticeLoop
    let widthPerBeat: CGFloat
    let color: Color

    var body: some View {
        switch loop {
        case .off:
            EmptyView()
        case let .start(a):
            Rectangle().fill(color).frame(width: 2).offset(x: widthPerBeat * a)
        case let .active(range):
            Rectangle()
                .fill(color.opacity(0.2))
                .overlay(Rectangle().strokeBorder(color, lineWidth: 1))
                .frame(width: max(2, widthPerBeat * (range.upperBound - range.lowerBound)))
                .offset(x: widthPerBeat * range.lowerBound)
        }
    }
}

private struct ControlBarWaveformRow: View {
    let song: SongDefinition
    @ObservedObject var engine: PlaybackEngine
    let snapshot: PlaybackSnapshot
    let settings: VisualizerSettings
    let metrics: AdaptiveLayoutMetrics
    let theme: PianoTheme
    let language: AppLanguage
    let waveformProfile: WaveformProfile
    let safeTotalBeats: Double
    @Binding var isScrubbing: Bool
    @Binding var scrubBeat: Double
    @Binding var scrubRatio: CGFloat
    let onToggleLoop: () -> Void
    let onSeekBeat: (Double) -> Void

    var body: some View {
        TimelineView(.animation(minimumInterval: isScrubbing ? (1.0 / 30.0) : (1.0 / 4.0), paused: !snapshot.isPlaying && !isScrubbing)) { _ in
            let liveMatchesSong = (engine.liveState.songId == song.id)
            let liveBeat = isScrubbing ? scrubBeat : (liveMatchesSong ? engine.liveState.currentBeat : 0)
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

                        PracticeLoopMarkers(
                            loop: engine.practiceLoop,
                            widthPerBeat: trackWidth / safeTotalBeats,
                            color: theme.leftHandBright
                        )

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
                .controlBounds(.waveform)

                timePill(formatDuration(snapshot.totalTimeSec), highlighted: false)
                PracticeLoopButton(
                    loop: engine.practiceLoop, language: language, theme: theme,
                    height: metrics.waveformHeight, action: onToggleLoop
                )
                .controlBounds(.practiceLoop)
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
            barLabel = language.text("ui.visualizer.pickupLabel")
        } else {
            barLabel = language.text("ui.visualizer.measureOnly", ["measure": String(info.measure)])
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

    private func formatDuration(_ sec: Double) -> String {
        let clamped = max(0, Int(sec.rounded()))
        return String(format: "%d:%02d", clamped / 60, clamped % 60)
    }
}

private enum ControlBarDensity {
    case regular
    case portraitMedium
    case compact

    var groupGap: CGFloat {
        switch self {
        case .regular: return 12
        case .portraitMedium: return 8
        case .compact: return 5
        }
    }
}

private struct ControlBarContext {
    let theme: PianoTheme
    let hudState: PlaybackHudState
    let snapshot: PlaybackSnapshot
    let settings: VisualizerSettings
    let metrics: AdaptiveLayoutMetrics
    let language: AppLanguage
    let manualPedal: Bool
    let playlistState: PlaylistState
    let isFavorite: Bool
    let showFavoriteButton: Bool
    let tempoRange: ClosedRange<Double>
    let tempoStep: Double
    let tempoBinding: Binding<Double>
    let volumeBinding: Binding<Double>
    let onManualPedalChange: (Bool) -> Void
    let onTogglePlay: () -> Void
    let onRestart: () -> Void
    let onResetCamera: () -> Void
    let onUpdateSettings: ((inout VisualizerSettings) -> Void) -> Void
    let onPrevTrack: (() -> Void)?
    let onNextTrack: (() -> Void)?
    let onCyclePlayOrderMode: (() -> Void)?
    let onOpenPlaylist: (() -> Void)?
    let onToggleFavorite: (() -> Void)?
    let onToggleMute: () -> Void

    var isDefaultTempo: Bool {
        abs(settings.tempoScale - 1.0) < 0.005
    }

    var hasPlaylistControls: Bool {
        onPrevTrack != nil || onNextTrack != nil || onCyclePlayOrderMode != nil || onOpenPlaylist != nil
    }

    var compactLabelPadding: CGFloat { language.isChinese ? 4 : 1.5 }

    var segmentedShell: some View {
        RoundedRectangle(cornerRadius: 9, style: .continuous)
            .fill(theme.isDark ? Color.black.opacity(0.36) : Color.black.opacity(0.05))
            .overlay(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 0.8)
            )
    }

    var verticalSeparator: some View {
        Rectangle()
            .fill(theme.borderHairline)
            .frame(width: 1, height: 20)
    }

    func handModeActiveColor(_ mode: HandPracticeMode) -> Color {
        switch mode {
        case .both: return theme.goldBright
        case .right: return theme.rightHandBright
        case .left: return theme.leftHandBright
        }
    }

    func handModeBgColor(_ mode: HandPracticeMode) -> Color {
        switch mode {
        case .both: return theme.goldSoft
        case .right: return theme.rightHandSoft
        case .left: return theme.leftHandSoft
        }
    }

    func noteBadgeLabel(_ mode: NoteBadgeMode) -> String {
        switch mode {
        case .finger: return language.text("ui.controlBar.badgeFinger")
        case .solfege: return language.text("ui.controlBar.badgeSolfege")
        case .note: return language.text("ui.controlBar.badgeNote")
        case .jianpu: return language.text("ui.controlBar.badgeJianpu")
        case .none: return language.text("ui.common.off")
        }
    }

    func cameraPresetLabel(_ preset: CameraPreset) -> String {
        switch preset {
        case .classic: return language.text("ui.controlBar.cameraClassic")
        case .performer: return language.text("ui.controlBar.cameraPerformer")
        case .cinematic: return language.text("ui.controlBar.cameraCinematic")
        }
    }
}

private struct ControlBarWideSection: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        HStack(spacing: density == .compact ? 6 : 10) {
            ControlBarPlaybackRow(ctx: ctx, density: density, showsSlider: true)
            ctx.verticalSeparator
            ControlBarPracticeRow(ctx: ctx, density: density)
        }
    }
}

private struct ControlBarTwoRowSection: View {
    let ctx: ControlBarContext

    var body: some View {
        VStack(spacing: ctx.metrics.isCompactHeight ? 2 : 6) {
            ControlBarFittingPlaybackRow(ctx: ctx)
            ControlBarFittingPracticeRow(ctx: ctx)
        }
    }
}

private struct ControlBarFittingPlaybackRow: View {
    let ctx: ControlBarContext

    var body: some View {
        ViewThatFits(in: .horizontal) {
            if !ctx.metrics.isCompactHeight {
                ControlBarPlaybackRow(ctx: ctx, density: .regular, showsSlider: true)
            }
            ControlBarPlaybackRow(ctx: ctx, density: .portraitMedium, showsSlider: true)
            ControlBarPlaybackRow(ctx: ctx, density: .compact, showsSlider: true)
            if ctx.metrics.layoutClass == .compactPortrait {
                ControlBarPlaybackRow(ctx: ctx, density: .compact, showsSlider: false)
                ScrollView(.horizontal, showsIndicators: false) {
                    ControlBarPlaybackRow(ctx: ctx, density: .compact, showsSlider: false)
                        .padding(.trailing, 12)
                }
                .mask(
                    HStack(spacing: 0) {
                        Color.black
                        LinearGradient(colors: [.black, .clear], startPoint: .leading, endPoint: .trailing)
                            .frame(width: 12)
                    }
                )
            }
        }
        .frame(maxWidth: .infinity, alignment: .center)
    }
}

private struct ControlBarFittingPracticeRow: View {
    let ctx: ControlBarContext

    var body: some View {
        ViewThatFits(in: .horizontal) {
            if !ctx.metrics.isCompactHeight {
                ControlBarPracticeRow(ctx: ctx, density: .regular)
            }
            ControlBarPracticeRow(ctx: ctx, density: .portraitMedium)
            ControlBarPracticeRow(ctx: ctx, density: .compact)
            if ctx.metrics.layoutClass == .compactPortrait {
                ScrollView(.horizontal, showsIndicators: false) {
                    ControlBarPracticeRow(ctx: ctx, density: .compact)
                        .padding(.trailing, 12)
                }
                .mask(
                    HStack(spacing: 0) {
                        Color.black
                        LinearGradient(colors: [.black, .clear], startPoint: .leading, endPoint: .trailing)
                            .frame(width: 12)
                    }
                )
            }
        }
        .frame(maxWidth: .infinity, alignment: .center)
    }
}

private struct ControlBarPlaybackRow: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity
    let showsSlider: Bool

    var body: some View {
        let regular = density == .regular
        let compact = density == .compact
        let volumeWidth: CGFloat = ctx.metrics.isWideSingleRowConsole ? 76 : (regular ? 148 : (compact ? 52 : 112))
        HStack(spacing: density.groupGap) {
            ControlBarTransportGroup(
                ctx: ctx,
                playSize: regular ? 38 : (compact ? 28 : 30),
                restartSize: regular ? 32 : (compact ? 23 : 26),
                spacing: compact ? 3 : 5
            )
            .controlBounds(.transport)
            if ctx.showFavoriteButton, let onToggleFavorite = ctx.onToggleFavorite {
                ControlBarFavoriteButton(ctx: ctx, density: density, action: onToggleFavorite)
                    .controlBounds(.favorite)
            }
            if ctx.hasPlaylistControls {
                ControlBarPlaylistGroup(ctx: ctx, density: density)
                    .controlBounds(.playlist)
            }
            ControlBarTempoGroup(ctx: ctx, density: density, showsSlider: showsSlider)
                .controlBounds(.tempo)
            ControlBarVolumeGroup(ctx: ctx, sliderWidth: volumeWidth, compact: !regular)
                .controlBounds(.volume)
        }
    }
}

private struct ControlBarPracticeRow: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        HStack(spacing: density.groupGap) {
            ControlBarHandModeGroup(ctx: ctx, density: density)
                .controlBounds(.hands)
            ControlBarNoteBadgeGroup(ctx: ctx, density: density)
                .controlBounds(.badges)
            ControlBarMetronomeButton(ctx: ctx, density: density)
                .controlBounds(.metronome)
            ControlBarVocalButton(ctx: ctx, density: density)
                .controlBounds(.vocal)
            ControlBarCameraGroup(ctx: ctx, density: density)
                .controlBounds(.camera)
            if ctx.settings.showPedal {
                PedalLyreObserverView(
                    hudState: ctx.hudState,
                    manualPedal: ctx.manualPedal,
                    language: ctx.language,
                    compact: density != .regular,
                    onManualPedalChange: ctx.onManualPedalChange
                )
                .controlBounds(.pedals)
            }
        }
    }
}

private struct ControlBarFavoriteButton: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity
    let action: () -> Void

    var body: some View {
        let height: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)
        let iconSize: CGFloat = density == .compact ? 11.5 : (density == .portraitMedium ? 12.5 : 13.5)
        Button {
            HapticsManager.selection()
            action()
        } label: {
            Image(systemName: ctx.isFavorite ? "heart.fill" : "heart")
                .font(.system(size: iconSize, weight: .semibold))
                .foregroundColor(ctx.isFavorite ? ctx.theme.rose : ctx.theme.textSecondary)
                .frame(width: height, height: height)
                .background(
                    RoundedRectangle(cornerRadius: 7, style: .continuous)
                        .fill(ctx.isFavorite ? ctx.theme.rose.opacity(0.16) : ctx.theme.surfaceHover)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 7, style: .continuous)
                        .strokeBorder(ctx.isFavorite ? ctx.theme.rose.opacity(0.45) : ctx.theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("controlBar.favorite")
        .accessibilityLabel(ctx.isFavorite
            ? (ctx.language.text("ui.home.removeFavorite"))
            : (ctx.language.text("ui.home.addFavorite")))
    }
}

private struct ControlBarPlaylistGroup: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let height: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)
        let iconSize: CGFloat = density == .compact ? 10.5 : (density == .portraitMedium ? 11.5 : 12)
        let fontSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11)
        let mode = ctx.playlistState.mode
        let isSpecial = mode != .listLoop

        HStack(spacing: density == .compact ? 3 : 4) {
            if let onCyclePlayOrderMode = ctx.onCyclePlayOrderMode {
                Button {
                    HapticsManager.selection()
                    onCyclePlayOrderMode()
                } label: {
                    Image(systemName: mode.systemImage)
                        .font(.system(size: iconSize, weight: isSpecial ? .bold : .semibold))
                        .foregroundColor(isSpecial ? ctx.theme.goldBright : ctx.theme.textSecondary)
                        .frame(width: height, height: height)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(isSpecial ? ctx.theme.goldSoft : ctx.theme.surfaceHover)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .strokeBorder(isSpecial ? ctx.theme.borderGold : ctx.theme.borderHairline, lineWidth: 0.8)
                        )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(mode.label(language: ctx.language))
            }

            if let onOpenPlaylist = ctx.onOpenPlaylist {
                Button {
                    HapticsManager.selection()
                    onOpenPlaylist()
                } label: {
                    HStack(spacing: 3.5) {
                        Image(systemName: "list.bullet")
                            .font(.system(size: iconSize - 0.5, weight: .semibold))
                        if ctx.playlistState.totalCount > 0 {
                            Text("\(ctx.playlistState.displayPosition)/\(ctx.playlistState.totalCount)")
                                .font(PianoFont.mono(fontSize, weight: .semibold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                    .foregroundColor(ctx.theme.textPrimary)
                    .padding(.horizontal, density == .compact ? 6.5 : 8)
                    .frame(height: height)
                    .background(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(ctx.theme.surfaceHover)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .strokeBorder(ctx.theme.borderHairline, lineWidth: 0.8)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(ctx.language.text("ui.controlBar.playlistToggle"))
            }
        }
    }
}

private struct ControlBarTransportGroup: View {
    let ctx: ControlBarContext
    let playSize: CGFloat
    let restartSize: CGFloat
    let spacing: CGFloat

    var body: some View {
        let canStep = ctx.playlistState.canStep

        HStack(spacing: spacing) {
            if let onPrevTrack = ctx.onPrevTrack {
                Button {
                    HapticsManager.light()
                    onPrevTrack()
                } label: {
                    Image(systemName: "backward.end.fill")
                        .font(.system(size: restartSize * 0.40, weight: .semibold))
                        .foregroundColor(canStep ? ctx.theme.textPrimary : ctx.theme.textMuted.opacity(0.45))
                        .frame(width: restartSize, height: restartSize)
                        .background(Circle().fill(ctx.theme.surfaceHover))
                        .overlay(Circle().strokeBorder(ctx.theme.borderHairline, lineWidth: 0.8))
                }
                .buttonStyle(.plain)
                .disabled(!canStep)
                .accessibilityLabel(ctx.language.text("ui.controlBar.prevTrack"))
            }

            Button {
                HapticsManager.light()
                ctx.onTogglePlay()
            } label: {
                Image(systemName: ctx.snapshot.isPlaying ? "pause.fill" : "play.fill")
                    .font(.system(size: playSize * 0.42, weight: .bold))
                    .foregroundColor(Color(hex: 0x0B0D14))
                    .offset(x: ctx.snapshot.isPlaying ? 0 : 1.5)
                    .frame(width: playSize, height: playSize)
                    .background(
                        Circle()
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: 0xFBE08C), PianoTheme.dark.goldBright, PianoTheme.dark.gold],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            )
                    )
                    .overlay(
                        Circle()
                            .strokeBorder(Color(hex: 0xFFF0BE, opacity: 0.42), lineWidth: 1)
                    )
                    .shadow(color: ctx.theme.gold.opacity(0.36), radius: 8, y: 2)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(ctx.snapshot.isPlaying ? (ctx.language.text("ui.controlBar.pause")) : (ctx.language.text("ui.controlBar.play")))

            if let onNextTrack = ctx.onNextTrack {
                Button {
                    HapticsManager.light()
                    onNextTrack()
                } label: {
                    Image(systemName: "forward.end.fill")
                        .font(.system(size: restartSize * 0.40, weight: .semibold))
                        .foregroundColor(canStep ? ctx.theme.textPrimary : ctx.theme.textMuted.opacity(0.45))
                        .frame(width: restartSize, height: restartSize)
                        .background(Circle().fill(ctx.theme.surfaceHover))
                        .overlay(Circle().strokeBorder(ctx.theme.borderHairline, lineWidth: 0.8))
                }
                .buttonStyle(.plain)
                .disabled(!canStep)
                .accessibilityLabel(ctx.language.text("ui.controlBar.nextTrack"))
            }

            Button {
                HapticsManager.light()
                ctx.onRestart()
            } label: {
                Image(systemName: "arrow.counterclockwise")
                    .font(.system(size: restartSize * 0.44, weight: .semibold))
                    .foregroundColor(ctx.theme.textSecondary)
                    .frame(width: restartSize, height: restartSize)
                    .background(Circle().fill(ctx.theme.surfaceHover))
                    .overlay(Circle().strokeBorder(ctx.theme.borderHairline, lineWidth: 0.8))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(ctx.language.text("ui.controlBar.restart"))
        }
    }
}

private struct ControlBarTempoGroup: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity
    let showsSlider: Bool

    var body: some View {
        let compact = density != .regular
        let sliderWidth: CGFloat = (ctx.metrics.isWideSingleRowConsole && density == .compact)
            ? 44
            : (compact ? (density == .compact ? 68 : 92) : 120)
        let buttonSize: CGFloat = showsSlider ? (compact ? 20 : 24) : 17
        let speed = !showsSlider && ctx.isDefaultTempo ? "1.0x" : String(format: "%.2fx", ctx.settings.tempoScale)
        let bpm = "\(Int(ctx.snapshot.effectiveBpm.rounded())) BPM"

        HStack(spacing: showsSlider ? (compact ? 4 : 6) : 2) {
            tempoButton(increase: false, size: buttonSize)
            if showsSlider {
                SlimGoldSlider(value: ctx.tempoBinding, range: ctx.tempoRange, step: ctx.tempoStep, isDark: ctx.theme.isDark)
                    .frame(width: sliderWidth, height: compact ? 22 : 24)
                    .controlBounds(.tempoSlider)
                tempoButton(increase: true, size: buttonSize)
            }
            Button {
                HapticsManager.selection()
                ctx.tempoBinding.wrappedValue = 1
            } label: {
                VStack(spacing: 0) {
                    Text(speed)
                        .font(PianoFont.mono(compact ? 10 : 11.5, weight: .semibold))
                        .foregroundColor(ctx.isDefaultTempo ? ctx.theme.textPrimary : ctx.theme.goldBright)
                    if showsSlider {
                        Text(bpm)
                            .font(PianoFont.mono(compact ? 9 : 10, weight: .medium))
                            .foregroundColor(ctx.theme.textSecondary)
                    }
                }
                .lineLimit(1)
                .fixedSize()
                .frame(minWidth: showsSlider ? (compact ? 46 : 54) : 30)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(ctx.language.text("ui.controlBar.originalSpeedTitle"))
            .accessibilityValue("\(speed), \(bpm)")
            if !showsSlider {
                tempoButton(increase: true, size: buttonSize)
            }
        }
        .padding(.horizontal, compact ? 4 : 6)
        .frame(height: compact ? 27 : 31)
        .background(
            RoundedRectangle(cornerRadius: 8.5, style: .continuous)
                .fill(ctx.isDefaultTempo ? ctx.theme.surfaceHover.opacity(0.55) : ctx.theme.goldSoft.opacity(0.45))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 8.5, style: .continuous)
                .strokeBorder(ctx.isDefaultTempo ? ctx.theme.borderHairline : ctx.theme.borderGold.opacity(0.7), lineWidth: 0.8)
        )
    }

    private func tempoButton(increase: Bool, size: CGFloat) -> some View {
        Button {
            HapticsManager.selection()
            ctx.tempoBinding.wrappedValue = ctx.settings.tempoScale + (increase ? ctx.tempoStep : -ctx.tempoStep)
        } label: {
            Image(systemName: increase ? "plus" : "minus")
                .font(.system(size: size * 0.45, weight: .bold))
                .foregroundColor(ctx.theme.textSecondary)
                .frame(width: size, height: size)
                .background(Circle().fill(ctx.theme.surfaceHover))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(increase ? (ctx.language.text("ui.controlBar.speedUp")) : (ctx.language.text("ui.controlBar.speedDown")))
    }
}

private struct ControlBarHandModeGroup: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? ctx.compactLabelPadding : (density == .portraitMedium ? 5 : 8.5)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        HStack(spacing: density == .compact ? 1 : 1.5) {
            ForEach(HandPracticeMode.allCases, id: \.self) { mode in
                let selected = ctx.settings.handMode == mode
                Button {
                    HapticsManager.selection()
                    ctx.onUpdateSettings { $0.handMode = mode }
                } label: {
                    Text(mode.compactLabel(language: ctx.language))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? ctx.handModeActiveColor(mode) : ctx.theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? ctx.handModeBgColor(mode) : Color.clear)
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(mode.label(language: ctx.language))
            }
        }
        .padding(2.5)
        .background(ctx.segmentedShell)
    }
}

private struct ControlBarNoteBadgeGroup: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? ctx.compactLabelPadding : (density == .portraitMedium ? 5 : 8)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        HStack(spacing: density == .compact ? 1 : 1.5) {
            ForEach(NoteBadgeMode.allCases, id: \.self) { mode in
                let selected = ctx.settings.noteBadgeMode == mode
                Button {
                    HapticsManager.selection()
                    ctx.onUpdateSettings {
                        $0.noteBadgeMode = mode
                        $0.showLyricsBar = (mode != .none)
                        $0.showFingering = (mode != .none)
                    }
                } label: {
                    Text(ctx.language.text("native.controlBar.badge.\(mode.rawValue)"))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? ctx.theme.goldBright : ctx.theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? ctx.theme.goldSoft : Color.clear)
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(ctx.noteBadgeLabel(mode))
            }
        }
        .padding(2.5)
        .background(ctx.segmentedShell)
    }
}

private struct ControlBarMetronomeButton: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let active = ctx.settings.metronomeEnabled
        let iconSize: CGFloat = density == .compact ? 11.5 : (density == .portraitMedium ? 12.5 : 14)
        let buttonWidth: CGFloat = density == .compact ? 26 : (density == .portraitMedium ? 29 : 34)
        let buttonHeight: CGFloat = density == .compact ? 29 : (density == .portraitMedium ? 31 : 34)

        Button {
            HapticsManager.selection()
            ctx.onUpdateSettings { $0.metronomeEnabled.toggle() }
        } label: {
            Image(systemName: "metronome")
                .font(.system(size: iconSize, weight: .semibold))
                .foregroundColor(active ? ctx.theme.goldBright : ctx.theme.textSecondary)
                .frame(width: buttonWidth, height: buttonHeight)
                .background(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .fill(active ? ctx.theme.goldSoft : ctx.theme.surfaceHover.opacity(0.7))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .strokeBorder(active ? ctx.theme.borderGold : ctx.theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(ctx.language.text("ui.controlBar.metronomeAria"))
    }
}

private struct ControlBarVocalButton: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let active = ctx.settings.vocalSolfegeMode != .off
        let iconSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 11 : 12)
        let fontSize: CGFloat = density == .compact ? 10 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? ctx.compactLabelPadding : (density == .portraitMedium ? 6 : 9)
        let buttonHeight: CGFloat = density == .compact ? 29 : (density == .portraitMedium ? 31 : 34)

        Button {
            HapticsManager.selection()
            ctx.onUpdateSettings {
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
                Text(ctx.language.text("native.controlBar.vocal"))
                    .font(.system(size: fontSize, weight: .semibold))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(active ? ctx.theme.goldBright : ctx.theme.textSecondary)
            .padding(.horizontal, hPad)
            .frame(height: buttonHeight)
            .background(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .fill(active ? ctx.theme.goldSoft : ctx.theme.surfaceHover.opacity(0.7))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(active ? ctx.theme.borderGold : ctx.theme.borderHairline, lineWidth: 0.8)
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(ctx.language.text("ui.settingsDrawer.vocalModeLabel"))
    }
}

private struct ControlBarCameraGroup: View {
    let ctx: ControlBarContext
    let density: ControlBarDensity

    var body: some View {
        let iconSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11.5)
        let iconWidth: CGFloat = density == .compact ? 18 : (density == .portraitMedium ? 20 : 24)
        let fontSize: CGFloat = density == .compact ? 9.5 : (density == .portraitMedium ? 10.5 : 11.5)
        let hPad: CGFloat = density == .compact ? ctx.compactLabelPadding : (density == .portraitMedium ? 5 : 8)
        let itemHeight: CGFloat = density == .compact ? 24 : (density == .portraitMedium ? 26 : 28)

        HStack(spacing: 1) {
            Button {
                HapticsManager.selection()
                ctx.onResetCamera()
            } label: {
                Image(systemName: "video")
                    .font(.system(size: iconSize, weight: .semibold))
                    .foregroundColor(ctx.theme.textMuted)
                    .frame(width: iconWidth, height: itemHeight)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(ctx.language.text("ui.settingsDrawer.cameraResetBtn"))

            ForEach(CameraPreset.allCases, id: \.self) { preset in
                let selected = ctx.settings.cameraPreset == preset
                Button {
                    HapticsManager.selection()
                    ctx.onUpdateSettings { $0.cameraPreset = preset }
                    ctx.onResetCamera()
                } label: {
                    Text(ctx.language.text("native.controlBar.camera.\(preset.rawValue)"))
                        .font(.system(size: fontSize, weight: selected ? .bold : .medium))
                        .foregroundColor(selected ? ctx.theme.goldBright : ctx.theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, hPad)
                        .frame(height: itemHeight)
                        .background(
                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                .fill(selected ? ctx.theme.goldSoft : Color.clear)
                        )
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(ctx.cameraPresetLabel(preset))
            }
        }
        .padding(2.5)
        .background(ctx.segmentedShell)
    }
}

private struct ControlBarVolumeGroup: View {
    let ctx: ControlBarContext
    let sliderWidth: CGFloat
    let compact: Bool

    var body: some View {
        HStack(spacing: compact ? 3 : 4) {
            Button {
                HapticsManager.selection()
                ctx.onToggleMute()
            } label: {
                Image(systemName: ctx.settings.volume > 0.01 ? "speaker.wave.2.fill" : "speaker.slash.fill")
                    .font(.system(size: compact ? 11 : 13, weight: .semibold))
                    .foregroundColor(ctx.settings.volume > 0.01 ? ctx.theme.textSecondary : ctx.theme.rose)
                    .frame(width: compact ? 22 : 28, height: compact ? 22 : 28)
                    .background(
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(ctx.theme.surfaceHover.opacity(0.7))
                    )
            }
            .buttonStyle(.plain)
            .accessibilityLabel(ctx.settings.volume > 0.01 ? (ctx.language.text("ui.controlBar.mute")) : (ctx.language.text("ui.controlBar.unmute")))

            SlimGoldSlider(
                value: ctx.volumeBinding,
                range: 0.0...1.0,
                step: 0.01,
                isDark: ctx.theme.isDark
            )
            .frame(width: sliderWidth, height: compact ? 22 : 24)
            .controlBounds(.volumeSlider)
        }
        .padding(.horizontal, compact ? 4 : 5)
        .frame(height: compact ? 29 : 34)
        .background(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(ctx.theme.surfaceHover.opacity(0.45))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .strokeBorder(ctx.theme.borderHairline, lineWidth: 0.8)
        )
    }
}

// 需求 3：仅在调试构建中记录实际显示的控件边界，供布局测试读取。
enum ControlBarPart {
    case waveform, practiceLoop
    case transport, favorite, playlist, tempo, volume, tempoSlider, volumeSlider
    case hands, badges, metronome, vocal, camera, pedals
}

#if DEBUG
struct ControlBarBounds: PreferenceKey {
    static let defaultValue: [ControlBarPart: Anchor<CGRect>] = [:]

    static func reduce(value: inout Value, nextValue: () -> Value) {
        value.merge(nextValue()) { _, next in next }
    }
}
#endif

private extension View {
    func controlBounds(_ part: ControlBarPart) -> some View {
        #if DEBUG
        transformAnchorPreference(key: ControlBarBounds.self, value: .bounds) { $0[part] = $1 }
        #else
        self
        #endif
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
    let language: AppLanguage
    let compact: Bool
    let onManualPedalChange: (Bool) -> Void

    var body: some View {
        PedalLyreView(
            pedalActive: hudState.pedalActive || manualPedal,
            language: language,
            compact: compact,
            onManualPedalChange: onManualPedalChange
        )
    }
}
