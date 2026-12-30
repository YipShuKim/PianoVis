import SwiftUI

private struct SettingsPresetsView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    let cameraAdjusted: Bool
    let onResetCamera: (() -> Void)?

    var body: some View {
        let language = appVM.language
        let current = appVM.settings.activePreset
        let canReset = cameraAdjusted || appVM.settings.canResetDrawer
        VStack(spacing: 8) {
            HStack {
                Text(language.text("ui.settingsDrawer.sectionPresets"))
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(theme.gold)
                Spacer()
                Button {
                    HapticsManager.selection()
                    appVM.updateSettings { $0 = $0.drawerDefaults }
                    onResetCamera?()
                } label: {
                    Label(language.text("ui.settingsDrawer.resetDefaultsBtn"), systemImage: "arrow.counterclockwise")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(canReset ? theme.goldBright : theme.textMuted)
                        .padding(.horizontal, 10).frame(height: 30)
                        .background(Capsule().fill(canReset ? theme.goldSoft : Color.clear))
                }
                .buttonStyle(.plain)
                .disabled(!canReset)
            }
            HStack(spacing: 4) {
                ForEach(SettingsPreset.allCases, id: \.self) { preset in
                    let active = preset == current
                    Button {
                        HapticsManager.selection()
                        appVM.updateSettings { $0.applyPreset(preset) }
                        onResetCamera?()
                    } label: {
                        Text(preset.label(language: language))
                            .font(.system(size: 13, weight: active ? .bold : .medium))
                            .lineLimit(1).minimumScaleFactor(0.8)
                            .foregroundColor(active ? Color(hex: 0x0A0C12) : theme.textSecondary)
                            .frame(maxWidth: .infinity).frame(height: 34)
                            .background(RoundedRectangle(cornerRadius: 9).fill(active ? PianoTheme.dark.goldBright : Color.clear))
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(active ? .isSelected : [])
                }
            }
            .padding(4)
            .glassCard(theme: theme, cornerRadius: 12)
        }
    }
}

struct SettingsSheet: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.dismiss) private var dismiss

    @ObservedObject var appVM: AppViewModel
    @ObservedObject var audioEngine: PianoAudioEngine
    var cameraAdjusted = false
    var onResetCamera: (() -> Void)? = nil
    @State private var showLibraryManager = false

    var body: some View {
        NavigationStack {
            SettingsSectionsView(
                appVM: appVM, audioEngine: audioEngine, cameraAdjusted: cameraAdjusted,
                onResetCamera: onResetCamera, showLibraryManager: $showLibraryManager
            )
            .background(theme.background.ignoresSafeArea())
            .navigationTitle(appVM.language.text("ui.settingsDrawer.title"))
            .navigationBarTitleDisplayMode(.inline)
            .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
            .applyClearNavigationContainer()
            .applyHiddenNavigationBarBackground()
            .applyNativeVerticalToolbarBehavior()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    DuoNativeToolbarIconButton(systemImage: "xmark", accessibilityLabel: appVM.language.text("ui.common.dismiss")) {
                        dismiss()
                    }
                }
                .applyVerticalPreferredAxis()
            }
        }
        .preferredColorScheme(theme.colorScheme)
        .sheet(isPresented: $showLibraryManager) {
            LibraryManagerSheet(appVM: appVM)
        }
    }

}

private struct SettingsSectionsView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    @ObservedObject var audioEngine: PianoAudioEngine
    let cameraAdjusted: Bool
    let onResetCamera: (() -> Void)?
    @Binding var showLibraryManager: Bool
    @State private var showThirdPartyCredits = false

    private var language: AppLanguage { appVM.language }
    private var settings: VisualizerSettings { appVM.settings }
    private var activeLibraryInfo: LibraryInfo? {
        appVM.libraryInfo ?? CatalogStore.shared.libraryInfo
    }
    private var librarySources: [LibrarySourceRecord] {
        activeLibraryInfo?.sources ?? []
    }
    private var librarySongCount: Int {
        activeLibraryInfo?.songCount ?? appVM.catalogEntries.count
    }
    private var formattedSongCount: String {
        librarySongCount.formatted(.number.locale(language.locale))
    }
    private var snapshotDateText: String {
        librarySources.map(\.snapshotDate).first(where: { !$0.isEmpty }) ?? "2026-12"
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 16) {
                    HStack {
                        Text(language.text("ui.common.langSelectLabel"))
                            .font(.system(size: 13.5, weight: .semibold))
                            .foregroundColor(theme.textPrimary)
                        Spacer()
                        Text(language.nativeName)
                            .font(.system(size: 12.5))
                            .foregroundColor(theme.textSecondary)
                        LanguageMenu(appVM: appVM, size: 30)
                    }
                    SettingsPresetsView(appVM: appVM, cameraAdjusted: cameraAdjusted, onResetCamera: onResetCamera)
                    stageSection
                    displaySection
                    solfegeSection
                    audioSection
                    librarySection
                    creditsSection
                        .id("creditsSection")
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 14)
            }
            .onAppear {
                #if DEBUG
                let args = ProcessInfo.processInfo.arguments
                if args.contains("-demoExpandCredits") {
                    showThirdPartyCredits = true
                }
                if args.contains("-demoScrollScoreSources") {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                        withAnimation(.none) {
                            proxy.scrollTo("scoreSourcesSection", anchor: .top)
                        }
                    }
                } else if args.contains("-demoScrollAudioModels") {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                        withAnimation(.none) {
                            proxy.scrollTo("audioModelsSection", anchor: .top)
                        }
                    }
                } else if args.contains("-demoScrollCredits") {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                        withAnimation(.none) {
                            proxy.scrollTo("creditsSection", anchor: .bottom)
                        }
                    }
                }
                #endif
            }
        }
    }

    private var stageSection: some View {
        sectionCard(title: language.text("ui.settingsDrawer.sectionStage")) {
            VStack(alignment: .leading, spacing: 10) {
                Text(language.text("ui.settingsDrawer.cameraLabel"))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                HStack(spacing: 4) {
                    ForEach(CameraPreset.allCases, id: \.self) { preset in
                        let selected = settings.cameraPreset == preset
                        Button {
                            HapticsManager.selection()
                            appVM.updateSettings { $0.cameraPreset = preset }
                            onResetCamera?()
                        } label: {
                            Text(cameraLabel(preset))
                                .font(.system(size: 13, weight: selected ? .bold : .medium))
                                .foregroundColor(selected ? Color(hex: 0x0A0C12) : theme.textSecondary)
                                .lineLimit(1)
                                .frame(maxWidth: .infinity)
                                .frame(height: 32)
                                .background(
                                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                                        .fill(selected ? PianoTheme.dark.goldBright : Color.clear)
                                )
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(3)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.isDark ? Color.black.opacity(0.36) : Color.black.opacity(0.06))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )

                if let onResetCamera {
                    Button {
                        HapticsManager.selection()
                        onResetCamera()
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "arrow.counterclockwise")
                                .font(.system(size: 11.5, weight: .semibold))
                            Text(language.text("ui.settingsDrawer.cameraResetBtn"))
                                .font(.system(size: 12, weight: .semibold))
                        }
                        .foregroundColor(theme.gold)
                        .frame(maxWidth: .infinity)
                        .frame(height: 30)
                        .background(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .fill(theme.goldSoft.opacity(0.75))
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .strokeBorder(theme.borderGold.opacity(0.7), lineWidth: 0.8)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: language.text("ui.settingsDrawer.handsLabel"),
                subtitle: language.text("ui.settingsDrawer.handsDesc"),
                isOn: Binding(
                    get: { settings.showHands },
                    set: { v in appVM.updateSettings { $0.showHands = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(language.text("ui.settingsDrawer.fallRate"))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Spacer()
                    Text(String(format: "%.1fx", settings.waterfallSpeed))
                        .font(PianoFont.mono(12, weight: .semibold))
                        .foregroundColor(theme.gold)
                }
                Slider(
                    value: Binding(
                        get: { settings.waterfallSpeed },
                        set: { v in appVM.updateSettings { $0.waterfallSpeed = v } }
                    ),
                    in: 0.5...2.0,
                    step: 0.1
                )
                .tint(theme.gold)
            }
        }
    }

    private var displaySection: some View {
        sectionCard(title: language.text("ui.settingsDrawer.sectionNotation")) {
            VStack(alignment: .leading, spacing: 8) {
                Text(language.text("ui.settingsDrawer.sectionKeyLabels"))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.keyLabelMode },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.keyLabelMode = next }
                    }
                )) {
                    Text(language.text("ui.common.off")).tag(KeyLabelMode.none)
                    Text(language.text("ui.settingsDrawer.keyLabelChoices.note.label")).tag(KeyLabelMode.note)
                    Text(language.text("ui.controlBar.badgeSolfege")).tag(KeyLabelMode.solfege)
                }
                .pickerStyle(.segmented)
            }

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: language.text("ui.settingsDrawer.dynamicsLabel"),
                subtitle: language.text("ui.settingsDrawer.dynamicsDesc"),
                isOn: Binding(
                    get: { settings.showDynamics },
                    set: { v in appVM.updateSettings { $0.showDynamics = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: language.text("ui.common.sustainPedal"),
                subtitle: language.text("ui.settingsDrawer.pedalDesc"),
                isOn: Binding(
                    get: { settings.showPedal },
                    set: { v in appVM.updateSettings { $0.showPedal = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: language.text("ui.settingsDrawer.showLyricsBarLabel"),
                subtitle: language.text("ui.settingsDrawer.showLyricsBarDesc"),
                isOn: Binding(
                    get: { settings.showLyricsBar },
                    set: { v in appVM.updateSettings { $0.showLyricsBar = v } }
                )
            )
        }
    }

    private var solfegeSection: some View {
        sectionCard(title: language.text("ui.settingsDrawer.sectionVocalLyrics")) {
            VStack(alignment: .leading, spacing: 8) {
                Text(language.text("ui.settingsDrawer.solfegeSystemLabel"))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.solfegeSystem },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.solfegeSystem = next }
                    }
                )) {
                    Text(language.text("ui.settingsDrawer.fixedDoOption")).tag(SolfegeSystem.fixed)
                    Text(language.text("ui.settingsDrawer.movableDoOption")).tag(SolfegeSystem.movable)
                }
                .pickerStyle(.segmented)
            }

            Divider().overlay(theme.borderSubtle)

            VStack(alignment: .leading, spacing: 8) {
                Text(language.text("ui.settingsDrawer.vocalModeLabel"))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.vocalSolfegeMode },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.vocalSolfegeMode = next }
                    }
                )) {
                    Text(language.text("ui.common.off")).tag(VocalSolfegeMode.off)
                    Text(language.text("ui.settingsDrawer.fixedDoOption")).tag(VocalSolfegeMode.fixed)
                    Text(language.text("ui.settingsDrawer.movableDoOption")).tag(VocalSolfegeMode.movable)
                }
                .pickerStyle(.segmented)
            }

            if settings.vocalSolfegeMode != .off {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(language.text("ui.settingsDrawer.vocalVolumeLabel"))
                            .font(.system(size: 13, weight: .medium))
                            .foregroundColor(theme.textSecondary)
                        Spacer()
                        Text("\(Int((settings.vocalSolfegeVolume * 100).rounded()))%")
                            .font(PianoFont.mono(12))
                            .foregroundColor(theme.gold)
                    }
                    Slider(
                        value: Binding(
                            get: { settings.vocalSolfegeVolume },
                            set: { v in appVM.updateSettings { $0.vocalSolfegeVolume = v } }
                        ),
                        in: 0...1,
                        step: 0.02
                    )
                    .tint(theme.gold)
                }
            }
        }
    }

    private var audioSection: some View {
        sectionCard(title: language.text("ui.settingsDrawer.sectionAudio")) {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(language.text("ui.settingsDrawer.masterVolumeLabel"))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Spacer()
                    Text("\(Int((settings.volume * 100).rounded()))%")
                        .font(PianoFont.mono(12, weight: .semibold))
                        .foregroundColor(theme.gold)
                }
                Slider(
                    value: Binding(
                        get: { settings.volume },
                        set: { v in appVM.updateSettings { $0.volume = v } }
                    ),
                    in: 0...1,
                    step: 0.02
                )
                .tint(theme.gold)
            }

            Divider().overlay(theme.borderSubtle)

            HStack {
                Text(language.text("ui.settingsDrawer.engineModeLabel"))
                    .font(.system(size: 13, weight: .medium))
                    .foregroundColor(theme.textSecondary)
                Spacer()
                HStack(spacing: 6) {
                    Circle()
                        .fill(engineBadgeColor)
                        .frame(width: 7, height: 7)
                    Text(engineBadgeText)
                        .font(PianoFont.mono(11.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .background(Capsule().fill(theme.surfaceHover))
            }
        }
    }

    private var librarySection: some View {
        let isExternal = activeLibraryInfo?.isExternalLibrary == true
        let badgeColor = isExternal ? theme.goldBright : theme.emerald
        let badgeText = isExternal
            ? (language.text("native.externalLibrary"))
            : (language.text("native.builtInLibrary"))
        let sizeText: String? = {
            guard let bytes = activeLibraryInfo?.fileSizeBytes, bytes > 0 else { return nil }
            return Int64(bytes).formatted(ByteCountFormatStyle(
                style: .file, allowedUnits: .all, spellsOutZero: false,
                includesActualByteCount: false, locale: language.locale
            ))
        }()

        return sectionCard(title: language.text("native.scoreLibrary")) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(activeLibraryInfo?.displayName(language: language) ?? (language.text("native.builtInLibrary")))
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    HStack(spacing: 6) {
                        Text(language.text("ui.home.songCountSuffix", ["count": String(formattedSongCount)]))
                            .font(PianoFont.mono(11, weight: .semibold))
                            .foregroundColor(theme.goldBright)
                        if let sizeText {
                            Text("· \(sizeText)")
                                .font(PianoFont.mono(10.5, weight: .medium))
                                .foregroundColor(theme.textMuted)
                        }
                    }
                }
                Spacer(minLength: 6)
                Text(badgeText)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundColor(badgeColor)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3.5)
                    .background(Capsule().fill(badgeColor.opacity(0.14)))
            }

            HStack(spacing: 6) {
                Circle()
                    .fill(iCloudStatusColor)
                    .frame(width: 7, height: 7)
                Text(iCloudStatusText)
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundColor(theme.textSecondary)
                Spacer()
            }

            Button {
                HapticsManager.selection()
                showLibraryManager = true
            } label: {
                HStack(spacing: 7) {
                    Image(systemName: "books.vertical")
                        .font(.system(size: 13, weight: .semibold))
                    Text(language.text("native.manageLibrary"))
                        .font(.system(size: 12.5, weight: .bold))
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                }
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.goldSoft.opacity(0.8))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderGold.opacity(0.75), lineWidth: 0.85)
                )
            }
            .buttonStyle(.plain)
        }
    }

    private var creditsSection: some View {
        sectionCard(title: language.text("ui.credits.sectionTitle")) {
            creditRow(
                name: "PianoVis",
                detail: language.text("ui.credits.appDesc"),
                badge: "MIT",
                licenseUrlString: "https://github.com/ypwhs/PianoVis/blob/master/LICENSE",
                links: [
                    AssetCreditLink(label: "ypwhs/PianoVis", urlString: "https://github.com/ypwhs/PianoVis", stars: 11),
                ]
            )

            Divider().overlay(theme.borderSubtle)

            Button {
                HapticsManager.selection()
                withAnimation(.easeInOut(duration: 0.2)) {
                    showThirdPartyCredits.toggle()
                }
            } label: {
                HStack(spacing: 8) {
                    Text(language.text("ui.credits.thirdPartyTrigger"))
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Spacer()
                    if !showThirdPartyCredits {
                        Text(language.text("native.creditSourcesSummary", ["p0": String(librarySources.count)]))
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted)
                    }
                    Image(systemName: "chevron.down")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                        .rotationEffect(.degrees(showThirdPartyCredits ? 180 : 0))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if showThirdPartyCredits {
                Divider().overlay(theme.borderSubtle)

                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(language.text("native.scoreSourcesHeading"))
                            .font(.system(size: 10.5, weight: .bold))
                            .tracking(0.5)
                            .foregroundColor(theme.gold)
                        Spacer()
                    }
                    .id("scoreSourcesSection")

                    Text(language.text("ui.credits.starsSnapshot", ["date": String(snapshotDateText)]))
                        .font(.system(size: 10))
                        .foregroundColor(theme.textMuted)

                    if librarySources.isEmpty {
                        Text(language.text("native.missingAttribution"))
                            .font(.system(size: 11.5))
                            .foregroundColor(theme.textMuted)
                            .padding(.vertical, 4)
                    } else {
                        CreditChipFlowLayout(horizontalSpacing: 6, verticalSpacing: 6) {
                            ForEach(librarySources) { source in
                                repoSourceChip(source)
                            }
                        }
                    }

                    Divider().overlay(theme.borderSubtle)

                    HStack(alignment: .firstTextBaseline) {
                        Text(language.text("native.audioModels"))
                            .font(.system(size: 10.5, weight: .bold))
                            .tracking(0.6)
                            .foregroundColor(theme.gold)
                        Spacer()
                    }
                    .id("audioModelsSection")

                    creditRow(
                        name: "Salamander Grand Piano",
                        detail: language.text("ui.settingsDrawer.creditSalamanderDesc"),
                        badge: "CC-BY-3.0",
                        licenseUrlString: "https://creativecommons.org/licenses/by/3.0/",
                        links: [
                            AssetCreditLink(label: "sfzinstruments/SalamanderGrandPiano", urlString: "https://github.com/sfzinstruments/SalamanderGrandPiano", stars: 322),
                            AssetCreditLink(label: "Tonejs/audio", urlString: "https://github.com/Tonejs/audio", stars: 42),
                        ]
                    )
                    creditRow(
                        name: "SolfeSinger",
                        detail: language.text("ui.settingsDrawer.creditSolfegeDesc"),
                        badge: "MIT",
                        licenseUrlString: "https://github.com/Frieve-A/solfesinger",
                        links: [
                            AssetCreditLink(label: "Frieve-A/solfesinger", urlString: "https://github.com/Frieve-A/solfesinger", stars: 8),
                        ]
                    )
                    creditRow(
                        name: language.text("native.handModels"),
                        detail: "@webxr-input-profiles/assets",
                        badge: "MIT",
                        licenseUrlString: "https://github.com/immersive-web/webxr-input-profiles",
                        links: [
                            AssetCreditLink(label: "immersive-web/webxr-input-profiles", urlString: "https://github.com/immersive-web/webxr-input-profiles", stars: 221),
                        ]
                    )
                }
            }
        }
    }

    private func formatStars(_ stars: Int) -> String {
        if stars >= 100_000 { return "\(Int((Double(stars) / 1000.0).rounded()))k" }
        if stars >= 1000 { return String(format: "%.1fk", Double(stars) / 1000.0) }
        return "\(stars)"
    }

    @ViewBuilder
    private func repoSourceChip(_ item: LibrarySourceRecord) -> some View {
        let chip = HStack(spacing: 5) {
            Text(item.repoName)
                .font(.system(size: 10.5, weight: .medium))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .truncationMode(.middle)

            Text(language.text("ui.home.songCountSuffix", ["count": String(item.songCount)]))
                .font(PianoFont.mono(9.5, weight: .semibold))
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 4)
                .padding(.vertical, 1.5)
                .background(RoundedRectangle(cornerRadius: 4, style: .continuous).fill(theme.goldSoft))

            if let stars = item.stars {
                HStack(spacing: 1.5) {
                    Image(systemName: "star.fill")
                        .font(.system(size: 8))
                    Text(formatStars(stars))
                        .font(PianoFont.mono(9.5, weight: .medium))
                }
                .foregroundColor(theme.textMuted)
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 4.5)
        .background(
            RoundedRectangle(cornerRadius: 7, style: .continuous)
                .fill(theme.isDark ? Color.white.opacity(0.05) : Color.black.opacity(0.035))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 7, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.7)
        )
        .accessibilityHint(item.license)

        if let urlString = item.urlString, let url = URL(string: urlString) {
            Link(destination: url) { chip }
                .buttonStyle(.plain)
        } else {
            chip
        }
    }

    private struct CreditChipFlowLayout: Layout {
        var horizontalSpacing: CGFloat = 6
        var verticalSpacing: CGFloat = 6

        func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
            let maxWidth = proposal.width ?? .infinity
            var x: CGFloat = 0
            var y: CGFloat = 0
            var rowHeight: CGFloat = 0
            var usedWidth: CGFloat = 0

            for subview in subviews {
                let size = subview.sizeThatFits(ProposedViewSize(width: maxWidth, height: nil))
                if x > 0 && x + size.width > maxWidth {
                    x = 0
                    y += rowHeight + verticalSpacing
                    rowHeight = 0
                }
                usedWidth = max(usedWidth, min(x + size.width, maxWidth))
                x += size.width + horizontalSpacing
                rowHeight = max(rowHeight, size.height)
            }
            return CGSize(width: proposal.width ?? usedWidth, height: y + rowHeight)
        }

        func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
            var x = bounds.minX
            var y = bounds.minY
            var rowHeight: CGFloat = 0

            for subview in subviews {
                let size = subview.sizeThatFits(ProposedViewSize(width: bounds.width, height: nil))
                if x > bounds.minX && x + size.width > bounds.maxX {
                    x = bounds.minX
                    y += rowHeight + verticalSpacing
                    rowHeight = 0
                }
                subview.place(
                    at: CGPoint(x: x, y: y),
                    proposal: ProposedViewSize(width: min(size.width, bounds.width), height: size.height)
                )
                x += size.width + horizontalSpacing
                rowHeight = max(rowHeight, size.height)
            }
        }
    }

    private struct AssetCreditLink: Identifiable {
        var id: String { "\(label)-\(urlString)" }
        let label: String
        let urlString: String
        let stars: Int?
    }

    @ViewBuilder
    private func creditRow(
        name: String,
        detail: String,
        badge: String,
        licenseUrlString: String?,
        links: [AssetCreditLink] = []
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(name)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Text(detail)
                        .font(.system(size: 11))
                        .foregroundColor(theme.textMuted)
                }
                Spacer()
                if let licenseUrlString, let url = URL(string: licenseUrlString) {
                    Link(badge, destination: url)
                        .font(PianoFont.mono(10.5, weight: .bold))
                        .foregroundColor(theme.goldBright)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Capsule().fill(theme.goldSoft))
                } else {
                    Text(badge)
                        .font(PianoFont.mono(10.5, weight: .semibold))
                        .foregroundColor(theme.textSecondary)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Capsule().fill(theme.surfaceHover))
                }
            }

            if !links.isEmpty {
                CreditChipFlowLayout(horizontalSpacing: 6, verticalSpacing: 6) {
                    ForEach(links) { link in
                        assetCreditLinkChip(link)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func assetCreditLinkChip(_ link: AssetCreditLink) -> some View {
        let chip = HStack(spacing: 5) {
            Text(link.label)
                .font(.system(size: 10.5, weight: .medium))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .truncationMode(.middle)

            if let stars = link.stars {
                HStack(spacing: 1.5) {
                    Image(systemName: "star.fill")
                        .font(.system(size: 8))
                    Text(formatStars(stars))
                        .font(PianoFont.mono(9.5, weight: .medium))
                }
                .foregroundColor(theme.textMuted)
            }

            Image(systemName: "arrow.up.right.square")
                .font(.system(size: 9))
                .foregroundColor(theme.textMuted)
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 4.5)
        .background(
            RoundedRectangle(cornerRadius: 7, style: .continuous)
                .fill(theme.isDark ? Color.white.opacity(0.05) : Color.black.opacity(0.035))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 7, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.7)
        )

        if let url = URL(string: link.urlString) {
            Link(destination: url) { chip }
                .buttonStyle(.plain)
        } else {
            chip
        }
    }

    private var iCloudStatusColor: Color {
        switch appVM.iCloudSyncState {
        case .synced: return theme.emerald
        case .syncing, .idle: return theme.goldBright
        case .error: return theme.rose
        case .unavailable: return theme.textMuted
        }
    }

    private var iCloudStatusText: String {
        switch appVM.iCloudSyncState {
        case .synced:
            return language.text("native.iCloudSynced")
        case .syncing:
            return language.text("native.iCloudSyncing")
        case .idle:
            return language.text("native.iCloudReady")
        case .error:
            return language.text("native.iCloudSyncIssue")
        case .unavailable:
            return language.text("native.iCloudNotSignedIn")
        }
    }

    private var engineBadgeColor: Color {
        switch audioEngine.engineMode {
        case "salamander": return theme.emerald
        case "loading": return theme.goldBright
        default: return theme.leftHand
        }
    }

    private var engineBadgeText: String {
        switch audioEngine.engineMode {
        case "salamander": return language.text("ui.settingsDrawer.engineSalamander")
        case "loading": return language.text("native.loadingSamples")
        default: return language.text("ui.settingsDrawer.engineSynth")
        }
    }

    private func cameraLabel(_ preset: CameraPreset) -> String {
        switch preset {
        case .classic: return language.text("ui.controlBar.cameraClassic")
        case .performer: return language.text("ui.controlBar.cameraPerformer")
        case .cinematic: return language.text("ui.settingsDrawer.cameraChoices.cinematic.label")
        }
    }

    private func sectionCard<Content: View>(title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title.uppercased())
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)
            VStack(alignment: .leading, spacing: 12) {
                content()
            }
            .padding(14)
            .glassCard(theme: theme, cornerRadius: 16)
        }
    }

    private func toggleRow(title: String, subtitle: String, isOn: Binding<Bool>) -> some View {
        Toggle(isOn: isOn) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.system(size: 13.5, weight: .semibold))
                    .foregroundColor(theme.textPrimary)
                Text(subtitle)
                    .font(.system(size: 11.5))
                    .foregroundColor(theme.textMuted)
            }
        }
        .tint(theme.gold)
    }
}
