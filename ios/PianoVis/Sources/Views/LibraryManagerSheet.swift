import SwiftUI
import UIKit
import UniformTypeIdentifiers

struct ExportedLibraryShareItem: Identifiable {
    let id = UUID()
    let url: URL
}

struct LibraryManagerSheet: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.dismiss) private var dismiss

    @ObservedObject var appVM: AppViewModel

    @State private var urlInput: String = ""
    @State private var selectedMode: LibraryImportMode = .auto
    @State private var showLibraryFileImporter = false
    @State private var showMidiImporter = false
    @State private var showResetConfirmation = false
    @State private var showImportGuide = false

    private var isEnglish: Bool { appVM.isEnglish }
    private var activeLibrary: LibraryInfo? {
        appVM.libraryInfo ?? CatalogStore.shared.libraryInfo
    }

    private var formattedSongCount: String {
        let count = activeLibrary?.songCount ?? appVM.catalogEntries.count
        return NumberFormatter.localizedString(from: NSNumber(value: count), number: .decimal)
    }

    private var libraryContentTypes: [UTType] {
        var types: [UTType] = []
        if let exported = UTType("com.ypw.pianovis.library") {
            types.append(exported)
        }
        if let byExtension = UTType(filenameExtension: "pvlib"), !types.contains(byExtension) {
            types.append(byExtension)
        }
        types.append(UTType.database)
        types.append(UTType.data)
        return types
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(spacing: 16) {
                        if let error = appVM.loadError {
                            statusBanner(
                                icon: "exclamationmark.triangle.fill",
                                tint: theme.rose,
                                message: error,
                                goldBorder: false
                            ) {
                                appVM.loadError = nil
                            }
                        }

                        if let message = appVM.libraryBannerMessage {
                            statusBanner(
                                icon: "checkmark.circle.fill",
                                tint: theme.emerald,
                                message: message,
                                goldBorder: true
                            ) {
                                appVM.libraryBannerMessage = nil
                            }
                        }

                        currentLibrarySection
                        iCloudSyncSection
                        importLibrarySection
                        importGuideSection
                            .id("importGuideSection")
                        importMidiSection

                        if activeLibrary?.isExternalLibrary == true {
                            resetLibrarySection
                        }
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 14)
                }
                .onAppear {
                    #if DEBUG
                    if ProcessInfo.processInfo.arguments.contains("-demoExpandImportGuide") {
                        showImportGuide = true
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                            withAnimation(.none) {
                                proxy.scrollTo("importGuideSection", anchor: .top)
                            }
                        }
                    }
                    #endif
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .background(theme.background.ignoresSafeArea())
            .navigationTitle(isEnglish ? "Score Library" : "曲库管理")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button(isEnglish ? "Done" : "完成") {
                        dismiss()
                    }
                    .foregroundColor(theme.gold)
                }
            }
        }
        .preferredColorScheme(theme.colorScheme)
        .presentationDragIndicator(.visible)
        .sheet(item: $appVM.exportedLibraryItem) { item in
            ActivityShareSheet(activityItems: [item.url]) {
                appVM.finishLibraryExport()
            }
            .presentationDetents([.medium, .large])
        }
        .confirmationDialog(
            isEnglish ? "Reset to Built-in Library?" : "确认恢复内置曲库？",
            isPresented: $showResetConfirmation,
            titleVisibility: .visible
        ) {
            Button(
                isEnglish ? "Reset to 986 Built-in Pieces" : "恢复为内置 986 首曲库",
                role: .destructive
            ) {
                HapticsManager.selection()
                appVM.resetToBuiltInLibrary()
            }
            Button(isEnglish ? "Cancel" : "取消", role: .cancel) {}
        } message: {
            Text(
                isEnglish
                    ? "The active external library pack will be cleared and switched back to the built-in 986 pieces. Your preferences, play counts, and locally imported MIDI files will be preserved."
                    : "将清除当前外部曲库并切回应用内置的 986 首曲目。您的界面设置、播放计数以及本地导入的 MIDI 曲目均会保留。"
            )
        }
    }

    // MARK: - Section 1: Current Library Status

    private var currentLibrarySection: some View {
        let isExternal = activeLibrary?.isExternalLibrary == true
        let badgeColor = isExternal ? theme.goldBright : theme.emerald
        let badgeText = isExternal
            ? (isEnglish ? "External Library" : "外部曲库")
            : (isEnglish ? "Built-in Library" : "内置曲库")
        let nonZeroCategories = SongCategory.allCases.filter { appVM.categoryCount($0) > 0 }

        return sectionCard(title: isEnglish ? "Current Library" : "当前曲库状态") {
            HStack(alignment: .center, spacing: 8) {
                Text(badgeText)
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(badgeColor)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(badgeColor.opacity(0.14)))
                    .overlay(Capsule().strokeBorder(badgeColor.opacity(0.35), lineWidth: 0.8))

                Spacer(minLength: 4)

                if let info = activeLibrary {
                    Text(displayVersion(info.version))
                        .font(PianoFont.mono(11, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                }
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(activeLibrary?.displayName(isEnglish: isEnglish) ?? (isEnglish ? "Built-in Library" : "内置曲库"))
                    .font(PianoFont.display(18, weight: .bold))
                    .foregroundColor(theme.textPrimary)

                if let info = activeLibrary, !info.builtAt.isEmpty {
                    Text(isEnglish ? "Built: \(displayBuiltAt(info.builtAt))" : "构建日期：\(displayBuiltAt(info.builtAt))")
                        .font(.system(size: 11))
                        .foregroundColor(theme.textMuted)
                }
            }

            HStack(spacing: 10) {
                statTile(
                    label: isEnglish ? "Pieces" : "总曲目",
                    value: formattedSongCount
                )
                statTile(
                    label: isEnglish ? "Size" : "库大小",
                    value: formattedFileSize(activeLibrary?.fileSizeBytes ?? 0)
                )
                if let info = activeLibrary {
                    statTile(
                        label: isEnglish ? "Schema" : "格式版本",
                        value: "V\(info.schemaVersion)"
                    )
                }
            }

            if !nonZeroCategories.isEmpty {
                Divider().overlay(theme.borderSubtle)

                VStack(alignment: .leading, spacing: 7) {
                    Text(isEnglish ? "Categories" : "分类统计")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textSecondary)

                    LibraryChipFlowLayout(horizontalSpacing: 6, verticalSpacing: 6) {
                        ForEach(nonZeroCategories, id: \.self) { category in
                            HStack(spacing: 4) {
                                Text(category.shortLabel(isEnglish: isEnglish))
                                    .font(.system(size: 11.5, weight: .medium))
                                    .foregroundColor(theme.textPrimary)
                                Text("\(appVM.categoryCount(category))")
                                    .font(PianoFont.mono(10.5, weight: .bold))
                                    .foregroundColor(theme.goldBright)
                            }
                            .padding(.horizontal, 9)
                            .padding(.vertical, 4.5)
                            .background(
                                Capsule()
                                    .fill(theme.isDark ? Color.white.opacity(0.06) : Color.black.opacity(0.04))
                            )
                            .overlay(
                                Capsule()
                                    .strokeBorder(theme.borderHairline, lineWidth: 0.7)
                            )
                        }
                    }
                }
            }

            if let packs = activeLibrary?.packs, !packs.isEmpty {
                Divider().overlay(theme.borderSubtle)

                VStack(alignment: .leading, spacing: 8) {
                    Text(isEnglish ? "Installed Packs (\(packs.count))" : "已安装曲库包（\(packs.count)）")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textSecondary)

                    ForEach(packs) { pack in
                        packRow(pack)
                    }
                }
            }

            Divider().overlay(theme.borderSubtle)

            Button {
                HapticsManager.selection()
                appVM.exportCurrentLibrary()
            } label: {
                HStack(spacing: 8) {
                    if appVM.isExportingLibrary {
                        ProgressView()
                            .scaleEffect(0.75)
                            .tint(theme.goldBright)
                        Text(isEnglish ? "Preparing SQLite File…" : "正在准备曲库文件…")
                            .font(.system(size: 12.5, weight: .semibold))
                    } else {
                        Image(systemName: "square.and.arrow.up")
                            .font(.system(size: 13, weight: .semibold))
                        Text(isEnglish ? "Export Current Library (.sqlite)" : "导出当前曲库（.sqlite）")
                            .font(.system(size: 12.5, weight: .semibold))
                    }
                    Spacer()
                    if !appVM.isExportingLibrary {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundColor(theme.textMuted)
                    }
                }
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.goldSoft.opacity(0.65))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderGold.opacity(0.65), lineWidth: 0.8)
                )
            }
            .buttonStyle(.plain)
            .disabled(appVM.isExportingLibrary || appVM.isImportingLibrary)
            .opacity((appVM.isExportingLibrary || appVM.isImportingLibrary) ? 0.65 : 1.0)
        }
    }

    private func statTile(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label)
                .font(.system(size: 10.5, weight: .medium))
                .foregroundColor(theme.textMuted)
                .lineLimit(1)
            Text(value)
                .font(PianoFont.mono(14, weight: .bold))
                .foregroundColor(theme.goldBright)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .background(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(theme.isDark ? Color.white.opacity(0.045) : Color.black.opacity(0.03))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(theme.borderHairline, lineWidth: 0.7)
        )
    }

    private static let packDateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    private static let isoFormatterWithFractional: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    private static let isoFormatterBasic: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter
    }()

    private func packRow(_ pack: LibraryPackRecord) -> some View {
        let packName = isEnglish
            ? (pack.nameEn.isEmpty ? pack.nameZh : pack.nameEn)
            : (pack.nameZh.isEmpty ? pack.nameEn : pack.nameZh)
        let installedText = Self.packDateFormatter.string(from: pack.installedAt)
        let formattedCount = NumberFormatter.localizedString(from: NSNumber(value: pack.songCount), number: .decimal)

        return HStack(alignment: .top, spacing: 10) {
            Image(systemName: "shippingbox.fill")
                .font(.system(size: 13))
                .foregroundColor(theme.gold)
                .padding(.top, 2)

            VStack(alignment: .leading, spacing: 5) {
                Text(packName)
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(theme.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)

                LibraryChipFlowLayout(horizontalSpacing: 6, verticalSpacing: 4) {
                    Text(displayEditionLabel(pack.edition))
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(
                            Capsule()
                                .fill(theme.isDark ? Color.white.opacity(0.06) : Color.black.opacity(0.045))
                        )

                    Text(displayVersion(pack.version))
                        .font(PianoFont.mono(10, weight: .medium))
                        .foregroundColor(theme.textMuted)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)

                    if !installedText.isEmpty {
                        Text(installedText)
                            .font(PianoFont.mono(10, weight: .regular))
                            .foregroundColor(theme.textMuted)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Text(isEnglish ? formattedCount : "\(formattedCount) 首")
                .font(PianoFont.mono(11, weight: .bold))
                .foregroundColor(theme.goldBright)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 7)
                .padding(.vertical, 3)
                .background(Capsule().fill(theme.goldSoft))
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 9)
        .background(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(theme.isDark ? Color.white.opacity(0.035) : Color.black.opacity(0.025))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(theme.borderSubtle, lineWidth: 0.7)
        )
    }

    // MARK: - Section 1.5: iCloud Sync

    private var iCloudSyncSection: some View {
        let badge: (text: String, color: Color, icon: String) = {
            switch appVM.iCloudSyncState {
            case .unavailable:
                return (
                    isEnglish ? "Not Signed In" : "未登录 iCloud",
                    theme.textMuted,
                    "icloud.slash"
                )
            case .idle:
                return (
                    isEnglish ? "Ready" : "已就绪",
                    theme.gold,
                    "icloud"
                )
            case .syncing:
                return (
                    isEnglish ? "Syncing…" : "同步中…",
                    theme.goldBright,
                    "arrow.triangle.2.circlepath.icloud"
                )
            case .synced:
                return (
                    isEnglish ? "Synced" : "已自动同步",
                    theme.emerald,
                    "checkmark.icloud.fill"
                )
            case .error:
                return (
                    isEnglish ? "Sync Issue" : "同步异常",
                    theme.rose,
                    "exclamationmark.icloud.fill"
                )
            }
        }()

        let isSyncing: Bool = {
            if case .syncing = appVM.iCloudSyncState { return true }
            return false
        }()

        return sectionCard(title: isEnglish ? "iCloud Sync" : "iCloud 云同步") {
            HStack(spacing: 8) {
                HStack(spacing: 5) {
                    Image(systemName: badge.icon)
                        .font(.system(size: 12, weight: .semibold))
                    Text(badge.text)
                        .font(.system(size: 11, weight: .bold))
                }
                .foregroundColor(badge.color)
                .padding(.horizontal, 9)
                .padding(.vertical, 4)
                .background(Capsule().fill(badge.color.opacity(0.14)))
                .overlay(Capsule().strokeBorder(badge.color.opacity(0.35), lineWidth: 0.8))

                Spacer(minLength: 4)

                if let lastDate = appVM.lastICloudSyncDate {
                    Text(Self.syncTimeFormatter.string(from: lastDate))
                        .font(PianoFont.mono(10.5, weight: .medium))
                        .foregroundColor(theme.textMuted)
                }
            }

            if case .syncing(let progress, let detailZh, let detailEn) = appVM.iCloudSyncState {
                VStack(alignment: .leading, spacing: 5) {
                    Text(isEnglish ? detailEn : detailZh)
                        .font(.system(size: 11.5, weight: .medium))
                        .foregroundColor(theme.goldBright)
                    if let progress {
                        ProgressView(value: progress)
                            .tint(theme.goldBright)
                    } else {
                        ProgressView()
                            .tint(theme.goldBright)
                    }
                }
            } else if case .error(let msg) = appVM.iCloudSyncState, appVM.iCloudManualFeedback != msg {
                Text(msg)
                    .font(.system(size: 11.5))
                    .foregroundColor(theme.rose)
            }

            Text(
                isEnglish
                    ? "Like GarageBand, your imported libraries, MIDI pieces, settings, and play counts automatically sync across devices signed in with the same Apple ID. You can drop files into Files → iCloud Drive → PianoVis and tap Sync Now — imported libraries are moved into private sync storage to avoid duplicate space."
                    : "与库乐队体验一致：已导入的曲库、本地 MIDI、演奏设置与播放次数会在同一 Apple ID 的设备间及换机时自动同步。可将文件放入「文件 → iCloud 云盘 → PianoVis」后点「立即同步」；导入后会自动收纳至私有同步空间，避免双份占用云盘。"
            )
            .font(.system(size: 11.5))
            .lineSpacing(3)
            .foregroundColor(theme.textSecondary)

            Divider().overlay(theme.borderSubtle)

            Toggle(
                isOn: Binding(
                    get: { appVM.iCloudLibrarySyncEnabled },
                    set: { next in
                        HapticsManager.selection()
                        appVM.setICloudLibrarySyncEnabled(next)
                    }
                )
            ) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(isEnglish ? "Sync External Library via iCloud" : "通过 iCloud 同步外部曲库")
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Text(isEnglish ? "Disable to save iCloud Drive space; settings & MIDI still sync" : "关闭可节省云盘空间，仍保留设置与 MIDI 同步")
                        .font(.system(size: 11))
                        .foregroundColor(theme.textMuted)
                }
            }
            .tint(theme.gold)

            Button {
                HapticsManager.selection()
                appVM.triggerICloudSyncNow()
            } label: {
                HStack(spacing: 6) {
                    if isSyncing {
                        ProgressView()
                            .scaleEffect(0.75)
                            .tint(theme.goldBright)
                        Text(isEnglish ? "Syncing…" : "正在同步…")
                            .font(.system(size: 12.5, weight: .bold))
                    } else {
                        Image(systemName: "arrow.triangle.2.circlepath")
                            .font(.system(size: 12, weight: .semibold))
                        Text(isEnglish ? "Sync Now" : "立即同步")
                            .font(.system(size: 12.5, weight: .bold))
                    }
                }
                .foregroundColor(theme.goldBright)
                .frame(maxWidth: .infinity)
                .frame(height: 36)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.goldSoft.opacity(0.8))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderGold.opacity(0.7), lineWidth: 0.8)
                )
            }
            .buttonStyle(.plain)
            .disabled(isSyncing)
            .opacity(isSyncing ? 0.72 : 1.0)

            if let feedback = appVM.iCloudManualFeedback, !feedback.isEmpty {
                let feedbackColor = appVM.iCloudManualFeedbackIsError ? theme.rose : theme.emerald
                let feedbackIcon = appVM.iCloudManualFeedbackIsError
                    ? "exclamationmark.circle.fill"
                    : "checkmark.circle.fill"
                HStack(alignment: .top, spacing: 6) {
                    Image(systemName: feedbackIcon)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(feedbackColor)
                        .padding(.top, 1.5)
                    Text(feedback)
                        .font(.system(size: 11.5, weight: .medium))
                        .lineSpacing(2.5)
                        .foregroundColor(feedbackColor)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .fill(feedbackColor.opacity(0.10))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .strokeBorder(feedbackColor.opacity(0.28), lineWidth: 0.75)
                )
            }
        }
    }

    private static let syncTimeFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "MM-dd HH:mm:ss"
        return formatter
    }()

    // MARK: - Section 2: Import External Library

    private var importLibrarySection: some View {
        let pendingRaw = appVM.pendingImportURL?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let trimmedURL = urlInput.trimmingCharacters(in: .whitespacesAndNewlines)

        return sectionCard(title: isEnglish ? "Import External Library" : "导入外部曲库") {
            if !pendingRaw.isEmpty {
                pendingURLConfirmationCard(pendingRaw)
                Divider().overlay(theme.borderSubtle)
            }

            VStack(alignment: .leading, spacing: 8) {
                Text(isEnglish ? "Import Mode" : "导入模式")
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: $selectedMode) {
                    Text(isEnglish ? "Auto" : "自动识别").tag(LibraryImportMode.auto)
                    Text(isEnglish ? "Merge" : "合并去重").tag(LibraryImportMode.merge)
                    Text(isEnglish ? "Replace" : "整库替换").tag(LibraryImportMode.replace)
                }
                .pickerStyle(.segmented)
                .disabled(appVM.isImportingLibrary)

                Text(importModeHint(selectedMode))
                    .font(.system(size: 11))
                    .foregroundColor(theme.textMuted)
            }

            Divider().overlay(theme.borderSubtle)

            Button {
                HapticsManager.selection()
                showLibraryFileImporter = true
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "doc.badge.plus")
                        .font(.system(size: 14, weight: .semibold))
                    Text(isEnglish ? "Import Local Library (.sqlite)" : "选择本地曲库文件（.sqlite）")
                        .font(.system(size: 13, weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    Spacer()
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                }
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 12)
                .padding(.vertical, 11)
                .background(
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .fill(theme.goldSoft.opacity(0.8))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .strokeBorder(theme.borderGold.opacity(0.75), lineWidth: 0.9)
                )
            }
            .buttonStyle(.plain)
            .disabled(appVM.isImportingLibrary)
            .fileImporter(
                isPresented: $showLibraryFileImporter,
                allowedContentTypes: libraryContentTypes,
                allowsMultipleSelection: false
            ) { result in
                switch result {
                case .success(let urls):
                    if let url = urls.first {
                        appVM.importLibraryFile(from: url, mode: selectedMode)
                    }
                case .failure(let error):
                    appVM.loadError = isEnglish
                        ? "Failed to open library file: \(error.localizedDescription)"
                        : "打开曲库文件失败：\(error.localizedDescription)"
                }
            }

            Divider().overlay(theme.borderSubtle)

            VStack(alignment: .leading, spacing: 9) {
                Text(isEnglish ? "Import from URL" : "通过链接下载导入")
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                HStack(spacing: 8) {
                    Image(systemName: "link")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundColor(theme.gold)

                    TextField("https://example.com/library.sqlite", text: $urlInput)
                        .font(PianoFont.mono(12, weight: .regular))
                        .foregroundColor(theme.textPrimary)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .disabled(appVM.isImportingLibrary)

                    if !urlInput.isEmpty && !appVM.isImportingLibrary {
                        Button {
                            urlInput = ""
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 14))
                                .foregroundColor(theme.textMuted)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(isEnglish ? "Clear URL" : "清空链接")
                    }

                    Button {
                        HapticsManager.selection()
                        if let pasted = UIPasteboard.general.string {
                            urlInput = pasted.trimmingCharacters(in: .whitespacesAndNewlines)
                        }
                    } label: {
                        Text(isEnglish ? "Paste" : "粘贴")
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(theme.goldBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 5)
                            .background(Capsule().fill(theme.goldSoft))
                    }
                    .buttonStyle(.plain)
                    .disabled(appVM.isImportingLibrary)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.isDark ? Color.black.opacity(0.32) : Color.black.opacity(0.045))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.9)
                )

                Button {
                    HapticsManager.selection()
                    appVM.importLibraryFromURL(trimmedURL, mode: selectedMode)
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "arrow.down.circle.fill")
                            .font(.system(size: 13.5, weight: .semibold))
                        Text(isEnglish ? "Download & Import" : "下载并导入")
                            .font(.system(size: 13, weight: .bold))
                    }
                    .foregroundColor(trimmedURL.isEmpty || appVM.isImportingLibrary ? theme.textMuted : Color(hex: 0x0A0C12))
                    .frame(maxWidth: .infinity)
                    .frame(height: 38)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(
                                trimmedURL.isEmpty || appVM.isImportingLibrary
                                    ? AnyShapeStyle(theme.surfaceHover)
                                    : AnyShapeStyle(LinearGradient(colors: [theme.goldBright, theme.gold], startPoint: .topLeading, endPoint: .bottomTrailing))
                            )
                    )
                }
                .buttonStyle(.plain)
                .disabled(trimmedURL.isEmpty || appVM.isImportingLibrary)

                if appVM.isImportingLibrary {
                    importProgressView
                }
            }

            Text(
                isEnglish
                    ? "Supports standard SQLite library files (.sqlite; compatible with .pvlib / .db) and manifest JSON links. Network requests are sent only when you tap Download & Import or confirm an incoming link. Merging deduplicates automatically by song ID and content hash."
                    : "支持标准 SQLite 曲库文件（.sqlite，兼容 .pvlib / .db 后缀）与清单 JSON 链接。应用仅在您点击「下载并导入」或确认外部链接时发起单次请求；合并模式会按曲目编号与内容摘要自动去重，不产生重复数据。"
            )
            .font(.system(size: 11))
            .foregroundColor(theme.textMuted)
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func pendingURLConfirmationCard(_ rawURL: String) -> some View {
        let parsed = URL(string: rawURL)
        let hostText = parsed?.host ?? (isEnglish ? "Unknown host" : "未知主机")
        let fullPath: String = {
            guard let parsed else { return rawURL }
            let path = parsed.path.isEmpty ? "/" : parsed.path
            if let query = parsed.query, !query.isEmpty {
                return "\(path)?\(query)"
            }
            return path
        }()

        return VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Image(systemName: "link.badge.plus")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundColor(theme.goldBright)
                Text(isEnglish ? "Confirm External Library Link" : "确认外部曲库下载链接")
                    .font(.system(size: 13.5, weight: .bold))
                    .foregroundColor(theme.textPrimary)
            }

            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .top, spacing: 6) {
                    Text(isEnglish ? "Host:" : "主机：")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                    Text(hostText)
                        .font(PianoFont.mono(11.5, weight: .semibold))
                        .foregroundColor(theme.goldBright)
                }
                HStack(alignment: .top, spacing: 6) {
                    Text(isEnglish ? "Path:" : "路径：")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                    Text(fullPath)
                        .font(PianoFont.mono(11, weight: .regular))
                        .foregroundColor(theme.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }

            HStack(spacing: 8) {
                Button {
                    HapticsManager.selection()
                    appVM.importLibraryFromURL(rawURL, mode: selectedMode)
                } label: {
                    Text(isEnglish ? "Confirm & Import" : "确认下载并导入")
                        .font(.system(size: 12.5, weight: .bold))
                        .foregroundColor(Color(hex: 0x0A0C12))
                        .frame(maxWidth: .infinity)
                        .frame(height: 36)
                        .background(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .fill(LinearGradient(colors: [theme.goldBright, theme.gold], startPoint: .topLeading, endPoint: .bottomTrailing))
                        )
                }
                .buttonStyle(.plain)
                .disabled(appVM.isImportingLibrary)

                Button {
                    HapticsManager.selection()
                    appVM.pendingImportURL = nil
                } label: {
                    Text(isEnglish ? "Cancel" : "取消")
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textSecondary)
                        .padding(.horizontal, 14)
                        .frame(height: 36)
                        .background(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .fill(theme.surfaceHover)
                        )
                }
                .buttonStyle(.plain)
                .disabled(appVM.isImportingLibrary)
            }
        }
        .padding(12)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(theme.goldSoft.opacity(theme.isDark ? 0.5 : 0.7))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(theme.borderGold, lineWidth: 1)
        )
    }

    private var importProgressView: some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 8) {
                if let progress = appVM.libraryImportProgress {
                    let clamped = min(max(progress, 0.0), 1.0)
                    ProgressView(value: clamped)
                        .tint(theme.gold)
                    Text("\(Int((clamped * 100).rounded()))%")
                        .font(PianoFont.mono(11, weight: .bold))
                        .foregroundColor(theme.goldBright)
                        .frame(width: 38, alignment: .trailing)
                } else {
                    ProgressView()
                        .tint(theme.gold)
                    Text(isEnglish ? "Working…" : "处理中…")
                        .font(.system(size: 11.5, weight: .medium))
                        .foregroundColor(theme.textSecondary)
                    Spacer()
                }
            }

            HStack(spacing: 8) {
                if let status = appVM.libraryImportStatusText, !status.isEmpty {
                    Text(status)
                        .font(.system(size: 11))
                        .foregroundColor(theme.textSecondary)
                        .lineLimit(2)
                }
                Spacer(minLength: 4)
                Button {
                    HapticsManager.selection()
                    appVM.cancelLibraryImport()
                } label: {
                    Text(isEnglish ? "Cancel" : "取消")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.rose)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(Capsule().fill(theme.rose.opacity(0.14)))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(10)
        .background(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .fill(theme.isDark ? Color.white.opacity(0.04) : Color.black.opacity(0.03))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10, style: .continuous)
                .strokeBorder(theme.borderGold.opacity(0.5), lineWidth: 0.8)
        )
    }

    // MARK: - Section 2.5: Supported Formats & Import Guide

    private var importGuideSection: some View {
        sectionCard(title: isEnglish ? "Supported Formats & Guide" : "支持格式与导入引导") {
            Button {
                HapticsManager.selection()
                withAnimation(.easeInOut(duration: 0.2)) {
                    showImportGuide.toggle()
                }
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: "questionmark.circle")
                        .font(.system(size: 13.5, weight: .semibold))
                        .foregroundColor(theme.gold)
                    Text(isEnglish ? "View supported formats & 3 import ways" : "查看支持的文件格式与三种导入方式")
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    Spacer()
                    Image(systemName: "chevron.down")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                        .rotationEffect(.degrees(showImportGuide ? 180 : 0))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if showImportGuide {
                Divider().overlay(theme.borderSubtle)

                VStack(alignment: .leading, spacing: 10) {
                    guideGroupTitle(isEnglish ? "SUPPORTED FORMATS" : "支持格式")

                    guideRow(
                        badge: ".sqlite",
                        detail: isEnglish
                            ? "Standard SQLite library file (compatible with .pvlib / .db extensions — all use the same format). Validated before loading so corrupted files never overwrite your library."
                            : "标准 SQLite 曲库文件（兼容 .pvlib / .db 后缀，本质为同一种文件）。导入前会完整校验，损坏文件不会覆盖现有曲库。"
                    )
                    guideRow(
                        badge: "URL / .json",
                        detail: isEnglish
                            ? "Direct HTTPS link to a library file or manifest JSON with SHA-256 verification. Also supports pianovis://import?url= links with confirmation."
                            : "直链曲库文件或清单 JSON（自动校验 SHA-256）。也支持通过 pianovis://import?url= 唤起确认导入。"
                    )
                    guideRow(
                        badge: ".mid / .midi",
                        detail: isEnglish
                            ? "Standard MIDI (SMF 0 / 1). Automatically reads tempo, meter, key signature, sustain pedal, and computes hands & fingering. SMPTE / MusicXML / ABC are not supported yet."
                            : "标准 MIDI（SMF 0 / 1），自动识别速度、拍号、调号与延音踏板并分轨左右手与指法。暂不支持 SMPTE / MusicXML / ABC。"
                    )

                    Divider().overlay(theme.borderSubtle)

                    guideGroupTitle(isEnglish ? "3 EASY WAYS TO IMPORT" : "三种导入方式")

                    guideBullet(isEnglish ? "1. Pick a local file or paste a URL right here." : "1. 在本页直接选择本地文件，或粘贴曲库链接下载导入。")
                    guideBullet(isEnglish ? "2. Open .sqlite or .mid files with PianoVis from Files, Safari, or AirDrop." : "2. 在「文件」、Safari 或隔空投送中直接选择用 PianoVis 打开。")
                    guideBullet(isEnglish ? "3. Drop files into Files → iCloud Drive → PianoVis to import and sync across devices automatically (libraries are moved into private sync storage without duplicate copies)." : "3. 放入「文件 → iCloud 云盘 → PianoVis」自动导入并跨设备同步（曲库导入后会自动收纳至私有同步空间，不重复占用云盘）。")

                    Divider().overlay(theme.borderSubtle)

                    guideGroupTitle(isEnglish ? "MODE, BACKUP & SAFETY" : "模式、备份与安全说明")

                    guideBullet(isEnglish ? "Auto mode replaces on standard library packs and merges/deduplicates on expansion packs by song ID and content hash." : "「自动识别」会在导入标准曲库包时整库替换，导入扩展包时按编号与内容摘要合并去重。")
                    guideBullet(isEnglish ? "Tap Export Current Library (.sqlite) above anytime to back up via Files, AirDrop, or Share Sheet." : "可随时在上方点击「导出当前曲库（.sqlite）」，通过隔空投送或存储到「文件」备份与分享。")
                    guideBullet(isEnglish ? "You can reset to the built-in library anytime while keeping settings, play counts, and MIDI pieces." : "随时可一键恢复内置曲库，界面设置、播放计数与已导入 MIDI 均会保留。")
                }
            }
        }
    }

    private func guideGroupTitle(_ title: String) -> some View {
        Text(title)
            .font(.system(size: 10.5, weight: .bold))
            .tracking(0.5)
            .foregroundColor(theme.gold)
    }

    private func guideRow(badge: String, detail: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(badge)
                .font(PianoFont.mono(10.5, weight: .bold))
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 7)
                .padding(.vertical, 2.5)
                .background(RoundedRectangle(cornerRadius: 6, style: .continuous).fill(theme.goldSoft))
            Text(detail)
                .font(.system(size: 11.5))
                .lineSpacing(3)
                .foregroundColor(theme.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func guideBullet(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 11.5))
            .lineSpacing(3)
            .foregroundColor(theme.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }

    // MARK: - Section 3: Import Single MIDI

    private var importMidiSection: some View {
        sectionCard(title: isEnglish ? "Import Single MIDI" : "导入单首 MIDI") {
            VStack(alignment: .leading, spacing: 10) {
                Text(
                    appVM.isICloudAvailable
                        ? (isEnglish
                            ? "Open a local .mid or .midi file to play right away. Imported MIDI pieces sync across your devices via iCloud and are kept when resetting to the built-in library."
                            : "打开 .mid 或 .midi 文件即可直接播放。导入的单曲会随 iCloud 自动同步到同账号设备，恢复内置曲库时不会被清除。")
                        : (isEnglish
                            ? "Open a local .mid or .midi file to play right away. Imported MIDI pieces are stored on device and kept when resetting to the built-in library."
                            : "打开 .mid 或 .midi 文件即可直接播放。导入的单曲保存在本机，恢复内置曲库时不会被清除。")
                )
                .font(.system(size: 11.5))
                .foregroundColor(theme.textMuted)
                .fixedSize(horizontal: false, vertical: true)

                Button {
                    HapticsManager.selection()
                    showMidiImporter = true
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "pianokeys")
                            .font(.system(size: 14, weight: .semibold))
                        Text(isEnglish ? "Choose MIDI File" : "选择本地 MIDI 文件")
                            .font(.system(size: 13, weight: .semibold))
                        Spacer()
                        Image(systemName: "chevron.right")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundColor(theme.textMuted)
                    }
                    .foregroundColor(theme.textPrimary)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 11)
                    .background(
                        RoundedRectangle(cornerRadius: 11, style: .continuous)
                            .fill(theme.isDark ? Color.white.opacity(0.055) : Color.black.opacity(0.035))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 11, style: .continuous)
                            .strokeBorder(theme.borderHairline, lineWidth: 0.9)
                    )
                }
                .buttonStyle(.plain)
                .fileImporter(
                    isPresented: $showMidiImporter,
                    allowedContentTypes: [UTType.midi],
                    allowsMultipleSelection: false
                ) { result in
                    switch result {
                    case .success(let urls):
                        if let url = urls.first {
                            appVM.importMidiFile(from: url)
                            if appVM.loadError == nil {
                                dismiss()
                            }
                        }
                    case .failure(let error):
                        appVM.loadError = isEnglish
                            ? "Failed to open MIDI file: \(error.localizedDescription)"
                            : "打开 MIDI 文件失败：\(error.localizedDescription)"
                    }
                }
            }
        }
    }

    // MARK: - Section 4: Reset to Built-in Library

    private var resetLibrarySection: some View {
        sectionCard(title: isEnglish ? "Restore Built-in Library" : "恢复内置曲库") {
            VStack(alignment: .leading, spacing: 10) {
                Text(
                    isEnglish
                        ? "Remove the external library pack and return to the built-in 986 pieces. Settings, play counts, and imported MIDI files remain intact."
                        : "移除当前外部曲库并恢复为应用内置的 986 首曲目。设置、播放计数与已导入的 MIDI 文件均会保留。"
                )
                .font(.system(size: 11.5))
                .foregroundColor(theme.textMuted)
                .fixedSize(horizontal: false, vertical: true)

                Button {
                    HapticsManager.selection()
                    showResetConfirmation = true
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "arrow.counterclockwise")
                            .font(.system(size: 13, weight: .semibold))
                        Text(isEnglish ? "Reset to Built-in Library" : "恢复内置曲库")
                            .font(.system(size: 13, weight: .bold))
                    }
                    .foregroundColor(theme.rose)
                    .frame(maxWidth: .infinity)
                    .frame(height: 38)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(theme.rose.opacity(0.08))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(theme.rose.opacity(0.55), lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
                .disabled(appVM.isImportingLibrary)
            }
        }
    }

    // MARK: - Helpers

    private func statusBanner(
        icon: String,
        tint: Color,
        message: String,
        goldBorder: Bool,
        onDismiss: @escaping () -> Void
    ) -> some View {
        HStack(spacing: 8) {
            Image(systemName: icon)
                .foregroundColor(tint)
            Text(message)
                .font(.system(size: 12.5, weight: .medium))
                .foregroundColor(theme.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 4)
            Button(action: onDismiss) {
                Image(systemName: "xmark")
                    .font(.system(size: 11.5, weight: .bold))
                    .foregroundColor(theme.textMuted)
            }
            .buttonStyle(.plain)
        }
        .padding(12)
        .glassCard(theme: theme, cornerRadius: 12, goldBorder: goldBorder)
    }

    private func importModeHint(_ mode: LibraryImportMode) -> String {
        switch mode {
        case .auto:
            return isEnglish
                ? "Automatically replaces on standard library packs and merges on expansion packs."
                : "标准曲库包自动整库替换，扩展包自动按编号合并去重。"
        case .merge:
            return isEnglish
                ? "Adds new pieces into the current library while skipping duplicate IDs and hashes."
                : "将新曲目并入当前曲库，自动跳过重复编号与相同内容摘要。"
        case .replace:
            return isEnglish
                ? "Replaces the active catalog with the imported library pack."
                : "使用新导入的曲库包完整替换当前曲库目录。"
        }
    }

    private func displayEditionLabel(_ edition: String) -> String {
        switch edition.lowercased() {
        case "public-domain", "builtin":
            return isEnglish ? "Built-in" : "内置"
        case "full":
            return isEnglish ? "External" : "外部"
        case "expansion":
            return isEnglish ? "Expansion" : "扩展"
        case "merged":
            return isEnglish ? "Merged" : "合并"
        default:
            return edition
        }
    }

    private func displayVersion(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return "—" }
        if trimmed.hasPrefix("v") || trimmed.hasPrefix("V") {
            return "v\(trimmed.dropFirst())"
        }
        return "v\(trimmed)"
    }

    private func displayBuiltAt(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if let date = Self.isoFormatterWithFractional.date(from: trimmed) ?? Self.isoFormatterBasic.date(from: trimmed) {
            return Self.packDateFormatter.string(from: date)
        }
        return trimmed
    }

    private func formattedFileSize(_ bytes: Int64) -> String {
        guard bytes > 0 else { return "—" }
        return ByteCountFormatter.string(fromByteCount: bytes, countStyle: .file)
    }

    private func sectionCard<Content: View>(title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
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
}

private struct LibraryChipFlowLayout: Layout {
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

private struct ActivityShareSheet: UIViewControllerRepresentable {
    let activityItems: [Any]
    let onComplete: () -> Void

    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
        controller.completionWithItemsHandler = { _, _, _, _ in
            DispatchQueue.main.async {
                onComplete()
            }
        }
        return controller
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
