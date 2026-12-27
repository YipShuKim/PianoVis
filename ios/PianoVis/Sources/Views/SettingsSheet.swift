import SwiftUI

private struct SettingsPresetsView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    let cameraAdjusted: Bool
    let onResetCamera: (() -> Void)?

    var body: some View {
        let isEnglish = appVM.isEnglish
        let current = appVM.settings.activePreset
        let canReset = cameraAdjusted || appVM.settings.canResetDrawer
        VStack(spacing: 8) {
            HStack {
                Text(isEnglish ? "Quick Presets" : "快捷预设")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(theme.gold)
                Spacer()
                Button {
                    HapticsManager.selection()
                    appVM.updateSettings { $0 = $0.drawerDefaults }
                    onResetCamera?()
                } label: {
                    Label(isEnglish ? "Restore Defaults" : "恢复默认", systemImage: "arrow.counterclockwise")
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
                        Text(preset.label(isEnglish: isEnglish))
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
            .navigationTitle(appVM.isEnglish ? "Playback Settings" : "演奏与显示设置")
            .navigationBarTitleDisplayMode(.inline)
            .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
            .applyClearNavigationContainer()
            .applyHiddenNavigationBarBackground()
            .applyNativeVerticalToolbarBehavior()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    DuoNativeToolbarIconButton(systemImage: "xmark", accessibilityLabel: appVM.isEnglish ? "Close" : "关闭") {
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

    private var isEnglish: Bool { appVM.isEnglish }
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
        NumberFormatter.localizedString(from: NSNumber(value: librarySongCount), number: .decimal)
    }
    private var snapshotDateText: String {
        librarySources.map(\.snapshotDate).first(where: { !$0.isEmpty }) ?? "2026-12"
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 16) {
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
        sectionCard(title: isEnglish ? "3D Stage & Camera" : "3D 舞台与视角") {
            VStack(alignment: .leading, spacing: 10) {
                Text(isEnglish ? "Camera Preset" : "镜头视角")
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
                            Text(isEnglish ? "Reset Default View" : "恢复默认视角")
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
                title: isEnglish ? "Translucent Hands" : "半透明演奏手模",
                subtitle: isEnglish ? "Display translucent crystal hands for fingering" : "显示半透明水晶手部指法演示",
                isOn: Binding(
                    get: { settings.showHands },
                    set: { v in appVM.updateSettings { $0.showHands = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(isEnglish ? "Waterfall Speed" : "瀑布流下落速度")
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
        sectionCard(title: isEnglish ? "Keyboard & Notation" : "琴键与谱面标注") {
            VStack(alignment: .leading, spacing: 8) {
                Text(isEnglish ? "Key Labels" : "琴键标签")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.keyLabelMode },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.keyLabelMode = next }
                    }
                )) {
                    Text(isEnglish ? "Off" : "隐藏").tag(KeyLabelMode.none)
                    Text(isEnglish ? "Note (C4)" : "音名 (C4)").tag(KeyLabelMode.note)
                    Text(isEnglish ? "Solfege" : "唱名 (Do)").tag(KeyLabelMode.solfege)
                }
                .pickerStyle(.segmented)
            }

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: isEnglish ? "Dynamic Markings" : "力度记号 (pp–ff)",
                subtitle: isEnglish ? "Display expression markings during playback" : "在谱面与舞台中显示强弱力度记号",
                isOn: Binding(
                    get: { settings.showDynamics },
                    set: { v in appVM.updateSettings { $0.showDynamics = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: isEnglish ? "Sustain Pedal" : "延音踏板",
                subtitle: isEnglish ? "Apply and visualize damper pedal events" : "自动触发并显示踏板与止音器联动",
                isOn: Binding(
                    get: { settings.showPedal },
                    set: { v in appVM.updateSettings { $0.showPedal = v } }
                )
            )

            Divider().overlay(theme.borderSubtle)

            toggleRow(
                title: isEnglish ? "Solfege Ribbon" : "唱名歌词条",
                subtitle: isEnglish ? "Show phrase-grouped melody solfege bar" : "显示分句高亮的主旋律唱名跟唱条",
                isOn: Binding(
                    get: { settings.showLyricsBar },
                    set: { v in appVM.updateSettings { $0.showLyricsBar = v } }
                )
            )
        }
    }

    private var solfegeSection: some View {
        sectionCard(title: isEnglish ? "Solfege & Vocal Guide" : "唱名与人声跟唱") {
            VStack(alignment: .leading, spacing: 8) {
                Text(isEnglish ? "Solfege System" : "唱名体系")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.solfegeSystem },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.solfegeSystem = next }
                    }
                )) {
                    Text(isEnglish ? "Fixed-Do" : "固定调").tag(SolfegeSystem.fixed)
                    Text(isEnglish ? "Movable-Do" : "首调").tag(SolfegeSystem.movable)
                }
                .pickerStyle(.segmented)
            }

            Divider().overlay(theme.borderSubtle)

            VStack(alignment: .leading, spacing: 8) {
                Text(isEnglish ? "Vocal Solfege" : "人声唱名领唱")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: Binding(
                    get: { settings.vocalSolfegeMode },
                    set: { next in
                        HapticsManager.selection()
                        appVM.updateSettings { $0.vocalSolfegeMode = next }
                    }
                )) {
                    Text(isEnglish ? "Off" : "关闭").tag(VocalSolfegeMode.off)
                    Text(isEnglish ? "Fixed" : "固定调").tag(VocalSolfegeMode.fixed)
                    Text(isEnglish ? "Movable" : "首调").tag(VocalSolfegeMode.movable)
                }
                .pickerStyle(.segmented)
            }

            if settings.vocalSolfegeMode != .off {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(isEnglish ? "Vocal Volume" : "人声音量")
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
        sectionCard(title: isEnglish ? "Audio Engine" : "音频引擎") {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(isEnglish ? "Master Volume" : "主音量")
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
                Text(isEnglish ? "Engine Mode" : "当前音色引擎")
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
            ? (isEnglish ? "External Library" : "外部曲库")
            : (isEnglish ? "Built-in Library" : "内置曲库")
        let sizeText: String? = {
            guard let bytes = activeLibraryInfo?.fileSizeBytes, bytes > 0 else { return nil }
            return ByteCountFormatter.string(fromByteCount: Int64(bytes), countStyle: .file)
        }()

        return sectionCard(title: isEnglish ? "Score Library" : "曲库管理") {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(activeLibraryInfo?.displayName(isEnglish: isEnglish) ?? (isEnglish ? "Built-in Library" : "内置曲库"))
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    HStack(spacing: 6) {
                        Text(isEnglish ? "\(formattedSongCount) pieces" : "\(formattedSongCount) 首曲目")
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
                    Text(isEnglish ? "Manage / Import External Library" : "管理 / 导入外部曲库")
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
        sectionCard(title: isEnglish ? "Open Source & Credits" : "开源与致谢") {
            creditRow(
                name: "PianoVis",
                detail: isEnglish ? "App Source & 3D Engine" : "应用源码与 3D 引擎",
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
                    Text(isEnglish ? "Third-Party Scores, Audio & Models" : "第三方曲谱、音源与模型致谢")
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Spacer()
                    if !showThirdPartyCredits {
                        Text(isEnglish ? "\(librarySources.count) Sources · Audio · 3D" : "\(librarySources.count) 源 · 音源 · 模型")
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
                        Text(isEnglish ? "PIANO SOURCES (\(formattedSongCount) · SORTED)" : "钢琴曲库来源（\(formattedSongCount) 首 · 按收录数排序）")
                            .font(.system(size: 10.5, weight: .bold))
                            .tracking(0.5)
                            .foregroundColor(theme.gold)
                        Spacer()
                    }
                    .id("scoreSourcesSection")

                    Text(isEnglish ? "Star snapshot: \(snapshotDateText) (no runtime requests)" : "Star 为 \(snapshotDateText) 静态快照，运行时零联网")
                        .font(.system(size: 10))
                        .foregroundColor(theme.textMuted)

                    if librarySources.isEmpty {
                        Text(isEnglish ? "No source attribution records in this library." : "当前曲库未附带来源明细记录。")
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
                        Text(isEnglish ? "AUDIO & 3D MODELS" : "音源与三维模型")
                            .font(.system(size: 10.5, weight: .bold))
                            .tracking(0.6)
                            .foregroundColor(theme.gold)
                        Spacer()
                    }
                    .id("audioModelsSection")

                    creditRow(
                        name: "Salamander Grand Piano",
                        detail: isEnglish ? "Piano Samples · Alexander Holm" : "钢琴采样 · Alexander Holm",
                        badge: "CC-BY-3.0",
                        licenseUrlString: "https://creativecommons.org/licenses/by/3.0/",
                        links: [
                            AssetCreditLink(label: "sfzinstruments/SalamanderGrandPiano", urlString: "https://github.com/sfzinstruments/SalamanderGrandPiano", stars: 322),
                            AssetCreditLink(label: "Tonejs/audio", urlString: "https://github.com/Tonejs/audio", stars: 42),
                        ]
                    )
                    creditRow(
                        name: "SolfeSinger",
                        detail: isEnglish ? "Vocal Solfège · Frieve-A" : "真人感唱名 · Frieve-A",
                        badge: "MIT",
                        licenseUrlString: "https://github.com/Frieve-A/solfesinger",
                        links: [
                            AssetCreditLink(label: "Frieve-A/solfesinger", urlString: "https://github.com/Frieve-A/solfesinger", stars: 8),
                        ]
                    )
                    creditRow(
                        name: "3D Hand Models",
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

            Text(isEnglish ? "\(item.songCount)" : "\(item.songCount) 首")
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
            return isEnglish ? "iCloud: Synced across devices" : "iCloud：已开启换机与跨设备自动同步"
        case .syncing:
            return isEnglish ? "iCloud: Syncing…" : "iCloud：正在同步…"
        case .idle:
            return isEnglish ? "iCloud: Ready" : "iCloud：已就绪"
        case .error:
            return isEnglish ? "iCloud: Sync issue" : "iCloud：同步异常"
        case .unavailable:
            return isEnglish ? "iCloud: Not signed in (device backup only)" : "iCloud：未登录（仅随整机备份保留）"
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
        case "salamander": return isEnglish ? "Salamander Grand (AVAudioEngine)" : "Salamander 真实采样"
        case "loading": return isEnglish ? "Loading Samples…" : "采样加载中…"
        default: return isEnglish ? "Harmonic Synth" : "物理谐波合成"
        }
    }

    private func cameraLabel(_ preset: CameraPreset) -> String {
        switch preset {
        case .classic: return isEnglish ? "Classic" : "经典"
        case .performer: return isEnglish ? "Performer" : "演奏者"
        case .cinematic: return isEnglish ? "Cinematic" : "电影"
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
