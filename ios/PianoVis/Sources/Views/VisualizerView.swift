import SwiftUI

struct VisualizerView: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.verticalSizeClass) private var verticalSizeClass

    let song: SongDefinition
    @ObservedObject var appVM: AppViewModel
    let initialSeekBeat: Double?
    let onBack: () -> Void

    @ObservedObject private var engine: PlaybackEngine
    @ObservedObject private var audioEngine = PianoAudioEngine.shared
    @ObservedObject private var orientationManager = OrientationManager.shared

    init(
        song: SongDefinition,
        appVM: AppViewModel,
        initialSeekBeat: Double?,
        engine: PlaybackEngine? = nil,
        onBack: @escaping () -> Void
    ) {
        self.song = song
        self.appVM = appVM
        self.initialSeekBeat = initialSeekBeat
        self.engine = engine ?? appVM.playbackEngine
        self.onBack = onBack
    }

    @State private var manualActiveNotes: Set<Int> = []
    @State private var manualPedal = false
    @State private var hasHandShifts = false
    @State private var showSettings = false
    @State private var showSongInfo = false
    @State private var songInfoUsesFullScreen = false
    @State private var openSongInfoToComposer = false
    @State private var showPlaylist = false
    #if DEBUG
    @State private var currentFps: Int = 60
    @State private var lastLoggedLayoutKey: String = ""
    private let hideDebugFpsBadge = ProcessInfo.processInfo.arguments.contains("-demoHideFPS")
    #endif
    @State private var didBootstrap = false
    @State private var cameraResetNonce: Int = 0
    @State private var cameraAdjusted = false
    @State private var didTeardown = false

    private var language: AppLanguage { appVM.language }
    private var settings: VisualizerSettings { appVM.settings }

    var body: some View {
        GeometryReader { safeProxy in
            let realSafeInsets = safeProxy.safeAreaInsets
            let realBottomSafeInset = realSafeInsets.bottom
            // 在导航容器外读取安全区，避免竖栏改变内容尺寸后反复切换可见性。
            let navigationMetrics = AdaptiveLayoutMetrics(
                size: safeProxy.size,
                safeAreaInsets: realSafeInsets,
                horizontalSizeClass: horizontalSizeClass,
                verticalSizeClass: verticalSizeClass
            )
            let usesDuoRail = navigationMetrics.usesDuoVerticalToolbar
            let hudLeading: CGFloat = usesDuoRail ? realSafeInsets.leading : min(realSafeInsets.leading, 18)
            let hudTrailing: CGFloat = usesDuoRail ? realSafeInsets.trailing : min(realSafeInsets.trailing, 18)
            let sheetLeading: CGFloat = usesDuoRail ? realSafeInsets.leading : max(0, realSafeInsets.leading - 20)
            let sheetTrailing: CGFloat = usesDuoRail ? realSafeInsets.trailing : max(0, realSafeInsets.trailing - 20)
            let overlayLeading: CGFloat = usesDuoRail ? realSafeInsets.leading : min(realSafeInsets.leading, 18)
            let overlayTrailing: CGFloat = usesDuoRail ? realSafeInsets.trailing : min(realSafeInsets.trailing, 18)
            let controlBarLeading: CGFloat = usesDuoRail ? 0 : min(realSafeInsets.leading, 20)
            let controlBarTrailing: CGFloat = usesDuoRail ? 0 : min(realSafeInsets.trailing, 20)

            NavigationStack {
                GeometryReader { geometry in
                    let effectiveTopInset = geometry.safeAreaInsets.top
                    let effectiveBottomInset = max(geometry.safeAreaInsets.bottom, realBottomSafeInset)
                    let fullStageMetrics = AdaptiveLayoutMetrics(
                        size: CGSize(
                            width: geometry.size.width,
                            height: max(1, geometry.size.height - effectiveBottomInset)
                        ),
                        safeAreaInsets: EdgeInsets(
                            top: effectiveTopInset,
                            leading: 0,
                            bottom: effectiveBottomInset,
                            trailing: 0
                        ),
                        horizontalSizeClass: horizontalSizeClass,
                        verticalSizeClass: verticalSizeClass
                    )
                    let hudAndSheetMetrics = AdaptiveLayoutMetrics(
                        size: CGSize(
                            width: max(1, geometry.size.width - hudLeading - hudTrailing),
                            height: max(1, geometry.size.height - effectiveBottomInset)
                        ),
                        safeAreaInsets: EdgeInsets(
                            top: effectiveTopInset,
                            leading: max(geometry.safeAreaInsets.leading, hudLeading),
                            bottom: effectiveBottomInset,
                            trailing: max(geometry.safeAreaInsets.trailing, hudTrailing)
                        ),
                        horizontalSizeClass: horizontalSizeClass,
                        verticalSizeClass: verticalSizeClass
                    )
                    let topHudOcclusion = activeTopHudOcclusion(in: geometry)

                    VStack(spacing: 0) {
                        // 1. Top Concert HUD Bar
                        VisualizerTopHUDView(
                            song: song,
                            appVM: appVM,
                            engine: engine,
                            orientationManager: orientationManager,
                            theme: theme,
                            metrics: hudAndSheetMetrics,
                            railLeading: hudLeading,
                            railTrailing: hudTrailing,
                            topHudOcclusion: topHudOcclusion,
                            usesNativeToolbar: navigationMetrics.usesDuoVerticalToolbar,
                            manualPedal: manualPedal,
                            showSongInfo: showSongInfo,
                            showSettings: showSettings,
                            currentFps: {
                                #if DEBUG
                                currentFps
                                #else
                                60
                                #endif
                            }(),
                            hideDebugFpsBadge: {
                                #if DEBUG
                                hideDebugFpsBadge
                                #else
                                true
                                #endif
                            }(),
                            onBack: {
                                prepareForBack()
                                onBack()
                            },
                            onPresentSongInfo: { toComposer, useFullScreen in
                                presentSongInfo(toComposer: toComposer, useFullScreen: useFullScreen)
                            },
                            onOpenSettings: {
                                showSettings = true
                            }
                        )

                        // 2. Main Concert Stage (.stage-workspace)
                        GeometryReader { stageGeo in
                            let sheetHeight = fullStageMetrics.sheetPaneHeight(forStageHeight: stageGeo.size.height)
                            let stageViewportSize = CGSize(
                                width: stageGeo.size.width,
                                height: max(1, stageGeo.size.height - (settings.mode == .sheet ? sheetHeight : 0))
                            )

                            VStack(spacing: 0) {
                                // Top Sheet Pane (only when mode == .sheet)
                                if settings.mode == .sheet {
                                    sheetPane(
                                        height: sheetHeight,
                                        metrics: hudAndSheetMetrics,
                                        railLeading: sheetLeading,
                                        railTrailing: sheetTrailing
                                    )
                                    .transition(.move(edge: .top).combined(with: .opacity))
                                }

                                // 舞台始终保留，切换显示模式或折叠时的短暂零尺寸不再移除三维视图。
                                ZStack {
                                    PianoStage3DView(
                                        song: song,
                                        engine: engine,
                                        settings: settings,
                                        manualActiveNotes: manualActiveNotes,
                                        manualPedal: manualPedal,
                                        onManualNoteOn: { midi, velocity in
                                            audioEngine.startIfNeeded()
                                            manualActiveNotes.insert(midi)
                                            HapticsManager.softKey(velocity: velocity)
                                            audioEngine.noteOn(midi: midi, velocity: velocity)
                                        },
                                        onManualNoteOff: { midi in
                                            manualActiveNotes.remove(midi)
                                            audioEngine.noteOff(midi: midi)
                                        },
                                        onFpsUpdate: fpsUpdateHandler,
                                        isDarkTheme: appVM.isDarkTheme,
                                        cameraResetNonce: cameraResetNonce,
                                        initialViewportSize: stageViewportSize,
                                        onCameraAdjusted: { adjusted in
                                            if cameraAdjusted != adjusted {
                                                cameraAdjusted = adjusted
                                            }
                                        }
                                    )

                                    VisualizerStageOverlaysView(
                                        song: song,
                                        appVM: appVM,
                                        engine: engine,
                                        theme: theme,
                                        metrics: fullStageMetrics,
                                        railLeading: overlayLeading,
                                        railTrailing: overlayTrailing,
                                        manualActiveNotes: manualActiveNotes,
                                        hasHandShifts: hasHandShifts,
                                        cameraAdjusted: cameraAdjusted,
                                        onResetCamera: resetCameraView
                                    )
                                }
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                                .clipped()
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(stageWorkspaceBackdrop)

                        // 3. Bottom Concert Console Control Bar (with docked frameless brass 3-pedal lyre)
                        ControlBarView(
                            song: song,
                            engine: engine,
                            hudState: engine.hudState,
                            snapshot: engine.snapshot,
                            settings: settings,
                            metrics: fullStageMetrics,
                            language: language,
                            manualPedal: manualPedal,
                            onManualPedalChange: { pressed in
                                manualPedal = pressed
                                engine.setManualPedal(pressed)
                            },
                            onTogglePlay: {
                                appVM.togglePlay()
                            },
                            onRestart: {
                                appVM.restartCurrentTrack()
                            },
                            onToggleLoop: { appVM.togglePracticeLoop() },
                            onSeekBeat: { beat in
                                appVM.seekCurrentTrack(toBeat: beat)
                            },
                            onResetCamera: {
                                resetCameraView()
                            },
                            onUpdateSettings: { patch in
                                appVM.updateSettings(patch)
                            },
                            playlistState: appVM.playlistState,
                            onPrevTrack: {
                                appVM.playlistPrev()
                            },
                            onNextTrack: {
                                appVM.playlistNext(manual: true)
                            },
                            onCyclePlayOrderMode: {
                                appVM.cyclePlayOrderMode()
                            },
                            onOpenPlaylist: {
                                showPlaylist = true
                            },
                            isFavorite: appVM.isFavorite(song.id),
                            showFavoriteButton: !navigationMetrics.usesDuoVerticalToolbar,
                            onToggleFavorite: {
                                appVM.toggleFavorite(song.id)
                            },
                            edgeLeadingInset: controlBarLeading,
                            edgeTrailingInset: controlBarTrailing
                        )
                    }
                    .background(stageWorkspaceBackdrop.ignoresSafeArea())
                    #if DEBUG
                    .onAppear {
                        logLayoutMetricsIfNeeded(fullStageMetrics, geometry: geometry)
                    }
                    .onChange(of: fullStageMetrics) { next in
                        logLayoutMetricsIfNeeded(next, geometry: geometry)
                    }
                    #endif
                }
                .ignoresSafeArea(edges: [.horizontal, .bottom])
                .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
                .applyClearNavigationContainer()
                .navigationBarBackButtonHidden(true)
                .navigationBarTitleDisplayMode(.inline)
                .applyHiddenNavigationBarBackground()
                .applyNativeVerticalToolbarBehavior()
                .toolbar(navigationMetrics.usesDuoVerticalToolbar ? .visible : .hidden, for: .navigationBar)
                .toolbar {
                    if navigationMetrics.usesDuoVerticalToolbar {
                        duoToolbar
                    }
                }
            }
            .background(stageWorkspaceBackdrop.ignoresSafeArea())
        }
        .transaction { $0.animation = nil }
        .statusBarHidden(false)
        .onAppear(perform: bootstrap)
        .task(id: "\(song.id)|\(settings.handMode.rawValue)|\(settings.noteBadgeMode.rawValue)") {
            guard settings.noteBadgeMode == .finger else { hasHandShifts = false; return }
            let notes = HandPlanner.plannedHands(for: song, mode: settings.handMode).displayNotes
            hasHandShifts = HandPositionShift.detect(notes, handMode: settings.handMode).totalCount > 0
        }
        .onDisappear(perform: teardown)
        .onChange(of: engine.snapshot.isPlaying) { playing in
            UIApplication.shared.isIdleTimerDisabled = playing
        }
        .onChange(of: scenePhase) { phase in
            if phase == .background || phase == .inactive {
                releaseAllManualNotes()
            }
        }
        .onChange(of: song.id) { _ in
            releaseAllManualNotes()
            openSongInfoToComposer = false
        }
        .sheet(isPresented: $showSettings) {
            SettingsSheet(
                appVM: appVM,
                audioEngine: audioEngine,
                cameraAdjusted: cameraAdjusted,
                onResetCamera: {
                    resetCameraView()
                }
            )
            .environment(\.pianoTheme, theme)
        }
        .sheet(
            isPresented: Binding(
                get: { showSongInfo && !songInfoUsesFullScreen },
                set: { next in if !next && !songInfoUsesFullScreen { showSongInfo = false } }
            ),
            onDismiss: { openSongInfoToComposer = false }
        ) {
            SongInfoSheet(
                song: song,
                language: language,
                appVM: appVM,
                initialShowComposerSongs: openSongInfoToComposer
            )
            .environment(\.pianoTheme, theme)
        }
        .fullScreenCover(
            isPresented: Binding(
                get: { showSongInfo && songInfoUsesFullScreen },
                set: { next in if !next && songInfoUsesFullScreen { showSongInfo = false } }
            ),
            onDismiss: { openSongInfoToComposer = false }
        ) {
            SongInfoSheet(
                song: song,
                language: language,
                appVM: appVM,
                initialShowComposerSongs: openSongInfoToComposer
            )
            .environment(\.pianoTheme, theme)
        }
        .sheet(isPresented: $showPlaylist) {
            PlaylistSheet(appVM: appVM)
                .environment(\.pianoTheme, theme)
        }
    }

    private var stageWorkspaceBackdrop: Color {
        theme.isDark ? Color(hex: 0x07090D) : Color(hex: 0xE6EAF2)
    }

    private func presentSongInfo(toComposer: Bool = false, useFullScreen: Bool? = nil) {
        if let useFullScreen {
            songInfoUsesFullScreen = useFullScreen
        }
        openSongInfoToComposer = toComposer
        showSongInfo = true
    }

    private func toggleCurrentSongFavorite() {
        appVM.toggleFavorite(song.id)
    }

    @ToolbarContentBuilder
    private var duoToolbar: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            LanguageMenu(appVM: appVM, size: 30)
                .accessibilityIdentifier("duoRail.language")
        }
        .applyVerticalPreferredAxis()

        ToolbarItem(placement: .topBarTrailing) {
            DuoNativeToolbarIconButton(systemImage: "book.closed", accessibilityLabel: language.text("ui.songInfoDrawer.title")) {
                presentSongInfo(useFullScreen: true)
            }
            .accessibilityIdentifier("duoRail.songInfo")
        }
        .applyVerticalPreferredAxis()

        ToolbarItem(placement: .topBarTrailing) {
            let favored = appVM.isFavorite(song.id)
            DuoNativeToolbarIconButton(
                systemImage: favored ? "heart.fill" : "heart",
                accessibilityLabel: favored
                    ? (language.text("ui.home.removeFavorite"))
                    : (language.text("ui.home.addFavorite")),
                activeColor: favored ? theme.rose : nil,
                action: toggleCurrentSongFavorite
            )
            .accessibilityIdentifier("duoRail.favorite")
        }
        .applyVerticalPreferredAxis()

        ToolbarItem(placement: .topBarTrailing) {
            DuoNativeToolbarIconButton(
                systemImage: "backward.end.fill",
                accessibilityLabel: language.text("ui.controlBar.prevTrack"),
                isDisabled: !appVM.playlistState.canStep
            ) {
                appVM.playlistPrev()
            }
            .accessibilityIdentifier("duoRail.previous")
        }
        .applyVerticalPreferredAxis()

        ToolbarItem(placement: .topBarTrailing) {
            DuoNativeToolbarIconButton(
                systemImage: engine.snapshot.isPlaying ? "pause.fill" : "play.fill",
                accessibilityLabel: engine.snapshot.isPlaying
                    ? (language.text("ui.controlBar.pause"))
                    : (language.text("ui.controlBar.play"))
            ) {
                appVM.togglePlay()
            }
            .accessibilityIdentifier("duoRail.playPause")
        }
        .applyVerticalPreferredAxis()

        ToolbarItem(placement: .topBarTrailing) {
            DuoNativeToolbarIconButton(
                systemImage: "forward.end.fill",
                accessibilityLabel: language.text("ui.controlBar.nextTrack"),
                isDisabled: !appVM.playlistState.canStep
            ) {
                appVM.playlistNext(manual: true)
            }
            .accessibilityIdentifier("duoRail.next")
        }
        .applyVerticalPreferredAxis()
    }

    // MARK: - Top Sheet Split Pane (.stage-sheet-pane)

    private func sheetPane(
        height: CGFloat,
        metrics: AdaptiveLayoutMetrics,
        railLeading: CGFloat = 0,
        railTrailing: CGFloat = 0
    ) -> some View {
        let padH: CGFloat = metrics.isCompactWidth ? 8 : 14
        let padTop: CGFloat = metrics.isCompactHeight ? 4 : 8
        let padBottom: CGFloat = metrics.isCompactHeight ? 4 : 6

        return ZStack {
            // Subtle #080b11 surround + top warm gold halo matching web .stage-sheet-pane
            Color(hex: theme.isDark ? 0x080B11 : 0xDCE1EB)
            RadialGradient(
                colors: [
                    Color(hex: 0xD4AF5A, opacity: theme.isDark ? 0.10 : 0.08),
                    Color.clear,
                ],
                center: .top,
                startRadius: 4,
                endRadius: max(180, height * 1.1)
            )

            SheetMusicView(
                song: song,
                engine: engine,
                settings: settings,
                language: language
            ) { beat in
                appVM.seekCurrentTrack(toBeat: beat)
            }
            .padding(.leading, padH + railLeading)
            .padding(.trailing, padH + railTrailing)
            .padding(.top, padTop)
            .padding(.bottom, padBottom)
        }
        .frame(height: height)
        .frame(maxWidth: .infinity)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(Color(hex: 0xD4AF5A, opacity: 0.28))
                .frame(height: 1)
        }
    }

    // MARK: - Top Concert HUD Bar

    private func activeTopHudOcclusion(in geometry: GeometryProxy, maxHudY: CGFloat = 72) -> CGRect? {
        if #available(iOS 27.1, *) {
            let regions = geometry.reservedRegions(kind: .occlusion).filter { region in
                region.isActive
                    && region.frame.width > 4
                    && region.frame.height > 4
                    && region.frame.minY < maxHudY
                    && region.frame.maxY > 0
                    && region.frame.maxX > 2
                    && region.frame.minX < geometry.size.width - 2
            }
            guard let first = regions.first else { return nil }
            return regions.dropFirst().reduce(first.frame) { $0.union($1.frame) }
        }
        return nil
    }

    private func topConcertHUD(
        metrics: AdaptiveLayoutMetrics,
        topHudOcclusion: CGRect? = nil,
        usesNativeToolbar: Bool = false
    ) -> some View {
        let moveModeToggleToLeft: Bool = {
            guard metrics.isHudSingleRow else { return false }
            if let occ = topHudOcclusion {
                return occ.midX >= metrics.size.width * 0.45
            }
            return metrics.isDuoInnerLandscape
        }()
        let localOccMinX = topHudOcclusion.map { $0.minX - metrics.hudLeadingPadding - 6 }
        let localOccMaxX = topHudOcclusion.map { $0.maxX - metrics.hudLeadingPadding + 6 }

        return VStack(spacing: metrics.isHudSingleRow ? 0 : 4.5) {
            if metrics.isHudSingleRow {
                let rowSpacing: CGFloat = metrics.isTightSingleRowHud
                    ? (metrics.size.width < 680 ? 5 : 6)
                    : 9
                TopHudCameraAvoidanceLayout(
                    spacing: rowSpacing,
                    occlusionMinX: localOccMinX,
                    occlusionMaxX: localOccMaxX
                ) {
                    hudLeftCluster(metrics: metrics, includeModeToggle: moveModeToggleToLeft, usesNativeToolbar: usesNativeToolbar)
                    hudBadgesScrollStrip(
                        metrics: metrics,
                        compact: metrics.isCompactHeight || metrics.size.width < 680
                    )
                    .frame(maxWidth: .infinity)
                    hudRightClusterFull(metrics: metrics, includeModeToggle: !moveModeToggleToLeft)
                }
            } else {
                let row1IconSize: CGFloat = metrics.isDuoInnerExpanded ? 34 : 28
                let row2IconSize: CGFloat = metrics.isDuoInnerExpanded ? 34 : 26
                // Row 1: Back, Title+Composer, Info, Mode Switcher, Orientation Lock, Settings
                HStack(spacing: 6) {
                    hudLeftCluster(metrics: metrics, usesNativeToolbar: usesNativeToolbar)
                    Spacer(minLength: 4)
                    modeToggleSegmented(compact: true, tall: metrics.isDuoInnerExpanded)
                    orientationLockButton(size: row1IconSize)
                    settingsButton(size: row1IconSize)
                }

                // Row 2: Scrollable music theory badges + pinned Debug FPS, language menu, theme
                HStack(spacing: 6) {
                    hudBadgesScrollStrip(metrics: metrics, compact: true)
                        .frame(maxWidth: .infinity)
                    #if DEBUG
                    if !hideDebugFpsBadge {
                        fpsBadge(compact: true)
                    }
                    #endif
                    langToggleButton(size: row2IconSize)
                    themeToggleButton(size: row2IconSize)
                }
            }
        }
        .padding(.leading, metrics.hudLeadingPadding)
        .padding(.trailing, metrics.hudTrailingPadding)
        .padding(.top, metrics.hudTopPadding)
        .padding(.bottom, metrics.hudVerticalPadding)
        .background(hudBackground)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(theme.borderHairline)
                .frame(height: 1)
        }
    }

    private var hudBackground: some View {
        LinearGradient(
            colors: theme.isDark
                ? [Color(red: 12 / 255, green: 15 / 255, blue: 22 / 255, opacity: 0.97),
                   Color(red: 10 / 255, green: 12 / 255, blue: 18 / 255, opacity: 0.95)]
                : [Color(hex: 0xFCF9F2, opacity: 0.97), Color(hex: 0xF3ECE0, opacity: 0.96)],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea(edges: .top)
    }

    private func hudLeftCluster(
        metrics: AdaptiveLayoutMetrics,
        includeModeToggle: Bool = false,
        usesNativeToolbar: Bool = false
    ) -> some View {
        let ultraTight = metrics.isHudSingleRow && metrics.size.width < 680
        let tight = metrics.isCompactHeight || metrics.isTightSingleRowHud
        let iconSize: CGFloat = metrics.isCompactHeight
            ? 27
            : (metrics.isDuoInnerExpanded ? 34 : (metrics.isTightSingleRowHud ? 28 : 31))
        let backVisualWidth: CGFloat
        let backVisualHeight: CGFloat
        let backHitWidth: CGFloat
        let backHitHeight: CGFloat
        let backChevronSize: CGFloat
        if metrics.isWide {
            backVisualWidth = 44
            backVisualHeight = 42
            backHitWidth = 44
            backHitHeight = 44
            backChevronSize = metrics.showBackButtonLabel ? 15.5 : 16.5
        } else if metrics.isCompactHeight {
            backVisualWidth = 38
            backVisualHeight = 32
            backHitWidth = 44
            backHitHeight = 40
            backChevronSize = 15
        } else {
            backVisualWidth = 44
            backVisualHeight = 40
            backHitWidth = 44
            backHitHeight = 44
            backChevronSize = 16.5
        }
        let infoCornerRadius: CGFloat = iconSize >= 34 ? 9 : 8
        let titleMaxWidth: CGFloat
        if metrics.isWide {
            titleMaxWidth = 230
        } else if ultraTight {
            titleMaxWidth = metrics.size.width < 630 ? 84 : 98
        } else if metrics.isTightSingleRowHud {
            titleMaxWidth = 108
        } else if metrics.isHudSingleRow {
            titleMaxWidth = 150
        } else {
            titleMaxWidth = .infinity
        }

        return HStack(spacing: ultraTight ? 5 : (metrics.isCompactWidth || metrics.isTightSingleRowHud ? 6 : 8)) {
            // Finger-sized concentric rounded Back button calibrated for 460 PPI & HIG 44pt target
            Button {
                HapticsManager.light()
                prepareForBack()
                onBack()
            } label: {
                HStack(spacing: 5) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: backChevronSize, weight: .bold))
                    if metrics.showBackButtonLabel {
                        Text(language.text("ui.visualizer.backToLibrary"))
                            .font(.system(size: 13, weight: .semibold))
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
                .foregroundColor(theme.textPrimary)
                .padding(.horizontal, metrics.showBackButtonLabel ? 13 : 0)
                .frame(minWidth: backVisualWidth, minHeight: backVisualHeight)
                .frame(width: metrics.showBackButtonLabel ? nil : backVisualWidth, height: backVisualHeight)
                .background(
                    Capsule()
                        .fill(theme.surfaceHover.opacity(theme.isDark ? 0.90 : 0.92))
                )
                .overlay(
                    Capsule()
                        .strokeBorder(
                            theme.isDark ? Color.white.opacity(0.18) : Color.black.opacity(0.14),
                            lineWidth: 1
                        )
                )
                .frame(minWidth: backHitWidth, minHeight: backHitHeight)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(language.text("ui.visualizer.backToLibrary"))

            // Title + Composer (hugs natural width up to titleMaxWidth on single-row HUDs)
            Group {
                if metrics.isHudSingleRow {
                    MaxWidthHuggingLayout(maxWidth: titleMaxWidth) {
                        hudTitleStack(metrics: metrics, useFullScreen: usesNativeToolbar)
                    }
                } else {
                    hudTitleStack(metrics: metrics, useFullScreen: usesNativeToolbar)
                        .frame(maxWidth: titleMaxWidth, alignment: .leading)
                }
            }
            .layoutPriority(1)

            if !usesNativeToolbar {
                // Song Info button
                Button {
                    HapticsManager.selection()
                    presentSongInfo(useFullScreen: false)
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "book.closed")
                            .font(.system(size: iconSize >= 34 ? 14 : 12, weight: .semibold))
                        if metrics.showInfoButtonLabel {
                            Text(language.text("ui.visualizer.songInfo"))
                                .font(.system(size: 11.5, weight: .semibold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                    .foregroundColor(showSongInfo ? theme.goldBright : theme.gold)
                    .padding(.horizontal, metrics.showInfoButtonLabel ? 9 : 0)
                    .frame(minWidth: iconSize, minHeight: iconSize)
                    .background(
                        RoundedRectangle(cornerRadius: infoCornerRadius, style: .continuous)
                            .fill(showSongInfo ? theme.goldSoft : theme.surfaceHover.opacity(0.75))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: infoCornerRadius, style: .continuous)
                            .strokeBorder(showSongInfo ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(language.text("ui.songInfoDrawer.title"))
            }

            if includeModeToggle {
                modeToggleSegmented(compact: tight, tall: metrics.isDuoInnerExpanded)
            }
        }
    }

    private func hudTitleStack(metrics: AdaptiveLayoutMetrics, useFullScreen: Bool) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(song.meta.displayTitle(language: language))
                .accessibilityIdentifier("playingTrack.\(song.id)")
                .font(.system(size: metrics.isCompactHeight ? 13 : (metrics.isTightSingleRowHud ? 13.5 : 14.5), weight: .bold))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .truncationMode(.tail)

            Button {
                presentSongInfo(toComposer: true, useFullScreen: useFullScreen)
            } label: {
                Text(song.meta.displayComposer(language: language))
                    .font(.system(size: metrics.isCompactHeight ? 10 : 10.5, weight: .medium))
                    .foregroundColor(theme.textMuted)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel((language.text("native.composerPrefix")) + song.meta.displayComposer(language: language))
            .accessibilityIdentifier("playingComposer")
        }
    }

    private func hudBadgesScrollStrip(metrics: AdaptiveLayoutMetrics, compact: Bool) -> some View {
        let snapshot = engine.snapshot
        let measureInfo = MusicTheory.beatToMeasureInfo(
            beat: snapshot.currentBeat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let keyLabel = MusicTheory.keySignatureLabel(song.meta.keySignature, language: language)
        let tsLabel = "\(measureInfo.timeSignature.numerator)/\(measureInfo.timeSignature.denominator)"
        let bpmValue = Int(snapshot.effectiveBpm.rounded())
        let showTempoMarking = metrics.isWide
        let tempoMarking = showTempoMarking
            ? MusicTheory.tempoMarkingLabel(song.meta.tempoMarking, language: language)
            : ""
        let tightSingleRow = metrics.isTightSingleRowHud && !compact
        let hidePrefixes = compact || tightSingleRow
        let badgeHeight: CGFloat = compact ? 23 : (tightSingleRow ? 24 : 26)
        let fontSize: CGFloat = compact ? 10 : (tightSingleRow ? 10.5 : 11.5)
        let badgeHorizontalPad: CGFloat = compact ? 5.5 : (tightSingleRow ? 6 : 8)

        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: compact ? 3.5 : (tightSingleRow ? 4 : 5)) {
                // 1. Key signature
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: 3) {
                        if !hidePrefixes {
                            Text(language.text("ui.home.keyLabel"))
                                .foregroundColor(theme.textMuted)
                        }
                        Text(keyLabel)
                            .fontWeight(.semibold)
                            .foregroundColor(theme.textPrimary)
                    }
                    .font(.system(size: fontSize))
                }

                // 2. Time signature
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: 3) {
                        if !hidePrefixes {
                            Text(language.text("ui.visualizer.timeShort"))
                                .foregroundColor(theme.textMuted)
                        }
                        Text(tsLabel)
                            .font(PianoFont.mono(fontSize, weight: .semibold))
                            .foregroundColor(theme.textPrimary)
                    }
                    .font(.system(size: fontSize))
                }

                // 3. BPM (+ Tempo marking on wide screens so nothing clips mid-word)
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: tightSingleRow ? 2 : 3) {
                        Text("\(bpmValue)")
                            .font(PianoFont.mono(fontSize, weight: .bold))
                            .foregroundColor(theme.textPrimary)
                        Text("BPM")
                            .font(.system(size: fontSize - 0.5, weight: .medium))
                            .foregroundColor(theme.textMuted)
                        if !tempoMarking.isEmpty {
                            Text("· \(tempoMarking)")
                                .font(.system(size: fontSize - 0.5, weight: .medium))
                                .foregroundColor(theme.textSecondary)
                                .lineLimit(1)
                        }
                    }
                }

                // 4–6. Live measure/beat, dynamic marking & sustain pedal indicator (isolated leaf view)
                HudLiveMetricsBadgesView(
                    hudState: engine.hudState,
                    isPickup: measureInfo.isPickup,
                    beatsPerMeasure: measureInfo.beatsPerMeasure,
                    showPedal: settings.showPedal,
                    manualPedal: manualPedal,
                    language: language,
                    hidePrefixes: hidePrefixes,
                    badgeHeight: badgeHeight,
                    fontSize: fontSize,
                    badgeHorizontalPad: badgeHorizontalPad,
                    spacing: compact ? 3.5 : (tightSingleRow ? 4 : 5)
                )
            }
            .padding(.vertical, 1)
            .padding(.trailing, 14)
        }
        .mask(
            HStack(spacing: 0) {
                Color.black
                LinearGradient(
                    colors: [Color.black, Color.black.opacity(0.0)],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(width: 16)
            }
        )
        .clipped()
    }

    private func hudBadge<Content: View>(
        height: CGFloat,
        horizontalPadding: CGFloat = 8,
        fill: Color? = nil,
        border: Color? = nil,
        @ViewBuilder content: () -> Content
    ) -> some View {
        content()
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, horizontalPadding)
            .frame(height: height)
            .background(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .fill(fill ?? theme.surfaceHover.opacity(0.65))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .strokeBorder(border ?? theme.borderHairline, lineWidth: 0.8)
            )
    }

    private func dynamicBadgeStyle(_ dynamic: DynamicMarking) -> (fg: Color, bg: Color, border: Color) {
        switch dynamic {
        case .pp, .p:
            return (
                theme.leftHandBright,
                Color(hex: 0x38BDF8, opacity: theme.isDark ? 0.11 : 0.14),
                Color(hex: 0x38BDF8, opacity: 0.30)
            )
        case .mp, .mf:
            return (
                theme.textPrimary,
                theme.surfaceHover.opacity(0.75),
                theme.borderHairline
            )
        case .f, .ff:
            return (
                theme.rightHandBright,
                Color(hex: 0xF59E0B, opacity: theme.isDark ? 0.15 : 0.16),
                Color(hex: 0xF59E0B, opacity: 0.38)
            )
        }
    }

    private func hudRightClusterFull(metrics: AdaptiveLayoutMetrics, includeModeToggle: Bool = true) -> some View {
        let ultraTight = metrics.isHudSingleRow && metrics.size.width < 680
        let tight = metrics.isCompactHeight || metrics.isTightSingleRowHud
        let iconSize: CGFloat = metrics.isCompactHeight
            ? 27
            : (metrics.isDuoInnerExpanded ? 34 : (metrics.isTightSingleRowHud ? 28 : 31))

        return HStack(spacing: ultraTight ? 3.5 : (tight ? 4 : 6)) {
            if includeModeToggle {
                modeToggleSegmented(compact: tight, tall: metrics.isDuoInnerExpanded)
            }
            #if DEBUG
            if !hideDebugFpsBadge {
                fpsBadge(compact: tight)
            }
            #endif
            langToggleButton(size: iconSize)
            themeToggleButton(size: iconSize)
            orientationLockButton(size: iconSize)
            settingsButton(size: iconSize)
        }
    }

    private func modeToggleSegmented(compact: Bool, tall: Bool = false) -> some View {
        HStack(spacing: 2) {
            modeTabButton(
                mode: .waterfall,
                icon: "square.stack.3d.up.fill",
                label: language.text("ui.visualizer.modeWaterfall"),
                compact: compact,
                tall: tall
            )
            modeTabButton(
                mode: .sheet,
                icon: "music.note.list",
                label: language.text("ui.visualizer.modeSheet"),
                compact: compact,
                tall: tall
            )
        }
        .padding(2.5)
        .background(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(theme.isDark ? Color.black.opacity(0.42) : Color.black.opacity(0.06))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.8)
        )
        .fixedSize(horizontal: true, vertical: false)
    }

    private func modeTabButton(mode: VisualMode, icon: String, label: String, compact: Bool, tall: Bool = false) -> some View {
        let selected = settings.mode == mode
        let tabHeight: CGFloat = compact ? (tall ? 27 : 23) : 25
        return Button {
            HapticsManager.selection()
            withAnimation(.easeInOut(duration: 0.22)) {
                appVM.updateSettings { $0.mode = mode }
            }
        } label: {
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: compact ? 10 : 11, weight: .semibold))
                Text(label)
                    .font(.system(size: compact ? 11 : 11.5, weight: .semibold))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(selected ? Color(hex: 0x0A0C12) : theme.textSecondary)
            .padding(.horizontal, compact ? 6.5 : 9)
            .frame(height: tabHeight)
            .fixedSize(horizontal: true, vertical: false)
            .background(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .fill(selected ? PianoTheme.dark.goldBright : Color.clear)
            )
        }
        .buttonStyle(.plain)
    }

    #if DEBUG
    private var fpsUpdateHandler: ((Int) -> Void)? {
        { fps in
            if abs(fps - currentFps) >= 2 {
                currentFps = fps
            }
        }
    }

    private func fpsBadge(compact: Bool) -> some View {
        let color: Color = currentFps >= 50 ? theme.emerald : (currentFps >= 30 ? theme.goldBright : theme.rose)
        return Text("\(currentFps) FPS")
            .font(PianoFont.mono(compact ? 9.5 : 10, weight: .bold))
            .foregroundColor(color)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, compact ? 5.5 : 6.5)
            .frame(height: compact ? 24 : 28)
            .background(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .fill(theme.surfaceHover.opacity(0.75))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 0.8)
            )
    }

    private func logLayoutMetricsIfNeeded(_ metrics: AdaptiveLayoutMetrics, geometry: GeometryProxy) {
        let hClass = metrics.horizontalSizeClass == .regular
            ? "regular"
            : (metrics.horizontalSizeClass == .compact ? "compact" : "nil")
        let vClass = metrics.verticalSizeClass == .regular
            ? "regular"
            : (metrics.verticalSizeClass == .compact ? "compact" : "nil")
        var occSummary = "none"
        var divSummary = "none"
        var winOccSummary = "none"
        if #available(iOS 27.1, *) {
            let occs = geometry.reservedRegions(kind: .occlusion, options: [.includeInactive])
            if !occs.isEmpty {
                occSummary = occs.map { r in
                    String(
                        format: "[active=%@ f=(%.2f,%.2f,%.2f,%.2f) m=(t=%.2f,l=%.2f,b=%.2f,r=%.2f)]",
                        r.isActive ? "Y" : "N",
                        r.frame.origin.x, r.frame.origin.y, r.frame.size.width, r.frame.size.height,
                        r.margins.top, r.margins.leading, r.margins.bottom, r.margins.trailing
                    )
                }.joined(separator: ",")
            }
            let divs = geometry.reservedRegions(kind: .division, options: [.includeInactive])
            if !divs.isEmpty {
                divSummary = divs.map { r in
                    String(
                        format: "[active=%@ f=(%.2f,%.2f,%.2f,%.2f) m=(t=%.2f,l=%.2f,b=%.2f,r=%.2f)]",
                        r.isActive ? "Y" : "N",
                        r.frame.origin.x, r.frame.origin.y, r.frame.size.width, r.frame.size.height,
                        r.margins.top, r.margins.leading, r.margins.bottom, r.margins.trailing
                    )
                }.joined(separator: ",")
            }
            if let window = UIApplication.shared.connectedScenes
                .compactMap({ $0 as? UIWindowScene })
                .flatMap({ $0.windows })
                .first(where: { $0.isKeyWindow }) {
                let wOccs = window.reservedRegions(kind: .occlusion, options: [.includeInactive])
                if !wOccs.isEmpty {
                    winOccSummary = wOccs.map { r in
                        String(
                            format: "[active=%@ f=(%.2f,%.2f,%.2f,%.2f) m=(t=%.2f,l=%.2f,b=%.2f,r=%.2f)]",
                            r.isActive ? "Y" : "N",
                            r.frame.origin.x, r.frame.origin.y, r.frame.size.width, r.frame.size.height,
                            r.margins.top, r.margins.left, r.margins.bottom, r.margins.right
                        )
                    }.joined(separator: ",")
                }
            }
        }
        let key = String(
            format: "%.1fx%.1f|%.1f,%.1f,%.1f,%.1f|%@|%@|%@",
            metrics.size.width,
            metrics.size.height,
            metrics.safeAreaInsets.top,
            metrics.safeAreaInsets.leading,
            metrics.safeAreaInsets.bottom,
            metrics.safeAreaInsets.trailing,
            hClass,
            vClass,
            occSummary
        )
        guard key != lastLoggedLayoutKey else { return }
        lastLoggedLayoutKey = key
        NSLog(
            "PIANOVIS_LAYOUT size=%.1fx%.1f full=%.1fx%.1f safe=(t=%.1f,l=%.1f,b=%.1f,r=%.1f) sc=(h=%@,v=%@) class=%@ duoExpanded=%@ singleRow=%@ twoRow=%@ hudTop=%.1f hudH=(%.1f,%.1f) ctrlPad=(t=%.1f,b=%.1f,l=%.1f,r=%.1f)",
            metrics.size.width,
            metrics.size.height,
            metrics.fullBoundsWidth,
            metrics.fullBoundsHeight,
            metrics.safeAreaInsets.top,
            metrics.safeAreaInsets.leading,
            metrics.safeAreaInsets.bottom,
            metrics.safeAreaInsets.trailing,
            hClass,
            vClass,
            metrics.layoutClass.rawValue,
            metrics.isDuoInnerExpanded ? "true" : "false",
            metrics.isWideSingleRowConsole ? "true" : "false",
            metrics.isExpandedTwoRowConsole ? "true" : "false",
            metrics.hudTopPadding,
            metrics.hudLeadingPadding,
            metrics.hudTrailingPadding,
            metrics.controlBarTopPadding,
            metrics.controlBarBottomPadding,
            metrics.controlBarLeadingPadding,
            metrics.controlBarTrailingPadding
        )
        NSLog(
            "PIANOVIS_RESERVED occ=%@ div=%@ winOcc=%@ geoSize=%.1fx%.1f geoSafe=(t=%.1f,l=%.1f,b=%.1f,r=%.1f)",
            occSummary,
            divSummary,
            winOccSummary,
            geometry.size.width,
            geometry.size.height,
            geometry.safeAreaInsets.top,
            geometry.safeAreaInsets.leading,
            geometry.safeAreaInsets.bottom,
            geometry.safeAreaInsets.trailing
        )
    }
    #else
    private var fpsUpdateHandler: ((Int) -> Void)? {
        nil
    }
    #endif

    private func langToggleButton(size: CGFloat) -> some View {
        LanguageMenu(appVM: appVM, size: size)
    }

    private func themeToggleButton(size: CGFloat) -> some View {
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button {
            appVM.toggleTheme()
        } label: {
            Image(systemName: appVM.isDarkTheme ? "sun.max.fill" : "moon.stars.fill")
                .font(.system(size: size >= 34 ? 14.5 : 12.5, weight: .semibold))
                .foregroundColor(theme.goldBright)
                .frame(width: size, height: size)
                .background(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .fill(theme.surfaceHover.opacity(0.75))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("native.toggleTheme"))
        .accessibilityIdentifier("player.toggleTheme")
    }

    private func orientationLockButton(size: CGFloat) -> some View {
        let isLandscape = orientationManager.isCurrentlyLandscape || orientationManager.mode == .landscape
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button {
            HapticsManager.selection()
            orientationManager.toggleOrientation()
        } label: {
            Image(systemName: isLandscape ? "lock.rotation" : "rectangle.landscape.rotate")
                .font(.system(size: size >= 34 ? 14.5 : 12.5, weight: .semibold))
                .foregroundColor(isLandscape ? theme.goldBright : theme.textSecondary)
                .frame(width: size, height: size)
                .background(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .fill(isLandscape ? theme.goldSoft : theme.surfaceHover.opacity(0.75))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(isLandscape ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("native.toggleOrientation"))
    }

    private func settingsButton(size: CGFloat) -> some View {
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button {
            HapticsManager.selection()
            showSettings = true
        } label: {
            Image(systemName: "gearshape.fill")
                .font(.system(size: size >= 34 ? 15 : 13, weight: .semibold))
                .foregroundColor(showSettings ? theme.goldBright : theme.textPrimary)
                .frame(width: size, height: size)
                .background(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .fill(showSettings ? theme.goldSoft : theme.surfaceHover.opacity(0.75))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(showSettings ? theme.borderGold : theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.visualizer.settings"))
    }

    // MARK: - Stage Overlay Stacks (Matching Web VisualizerPage.tsx)

    @ViewBuilder
    private func stageOverlays(metrics: AdaptiveLayoutMetrics) -> some View {
        let showWaterfallHUD = settings.mode == .waterfall
        let showSolfegeRibbon = showWaterfallHUD && settings.showLyricsBar && !engine.leadMelodyNotes.isEmpty

        if metrics.stageOverlayUsesSeparateRows {
            // Narrow portrait layout: stack top-left controls + centered solfege cleanly so they never overlap
            VStack(alignment: .leading, spacing: 7) {
                HStack(alignment: .top, spacing: 8) {
                    stageTopLeftStack(showWaterfallHUD: showWaterfallHUD, compact: true)
                    Spacer(minLength: 4)
                    if cameraAdjusted {
                        resetCameraPillButton
                    }
                }
                if showSolfegeRibbon {
                    HStack {
                        Spacer(minLength: 0)
                        solfegeRibbonView(compact: true)
                        Spacer(minLength: 0)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 10)
            .padding(.top, 8)
        } else {
            // Wide / Expanded / Landscape layout: exact web positioning pinned to TOP of 3D stage
            let ribbonCompact = metrics.isCompactHeight || metrics.size.width < 840
            ZStack(alignment: .top) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 7) {
                        stageTopLeftStack(showWaterfallHUD: showWaterfallHUD, compact: metrics.isCompactHeight)
                        if cameraAdjusted {
                            resetCameraPillButton
                        }
                    }
                    Spacer(minLength: 0)
                }

                if showSolfegeRibbon {
                    solfegeRibbonView(compact: ribbonCompact)
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, metrics.isCompactHeight ? 8 : 12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    @ViewBuilder
    private func stageTopLeftStack(showWaterfallHUD: Bool, compact: Bool) -> some View {
        if showWaterfallHUD {
            VStack(alignment: .leading, spacing: compact ? 5 : 6) {
                HStack(spacing: compact ? 8 : 11) {
                    legendItem(color: theme.leftHand, label: language.text("ui.common.leftHand"), compact: compact)
                    legendItem(color: theme.rightHand, label: language.text("ui.common.rightHand"), compact: compact)
                    if settings.noteBadgeMode == .finger && hasHandShifts {
                        legendItem(color: Color(hex: theme.isDark ? 0x2DD4BF : 0x0F766E),
                                   label: language.text("ui.common.handShift"), compact: compact, ring: true)
                    }
                }

                if settings.showDynamics {
                    liveVelocityMeter(compact: compact)
                }
            }
            .padding(.horizontal, compact ? 9 : 11)
            .padding(.vertical, compact ? 6 : 8)
            .background(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .fill(theme.isDark ? Color(hex: 0x090C12, opacity: 0.84) : Color(hex: 0xFAF7F0, opacity: 0.90))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 0.8)
            )
            .shadow(color: Color.black.opacity(theme.isDark ? 0.34 : 0.08), radius: 8, y: 3)
            .allowsHitTesting(false)
        }
    }

    private func legendItem(color: Color, label: String, compact: Bool, ring: Bool = false) -> some View {
        HStack(spacing: 4) {
            if ring {
                Circle().strokeBorder(color, lineWidth: 1.5).frame(width: 9, height: 9)
            } else {
                Circle()
                    .fill(color)
                    .frame(width: compact ? 6 : 7, height: compact ? 6 : 7)
                    .shadow(color: color.opacity(0.6), radius: 3)
            }
            Text(label)
                .font(.system(size: compact ? 10 : 11, weight: .medium))
                .foregroundColor(theme.textSecondary)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
    }

    private func liveVelocityMeter(compact: Bool) -> some View {
        TimelineView(.animation(minimumInterval: 1.0 / 6.0, paused: !engine.snapshot.isPlaying && manualActiveNotes.isEmpty)) { _ in
            let maxVel = engine.liveState.activeNotes.reduce(0.0) { max($0, $1.velocity) }
            let clamped = CGFloat(min(1.0, max(0.0, maxVel)))

            HStack(spacing: 6) {
                Text(language.text("ui.visualizer.velocityLabel"))
                    .font(.system(size: compact ? 9.5 : 10.5, weight: .medium))
                    .foregroundColor(theme.textMuted)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule()
                            .fill(theme.isDark ? Color.white.opacity(0.10) : Color.black.opacity(0.09))
                        Capsule()
                            .fill(
                                LinearGradient(
                                    colors: [theme.leftHand, theme.goldBright, theme.rightHand],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: max(0, geo.size.width * clamped))
                    }
                }
                .frame(width: compact ? 76 : 96, height: 5)
            }
        }
    }

    private var resetCameraPillButton: some View {
        Button {
            HapticsManager.selection()
            resetCameraView()
        } label: {
            HStack(spacing: 5) {
                Image(systemName: "arrow.counterclockwise")
                    .font(.system(size: 11, weight: .bold))
                Text(language.text("ui.common.resetView"))
                    .font(.system(size: 11, weight: .semibold))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(theme.isDark ? Color(hex: 0xF3DFA2) : Color(hex: 0x8C6615))
            .padding(.horizontal, 10)
            .frame(height: 28)
            .background(
                Capsule()
                    .fill(theme.isDark ? Color(hex: 0x0C1018, opacity: 0.90) : Color(hex: 0xFAF6EE, opacity: 0.94))
            )
            .overlay(
                Capsule()
                    .strokeBorder(Color(hex: 0xD4AF5A, opacity: 0.48), lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(theme.isDark ? 0.36 : 0.10), radius: 8, y: 3)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.common.resetView"))
    }

    private func solfegeRibbonView(compact: Bool) -> some View {
        SolfegeRibbonView(
            song: song,
            engine: engine,
            leadMelodyNotes: engine.leadMelodyNotes,
            solfegeSystem: settings.solfegeSystem,
            isPlaying: engine.snapshot.isPlaying,
            language: language,
            compact: compact,
            onChangeSolfegeSystem: { system in
                appVM.updateSettings { $0.solfegeSystem = system }
            },
            onHideBar: {
                withAnimation(.easeOut(duration: 0.18)) {
                    appVM.updateSettings { $0.showLyricsBar = false }
                }
            }
        )
    }

    // MARK: - Lifecycle

    private func resetCameraView() {
        cameraResetNonce += 1
        cameraAdjusted = false
    }

    private func bootstrap() {
        guard !didBootstrap else { return }
        didBootstrap = true

        audioEngine.startIfNeeded()
        audioEngine.setVolume(settings.volume)
        audioEngine.setVocalSolfege(mode: settings.vocalSolfegeMode, volume: settings.vocalSolfegeVolume)

        if engine.liveState.songId != song.id {
            engine.loadSong(song)
            engine.applySettings(settings)
            if let seekBeat = initialSeekBeat {
                engine.seek(toBeat: max(0, min(seekBeat, song.score.totalBeats)))
                engine.pause()
            }
        }

        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-demoOpenSettings") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
                showSettings = true
            }
        }
        if ProcessInfo.processInfo.arguments.contains("-demoOpenPlaylist") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) {
                showPlaylist = true
            }
        }
        if ProcessInfo.processInfo.arguments.contains("-demoAuditTransition") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) {
                guard !didTeardown else { return }
                print("[TRANSITION_AUDIT] event=backTriggered beat=\(String(format: "%.3f", engine.snapshot.currentBeat))")
                fflush(stdout)
                prepareForBack()
                onBack()
            }
        }
        #endif
    }

    private func prepareForBack() {
        appVM.prepareForBack()
        releaseAllManualNotes()
    }

    private func teardown() {
        guard !didTeardown else { return }
        didTeardown = true
        UIApplication.shared.isIdleTimerDisabled = false
        releaseAllManualNotes()
        if appVM.selectedSong == nil {
            engine.stop()
        }
        orientationManager.resetToAutoIfNeeded()
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-demoAuditTransition") {
            print("[TRANSITION_AUDIT] event=teardownCompleted")
            fflush(stdout)
        }
        #endif
    }

    private func releaseAllManualNotes() {
        for midi in manualActiveNotes {
            audioEngine.noteOff(midi: midi)
        }
        manualActiveNotes.removeAll()
        if manualPedal {
            manualPedal = false
            engine.setManualPedal(false)
        }
    }
}

private struct TopHudCameraAvoidanceLayout: Layout {
    let spacing: CGFloat
    let occlusionMinX: CGFloat?
    let occlusionMaxX: CGFloat?

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard subviews.count == 3 else {
            return .zero
        }
        let leftSize = subviews[0].sizeThatFits(.unspecified)
        let badgesSize = subviews[1].sizeThatFits(
            ProposedViewSize(width: nil, height: proposal.height)
        )
        let rightSize = subviews[2].sizeThatFits(.unspecified)
        let height = max(leftSize.height, badgesSize.height, rightSize.height)
        let width = proposal.width ?? (leftSize.width + rightSize.width + spacing * 2)
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard subviews.count == 3 else { return }
        let leftView = subviews[0]
        let badgesView = subviews[1]
        let rightView = subviews[2]

        let leftSize = leftView.sizeThatFits(.unspecified)
        let rightSize = rightView.sizeThatFits(.unspecified)
        let badgesIdealHeight = badgesView.sizeThatFits(
            ProposedViewSize(width: nil, height: bounds.height)
        ).height

        func centerY(for height: CGFloat) -> CGFloat {
            bounds.minY + (bounds.height - height) * 0.5
        }

        let leftX: CGFloat
        let rightX: CGFloat
        let badgesStart: CGFloat
        let badgesEnd: CGFloat

        if let rawMin = occlusionMinX, let rawMax = occlusionMaxX {
            let occMin = max(0, min(bounds.width, rawMin))
            let occMax = max(occMin, min(bounds.width, rawMax))
            let occMid = (occMin + occMax) * 0.5

            if occMid >= bounds.width * 0.45 {
                leftX = 0
                if occMax <= bounds.width - rightSize.width {
                    rightX = bounds.width - rightSize.width
                    badgesEnd = min(occMin, rightX) - spacing
                } else {
                    rightX = max(leftSize.width + spacing, occMin - rightSize.width)
                    badgesEnd = rightX - spacing
                }
                badgesStart = leftSize.width + spacing
            } else {
                rightX = bounds.width - rightSize.width
                if leftSize.width <= occMin {
                    leftX = 0
                    badgesStart = occMax + spacing
                } else {
                    leftX = occMax
                    badgesStart = occMax + leftSize.width + spacing
                }
                badgesEnd = rightX - spacing
            }
        } else {
            leftX = 0
            rightX = max(0, bounds.width - rightSize.width)
            badgesStart = leftSize.width + spacing
            badgesEnd = rightX - spacing
        }

        let badgesWidth = max(0, badgesEnd - badgesStart)

        leftView.place(
            at: CGPoint(x: bounds.minX + leftX, y: centerY(for: leftSize.height)),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: leftSize.width, height: leftSize.height)
        )
        badgesView.place(
            at: CGPoint(x: bounds.minX + badgesStart, y: centerY(for: badgesIdealHeight)),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: badgesWidth, height: badgesIdealHeight)
        )
        rightView.place(
            at: CGPoint(x: bounds.minX + rightX, y: centerY(for: rightSize.height)),
            anchor: .topLeading,
            proposal: ProposedViewSize(width: rightSize.width, height: rightSize.height)
        )
    }
}

private struct HudLiveMetricsBadgesView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var hudState: PlaybackHudState

    let isPickup: Bool
    let beatsPerMeasure: Double
    let showPedal: Bool
    let manualPedal: Bool
    let language: AppLanguage
    let hidePrefixes: Bool
    let badgeHeight: CGFloat
    let fontSize: CGFloat
    let badgeHorizontalPad: CGFloat
    let spacing: CGFloat

    var body: some View {
        let beatNum = Int(floor(hudState.currentBeatInMeasure)) + 1
        let beatDen = max(1, Int(ceil(beatsPerMeasure)))
        let measureText: String
        if isPickup {
            measureText = language.text("native.pickupBeat", ["p0": String(beatNum), "p1": String(beatDen)])
        } else if hidePrefixes {
            measureText = language.text("native.compactMeasureBeat", ["p0": String(hudState.currentMeasure), "p1": String(beatNum), "p2": String(beatDen)])
        } else {
            measureText = language.text("native.measureBeat", ["p0": String(hudState.currentMeasure), "p1": String(beatNum), "p2": String(beatDen)])
        }
        let dynamicText = hidePrefixes
            ? hudState.currentDynamic.rawValue
            : MusicTheory.dynamicLabel(hudState.currentDynamic, language: language)
        let pedalOn = hudState.pedalActive || manualPedal
        let dynStyle = style(for: hudState.currentDynamic)

        return HStack(spacing: spacing) {
            badgePill(
                fill: Color(hex: 0xD4AF5A, opacity: theme.isDark ? 0.11 : 0.14),
                border: Color(hex: 0xD4AF5A, opacity: 0.28)
            ) {
                Text(measureText)
                    .font(PianoFont.mono(fontSize - 0.5, weight: .semibold))
                    .foregroundColor(theme.isDark ? Color(hex: 0xF3DFA2) : Color(hex: 0x8C6615))
            }

            badgePill(fill: dynStyle.bg, border: dynStyle.border) {
                Text(dynamicText)
                    .font(.system(size: fontSize, weight: .semibold, design: .serif))
                    .italic()
                    .foregroundColor(dynStyle.fg)
            }

            if showPedal {
                badgePill(
                    fill: pedalOn ? Color(hex: 0xD4AF5A, opacity: 0.22) : theme.surfaceHover.opacity(0.65),
                    border: pedalOn ? Color(hex: 0xD4AF5A, opacity: 0.58) : theme.borderHairline
                ) {
                    HStack(spacing: 3) {
                        Image(systemName: "waveform.path.ecg")
                            .font(.system(size: fontSize - 1, weight: .semibold))
                        Text(language.text("ui.pedalWidget.sustainTop"))
                            .font(.system(size: fontSize - 0.5, weight: pedalOn ? .bold : .medium))
                    }
                    .foregroundColor(pedalOn ? theme.goldBright : theme.textMuted)
                }
            }
        }
    }

    private func badgePill<Content: View>(
        fill: Color,
        border: Color,
        @ViewBuilder content: () -> Content
    ) -> some View {
        content()
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, badgeHorizontalPad)
            .frame(height: badgeHeight)
            .background(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .fill(fill)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .strokeBorder(border, lineWidth: 0.8)
            )
    }

    private func style(for dynamic: DynamicMarking) -> (fg: Color, bg: Color, border: Color) {
        switch dynamic {
        case .pp, .p:
            return (
                theme.leftHandBright,
                Color(hex: 0x38BDF8, opacity: theme.isDark ? 0.11 : 0.14),
                Color(hex: 0x38BDF8, opacity: 0.30)
            )
        case .mp, .mf:
            return (
                theme.textPrimary,
                theme.surfaceHover.opacity(0.75),
                theme.borderHairline
            )
        case .f, .ff:
            return (
                theme.rightHandBright,
                Color(hex: 0xF59E0B, opacity: theme.isDark ? 0.15 : 0.16),
                Color(hex: 0xF59E0B, opacity: 0.38)
            )
        }
    }
}

private struct MaxWidthHuggingLayout: Layout {
    let maxWidth: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let child = subviews.first else { return .zero }
        let cappedWidth = min(proposal.width ?? maxWidth, maxWidth)
        let measured = child.sizeThatFits(ProposedViewSize(width: cappedWidth, height: proposal.height))
        return CGSize(width: min(measured.width, cappedWidth), height: measured.height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let child = subviews.first else { return }
        child.place(
            at: bounds.origin,
            proposal: ProposedViewSize(width: bounds.width, height: bounds.height)
        )
    }
}

// MARK: - Shallow Nominal Subviews for Top HUD & Stage Overlays (Prevents Deep Type Metadata Stack Overflow)

private struct VisualizerTopHUDView: View {
    let song: SongDefinition
    @ObservedObject var appVM: AppViewModel
    @ObservedObject var engine: PlaybackEngine
    @ObservedObject var orientationManager: OrientationManager
    let theme: PianoTheme
    let metrics: AdaptiveLayoutMetrics
    var railLeading: CGFloat = 0
    var railTrailing: CGFloat = 0
    let topHudOcclusion: CGRect?
    let usesNativeToolbar: Bool
    let manualPedal: Bool
    let showSongInfo: Bool
    let showSettings: Bool
    let currentFps: Int
    let hideDebugFpsBadge: Bool
    let onBack: () -> Void
    let onPresentSongInfo: (Bool, Bool) -> Void
    let onOpenSettings: () -> Void

    private var language: AppLanguage { appVM.language }
    private var settings: VisualizerSettings { appVM.settings }

    var body: some View {
        let moveModeToggleToLeft: Bool = {
            guard metrics.isHudSingleRow else { return false }
            if let occ = topHudOcclusion {
                return occ.midX >= metrics.size.width * 0.45
            }
            return metrics.isDuoInnerLandscape
        }()
        let localOccMinX = topHudOcclusion.map { $0.minX - railLeading - metrics.hudLeadingPadding - 6 }
        let localOccMaxX = topHudOcclusion.map { $0.maxX - railLeading - metrics.hudLeadingPadding + 6 }

        VStack(spacing: metrics.isHudSingleRow ? 0 : 4.5) {
            if metrics.isHudSingleRow {
                let rowSpacing: CGFloat = metrics.isTightSingleRowHud
                    ? (metrics.size.width < 680 ? 5 : 6)
                    : 9
                TopHudCameraAvoidanceLayout(
                    spacing: rowSpacing,
                    occlusionMinX: localOccMinX,
                    occlusionMaxX: localOccMaxX
                ) {
                    leftCluster(includeModeToggle: moveModeToggleToLeft)
                    badgesStrip(compact: metrics.isCompactHeight || metrics.size.width < 680)
                        .frame(maxWidth: .infinity)
                    rightCluster(includeModeToggle: !moveModeToggleToLeft)
                }
            } else {
                let row1IconSize: CGFloat = metrics.isDuoInnerExpanded ? 34 : 28
                let row2IconSize: CGFloat = metrics.isDuoInnerExpanded ? 34 : 26
                HStack(spacing: 6) {
                    leftCluster(includeModeToggle: false)
                    Spacer(minLength: 4)
                    modeToggle(compact: true, tall: metrics.isDuoInnerExpanded)
                    orientationLockButton(size: row1IconSize)
                    settingsButton(size: row1IconSize)
                }

                HStack(spacing: 6) {
                    badgesStrip(compact: true)
                        .frame(maxWidth: .infinity)
                    #if DEBUG
                    if !hideDebugFpsBadge {
                        fpsBadge(compact: true)
                    }
                    #endif
                    langToggleButton(size: row2IconSize)
                    themeToggleButton(size: row2IconSize)
                }
            }
        }
        .padding(.leading, railLeading + metrics.hudLeadingPadding)
        .padding(.trailing, railTrailing + metrics.hudTrailingPadding)
        .padding(.top, metrics.hudTopPadding)
        .padding(.bottom, metrics.hudVerticalPadding)
        .background(hudBackground)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(theme.borderHairline)
                .frame(height: 1)
        }
    }

    private var hudBackground: some View {
        LinearGradient(
            colors: theme.isDark
                ? [Color(red: 12 / 255, green: 15 / 255, blue: 22 / 255, opacity: 0.97),
                   Color(red: 10 / 255, green: 12 / 255, blue: 18 / 255, opacity: 0.95)]
                : [Color(hex: 0xFCF9F2, opacity: 0.97), Color(hex: 0xF3ECE0, opacity: 0.96)],
            startPoint: .top,
            endPoint: .bottom
        )
        .ignoresSafeArea(edges: .top)
    }

    private func leftCluster(includeModeToggle: Bool) -> some View {
        let ultraTight = metrics.isHudSingleRow && metrics.size.width < 680
        let tight = metrics.isCompactHeight || metrics.isTightSingleRowHud
        let iconSize: CGFloat = metrics.isCompactHeight
            ? 27
            : (metrics.isDuoInnerExpanded ? 34 : (metrics.isTightSingleRowHud ? 28 : 31))
        let backVisualWidth: CGFloat
        let backVisualHeight: CGFloat
        let backHitWidth: CGFloat
        let backHitHeight: CGFloat
        let backChevronSize: CGFloat
        if metrics.isWide {
            backVisualWidth = 44; backVisualHeight = 42
            backHitWidth = 44; backHitHeight = 44
            backChevronSize = metrics.showBackButtonLabel ? 15.5 : 16.5
        } else if metrics.isCompactHeight {
            backVisualWidth = 38; backVisualHeight = 32
            backHitWidth = 44; backHitHeight = 40
            backChevronSize = 15
        } else {
            backVisualWidth = 44; backVisualHeight = 40
            backHitWidth = 44; backHitHeight = 44
            backChevronSize = 16.5
        }
        let infoCornerRadius: CGFloat = iconSize >= 34 ? 9 : 8
        let titleMaxWidth: CGFloat
        if metrics.isWide {
            titleMaxWidth = 230
        } else if ultraTight {
            titleMaxWidth = metrics.size.width < 630 ? 84 : 98
        } else if metrics.isTightSingleRowHud {
            titleMaxWidth = 108
        } else if metrics.isHudSingleRow {
            titleMaxWidth = 150
        } else {
            titleMaxWidth = .infinity
        }

        return HStack(spacing: ultraTight ? 5 : (metrics.isCompactWidth || metrics.isTightSingleRowHud ? 6 : 8)) {
            Button {
                HapticsManager.light()
                onBack()
            } label: {
                HStack(spacing: 5) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: backChevronSize, weight: .bold))
                    if metrics.showBackButtonLabel {
                        Text(language.text("ui.visualizer.backToLibrary"))
                            .font(.system(size: 13, weight: .semibold))
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
                .foregroundColor(theme.textPrimary)
                .padding(.horizontal, metrics.showBackButtonLabel ? 13 : 0)
                .frame(minWidth: backVisualWidth, minHeight: backVisualHeight)
                .frame(width: metrics.showBackButtonLabel ? nil : backVisualWidth, height: backVisualHeight)
                .background(Capsule().fill(theme.surfaceHover.opacity(theme.isDark ? 0.90 : 0.92)))
                .overlay(Capsule().strokeBorder(theme.isDark ? Color.white.opacity(0.18) : Color.black.opacity(0.14), lineWidth: 1))
                .frame(minWidth: backHitWidth, minHeight: backHitHeight)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(language.text("ui.visualizer.backToLibrary"))

            Group {
                if metrics.isHudSingleRow {
                    MaxWidthHuggingLayout(maxWidth: titleMaxWidth) {
                        titleStack
                    }
                } else {
                    titleStack
                        .frame(maxWidth: titleMaxWidth, alignment: .leading)
                }
            }
            .layoutPriority(1)

            if !usesNativeToolbar {
                Button {
                    HapticsManager.selection()
                    onPresentSongInfo(false, false)
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "book.closed")
                            .font(.system(size: iconSize >= 34 ? 14 : 12, weight: .semibold))
                        if metrics.showInfoButtonLabel {
                            Text(language.text("ui.visualizer.songInfo"))
                                .font(.system(size: 11.5, weight: .semibold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                    }
                    .foregroundColor(showSongInfo ? theme.goldBright : theme.gold)
                    .padding(.horizontal, metrics.showInfoButtonLabel ? 9 : 0)
                    .frame(minWidth: iconSize, minHeight: iconSize)
                    .background(RoundedRectangle(cornerRadius: infoCornerRadius, style: .continuous).fill(showSongInfo ? theme.goldSoft : theme.surfaceHover.opacity(0.75)))
                    .overlay(RoundedRectangle(cornerRadius: infoCornerRadius, style: .continuous).strokeBorder(showSongInfo ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(language.text("ui.songInfoDrawer.title"))
            }

            if includeModeToggle {
                modeToggle(compact: tight, tall: metrics.isDuoInnerExpanded)
            }
        }
    }

    private var titleStack: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(song.meta.displayTitle(language: language))
                .accessibilityIdentifier("playingTrack.\(song.id)")
                .font(.system(size: metrics.isCompactHeight ? 13 : (metrics.isTightSingleRowHud ? 13.5 : 14.5), weight: .bold))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .truncationMode(.tail)

            Button {
                onPresentSongInfo(true, usesNativeToolbar)
            } label: {
                Text(song.meta.displayComposer(language: language))
                    .font(.system(size: metrics.isCompactHeight ? 10 : 10.5, weight: .medium))
                    .foregroundColor(theme.textMuted)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel((language.text("native.composerPrefix")) + song.meta.displayComposer(language: language))
            .accessibilityIdentifier("playingComposer")
        }
    }

    private func badgesStrip(compact: Bool) -> some View {
        let snapshot = engine.snapshot
        let measureInfo = MusicTheory.beatToMeasureInfo(
            beat: snapshot.currentBeat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let keyLabel = MusicTheory.keySignatureLabel(song.meta.keySignature, language: language)
        let tsLabel = "\(measureInfo.timeSignature.numerator)/\(measureInfo.timeSignature.denominator)"
        let bpmValue = Int(snapshot.effectiveBpm.rounded())
        let tempoMarking = metrics.isWide
            ? MusicTheory.tempoMarkingLabel(song.meta.tempoMarking, language: language)
            : ""
        let tightSingleRow = metrics.isTightSingleRowHud && !compact
        let hidePrefixes = compact || tightSingleRow
        let badgeHeight: CGFloat = compact ? 23 : (tightSingleRow ? 24 : 26)
        let fontSize: CGFloat = compact ? 10 : (tightSingleRow ? 10.5 : 11.5)
        let badgeHorizontalPad: CGFloat = compact ? 5.5 : (tightSingleRow ? 6 : 8)

        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: compact ? 3.5 : (tightSingleRow ? 4 : 5)) {
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: 3) {
                        if !hidePrefixes {
                            Text(language.text("ui.home.keyLabel")).foregroundColor(theme.textMuted)
                        }
                        Text(keyLabel).fontWeight(.semibold).foregroundColor(theme.textPrimary)
                    }
                    .font(.system(size: fontSize))
                }
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: 3) {
                        if !hidePrefixes {
                            Text(language.text("ui.visualizer.timeShort")).foregroundColor(theme.textMuted)
                        }
                        Text(tsLabel).font(PianoFont.mono(fontSize, weight: .semibold)).foregroundColor(theme.textPrimary)
                    }
                    .font(.system(size: fontSize))
                }
                hudBadge(height: badgeHeight, horizontalPadding: badgeHorizontalPad) {
                    HStack(spacing: tightSingleRow ? 2 : 3) {
                        Text("\(bpmValue)").font(PianoFont.mono(fontSize, weight: .bold)).foregroundColor(theme.textPrimary)
                        Text("BPM").font(.system(size: fontSize - 0.5, weight: .medium)).foregroundColor(theme.textMuted)
                        if !tempoMarking.isEmpty {
                            Text("· \(tempoMarking)").font(.system(size: fontSize - 0.5, weight: .medium)).foregroundColor(theme.textSecondary).lineLimit(1)
                        }
                    }
                }
                HudLiveMetricsBadgesView(
                    hudState: engine.hudState,
                    isPickup: measureInfo.isPickup,
                    beatsPerMeasure: measureInfo.beatsPerMeasure,
                    showPedal: settings.showPedal,
                    manualPedal: manualPedal,
                    language: language,
                    hidePrefixes: hidePrefixes,
                    badgeHeight: badgeHeight,
                    fontSize: fontSize,
                    badgeHorizontalPad: badgeHorizontalPad,
                    spacing: compact ? 3.5 : (tightSingleRow ? 4 : 5)
                )
            }
            .padding(.vertical, 1)
            .padding(.trailing, 14)
        }
        .mask(
            HStack(spacing: 0) {
                Color.black
                LinearGradient(colors: [Color.black, Color.black.opacity(0.0)], startPoint: .leading, endPoint: .trailing)
                    .frame(width: 16)
            }
        )
        .clipped()
    }

    private func hudBadge<Content: View>(height: CGFloat, horizontalPadding: CGFloat, @ViewBuilder content: () -> Content) -> some View {
        content()
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, horizontalPadding)
            .frame(height: height)
            .background(RoundedRectangle(cornerRadius: 7, style: .continuous).fill(theme.surfaceHover.opacity(0.65)))
            .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(theme.borderHairline, lineWidth: 0.8))
    }

    private func rightCluster(includeModeToggle: Bool) -> some View {
        let ultraTight = metrics.isHudSingleRow && metrics.size.width < 680
        let tight = metrics.isCompactHeight || metrics.isTightSingleRowHud
        let iconSize: CGFloat = metrics.isCompactHeight
            ? 27
            : (metrics.isDuoInnerExpanded ? 34 : (metrics.isTightSingleRowHud ? 28 : 31))

        return HStack(spacing: ultraTight ? 3.5 : (tight ? 4 : 6)) {
            if includeModeToggle {
                modeToggle(compact: tight, tall: metrics.isDuoInnerExpanded)
            }
            #if DEBUG
            if !hideDebugFpsBadge {
                fpsBadge(compact: tight)
            }
            #endif
            langToggleButton(size: iconSize)
            themeToggleButton(size: iconSize)
            orientationLockButton(size: iconSize)
            settingsButton(size: iconSize)
        }
    }

    private func modeToggle(compact: Bool, tall: Bool) -> some View {
        HStack(spacing: 2) {
            modeTabButton(mode: .waterfall, icon: "square.stack.3d.up.fill", label: language.text("ui.visualizer.modeWaterfall"), compact: compact, tall: tall)
            modeTabButton(mode: .sheet, icon: "music.note.list", label: language.text("ui.visualizer.modeSheet"), compact: compact, tall: tall)
        }
        .padding(2.5)
        .background(RoundedRectangle(cornerRadius: 9, style: .continuous).fill(theme.isDark ? Color.black.opacity(0.42) : Color.black.opacity(0.06)))
        .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).strokeBorder(theme.borderHairline, lineWidth: 0.8))
        .fixedSize(horizontal: true, vertical: false)
    }

    private func modeTabButton(mode: VisualMode, icon: String, label: String, compact: Bool, tall: Bool) -> some View {
        let selected = settings.mode == mode
        let tabHeight: CGFloat = compact ? (tall ? 27 : 23) : 25
        return Button {
            HapticsManager.selection()
            withAnimation(.easeInOut(duration: 0.22)) {
                appVM.updateSettings { $0.mode = mode }
            }
        } label: {
            HStack(spacing: 4) {
                Image(systemName: icon).font(.system(size: compact ? 10 : 11, weight: .semibold))
                Text(label).font(.system(size: compact ? 11 : 11.5, weight: .semibold)).lineLimit(1).fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(selected ? Color(hex: 0x0A0C12) : theme.textSecondary)
            .padding(.horizontal, compact ? 6.5 : 9)
            .frame(height: tabHeight)
            .fixedSize(horizontal: true, vertical: false)
            .background(RoundedRectangle(cornerRadius: 7, style: .continuous).fill(selected ? PianoTheme.dark.goldBright : Color.clear))
        }
        .buttonStyle(.plain)
    }

    #if DEBUG
    private func fpsBadge(compact: Bool) -> some View {
        let color: Color = currentFps >= 50 ? theme.emerald : (currentFps >= 30 ? theme.goldBright : theme.rose)
        return Text("\(currentFps) FPS")
            .font(PianoFont.mono(compact ? 9.5 : 10, weight: .bold))
            .foregroundColor(color)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, compact ? 5.5 : 6.5)
            .frame(height: compact ? 24 : 28)
            .background(RoundedRectangle(cornerRadius: 7, style: .continuous).fill(theme.surfaceHover.opacity(0.75)))
            .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(theme.borderHairline, lineWidth: 0.8))
    }
    #endif

    private func langToggleButton(size: CGFloat) -> some View {
        LanguageMenu(appVM: appVM, size: size)
    }

    private func themeToggleButton(size: CGFloat) -> some View {
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button { appVM.toggleTheme() } label: {
            Image(systemName: appVM.isDarkTheme ? "sun.max.fill" : "moon.stars.fill")
                .font(.system(size: size >= 34 ? 14.5 : 12.5, weight: .semibold))
                .foregroundColor(theme.goldBright)
                .frame(width: size, height: size)
                .background(RoundedRectangle(cornerRadius: radius, style: .continuous).fill(theme.surfaceHover.opacity(0.75)))
                .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(theme.borderHairline, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("native.toggleTheme"))
        .accessibilityIdentifier("player.toggleTheme")
    }

    private func orientationLockButton(size: CGFloat) -> some View {
        let isLandscape = orientationManager.isCurrentlyLandscape || orientationManager.mode == .landscape
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button {
            HapticsManager.selection()
            orientationManager.toggleOrientation()
        } label: {
            Image(systemName: isLandscape ? "lock.rotation" : "rectangle.landscape.rotate")
                .font(.system(size: size >= 34 ? 14.5 : 12.5, weight: .semibold))
                .foregroundColor(isLandscape ? theme.goldBright : theme.textSecondary)
                .frame(width: size, height: size)
                .background(RoundedRectangle(cornerRadius: radius, style: .continuous).fill(isLandscape ? theme.goldSoft : theme.surfaceHover.opacity(0.75)))
                .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(isLandscape ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("native.toggleOrientation"))
    }

    private func settingsButton(size: CGFloat) -> some View {
        let radius: CGFloat = size >= 34 ? 9 : 8
        return Button {
            HapticsManager.selection()
            onOpenSettings()
        } label: {
            Image(systemName: "gearshape.fill")
                .font(.system(size: size >= 34 ? 15 : 13, weight: .semibold))
                .foregroundColor(showSettings ? theme.goldBright : theme.textPrimary)
                .frame(width: size, height: size)
                .background(RoundedRectangle(cornerRadius: radius, style: .continuous).fill(showSettings ? theme.goldSoft : theme.surfaceHover.opacity(0.75)))
                .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(showSettings ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.visualizer.settings"))
    }
}

private struct VisualizerStageOverlaysView: View {
    let song: SongDefinition
    @ObservedObject var appVM: AppViewModel
    @ObservedObject var engine: PlaybackEngine
    let theme: PianoTheme
    let metrics: AdaptiveLayoutMetrics
    var railLeading: CGFloat = 0
    var railTrailing: CGFloat = 0
    let manualActiveNotes: Set<Int>
    let hasHandShifts: Bool
    let cameraAdjusted: Bool
    let onResetCamera: () -> Void

    private var language: AppLanguage { appVM.language }
    private var settings: VisualizerSettings { appVM.settings }

    var body: some View {
        let showWaterfallHUD = settings.mode == .waterfall
        let showSolfegeRibbon = showWaterfallHUD && settings.showLyricsBar && !engine.leadMelodyNotes.isEmpty
        let showRestoreSolfegeButton = showWaterfallHUD && !settings.showLyricsBar && !engine.leadMelodyNotes.isEmpty
        let availableStageWidth = metrics.size.width - railLeading - railTrailing
        let useSeparateRows = metrics.stageOverlayUsesSeparateRows
            || (showSolfegeRibbon && showWaterfallHUD && availableStageWidth < 840)

        if useSeparateRows {
            VStack(alignment: .leading, spacing: 7) {
                HStack(alignment: .top, spacing: 8) {
                    stageTopLeftStack(showWaterfallHUD: showWaterfallHUD, compact: true)
                    Spacer(minLength: 4)
                    HStack(spacing: 6) {
                        if showRestoreSolfegeButton {
                            showSolfegePillButton
                        }
                        if cameraAdjusted {
                            resetCameraPillButton
                        }
                    }
                }
                if showSolfegeRibbon {
                    HStack {
                        Spacer(minLength: 0)
                        solfegeRibbonView(compact: true)
                        Spacer(minLength: 0)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.leading, 10 + railLeading)
            .padding(.trailing, 10 + railTrailing)
            .padding(.top, 8)
        } else {
            let ribbonCompact = metrics.isCompactHeight || availableStageWidth < 920
            let symmetricRibbonInset = max(railLeading, railTrailing) + 14
            ZStack(alignment: .top) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 7) {
                        stageTopLeftStack(showWaterfallHUD: showWaterfallHUD, compact: metrics.isCompactHeight)
                        if cameraAdjusted {
                            resetCameraPillButton
                        }
                    }
                    Spacer(minLength: 0)
                }
                .padding(.leading, 14 + railLeading)
                .padding(.trailing, 14 + railTrailing)

                if showSolfegeRibbon {
                    solfegeRibbonView(compact: ribbonCompact)
                        .padding(.horizontal, symmetricRibbonInset)
                } else if showRestoreSolfegeButton {
                    showSolfegePillButton
                        .padding(.horizontal, symmetricRibbonInset)
                }
            }
            .padding(.top, metrics.isCompactHeight ? 8 : 12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    @ViewBuilder
    private func stageTopLeftStack(showWaterfallHUD: Bool, compact: Bool) -> some View {
        if showWaterfallHUD {
            VStack(alignment: .leading, spacing: compact ? 5 : 6) {
                HStack(spacing: compact ? 8 : 11) {
                    legendItem(color: theme.leftHand, label: language.text("ui.common.leftHand"), compact: compact)
                    legendItem(color: theme.rightHand, label: language.text("ui.common.rightHand"), compact: compact)
                    if settings.noteBadgeMode == .finger && hasHandShifts {
                        legendItem(color: Color(hex: theme.isDark ? 0x2DD4BF : 0x0F766E),
                                   label: language.text("ui.common.handShift"), compact: compact, ring: true)
                    }
                }

                if settings.showDynamics {
                    liveVelocityMeter(compact: compact)
                }
            }
            .padding(.horizontal, compact ? 9 : 11)
            .padding(.vertical, compact ? 6 : 8)
            .background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(theme.isDark ? Color(hex: 0x090C12, opacity: 0.84) : Color(hex: 0xFAF7F0, opacity: 0.90)))
            .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous).strokeBorder(theme.borderHairline, lineWidth: 0.8))
            .shadow(color: Color.black.opacity(theme.isDark ? 0.34 : 0.08), radius: 8, y: 3)
            .allowsHitTesting(false)
        }
    }

    private func legendItem(color: Color, label: String, compact: Bool, ring: Bool = false) -> some View {
        HStack(spacing: 4) {
            if ring {
                Circle().strokeBorder(color, lineWidth: 1.5).frame(width: 9, height: 9)
            } else {
                Circle().fill(color).frame(width: compact ? 6 : 7, height: compact ? 6 : 7).shadow(color: color.opacity(0.6), radius: 3)
            }
            Text(label).font(.system(size: compact ? 10 : 11, weight: .medium)).foregroundColor(theme.textSecondary).lineLimit(1).fixedSize(horizontal: true, vertical: false)
        }
    }

    private func liveVelocityMeter(compact: Bool) -> some View {
        TimelineView(.animation(minimumInterval: 1.0 / 6.0, paused: !engine.snapshot.isPlaying && manualActiveNotes.isEmpty)) { _ in
            let maxVel = engine.liveState.activeNotes.reduce(0.0) { max($0, $1.velocity) }
            let clamped = CGFloat(min(1.0, max(0.0, maxVel)))

            HStack(spacing: 6) {
                Text(language.text("ui.visualizer.velocityLabel"))
                    .font(.system(size: compact ? 9.5 : 10.5, weight: .medium))
                    .foregroundColor(theme.textMuted)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule().fill(theme.isDark ? Color.white.opacity(0.10) : Color.black.opacity(0.09))
                        Capsule()
                            .fill(LinearGradient(colors: [theme.leftHand, theme.goldBright, theme.rightHand], startPoint: .leading, endPoint: .trailing))
                            .frame(width: max(0, geo.size.width * clamped))
                    }
                }
                .frame(width: compact ? 76 : 96, height: 5)
            }
        }
    }

    private var showSolfegePillButton: some View {
        Button {
            HapticsManager.selection()
            withAnimation(.easeOut(duration: 0.18)) {
                appVM.updateSettings { $0.showLyricsBar = true }
            }
        } label: {
            HStack(spacing: 4) {
                Image(systemName: "music.note")
                    .font(.system(size: 10.5, weight: .semibold))
                    .foregroundColor(theme.gold)
                Text(language.text("ui.controlBar.badgeSolfege"))
                    .font(.system(size: 10.5, weight: .semibold))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(theme.textSecondary)
            .padding(.horizontal, 9)
            .frame(height: 26)
            .glassCapsule(theme: theme)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.settingsDrawer.showLyricsBarLabel"))
        .accessibilityIdentifier("visualizer.showSolfegeBar")
    }

    private var resetCameraPillButton: some View {
        Button {
            HapticsManager.selection()
            onResetCamera()
        } label: {
            HStack(spacing: 5) {
                Image(systemName: "arrow.counterclockwise").font(.system(size: 11, weight: .bold))
                Text(language.text("ui.common.resetView")).font(.system(size: 11, weight: .semibold)).lineLimit(1).fixedSize(horizontal: true, vertical: false)
            }
            .foregroundColor(theme.isDark ? Color(hex: 0xF3DFA2) : Color(hex: 0x8C6615))
            .padding(.horizontal, 10)
            .frame(height: 28)
            .background(Capsule().fill(theme.isDark ? Color(hex: 0x0C1018, opacity: 0.90) : Color(hex: 0xFAF6EE, opacity: 0.94)))
            .overlay(Capsule().strokeBorder(Color(hex: 0xD4AF5A, opacity: 0.48), lineWidth: 1))
            .shadow(color: Color.black.opacity(theme.isDark ? 0.36 : 0.10), radius: 8, y: 3)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.common.resetView"))
    }

    private func solfegeRibbonView(compact: Bool) -> some View {
        SolfegeRibbonView(
            song: song,
            engine: engine,
            leadMelodyNotes: engine.leadMelodyNotes,
            solfegeSystem: settings.solfegeSystem,
            isPlaying: engine.snapshot.isPlaying,
            language: language,
            compact: compact,
            onChangeSolfegeSystem: { system in
                appVM.updateSettings { $0.solfegeSystem = system }
            },
            onHideBar: {
                withAnimation(.easeOut(duration: 0.18)) {
                    appVM.updateSettings { $0.showLyricsBar = false }
                }
            }
        )
    }
}
