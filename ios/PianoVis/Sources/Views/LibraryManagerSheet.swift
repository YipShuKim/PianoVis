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

    @State private var selectedMode: LibraryImportMode = .auto
    @State private var showLibraryFileImporter = false
    @State private var showMidiImporter = false
    @State private var showResetConfirmation = false
    @State private var showImportGuide = false

    private var language: AppLanguage { appVM.language }
    private var activeLibrary: LibraryInfo? {
        appVM.libraryInfo ?? CatalogStore.shared.libraryInfo
    }

    private var formattedSongCount: String {
        let count = activeLibrary?.songCount ?? appVM.catalogEntries.count
        return count.formatted(.number.locale(language.locale))
    }

    private var libraryContentTypes: [UTType] {
        var types: [UTType] = []
        if let exported = UTType("com.ypw.pianovis.library") {
            types.append(exported)
        }
        if let byExtension = UTType(filenameExtension: "pianodb"), !types.contains(byExtension) {
            types.append(byExtension)
        }
        types.append(UTType.database)
        // Keep UTType.data as fallback for cross-app files without an indexed UTI.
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
            .navigationTitle(language.text("native.scoreLibrary"))
            .navigationBarTitleDisplayMode(.inline)
            .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
            .applyClearNavigationContainer()
            .applyHiddenNavigationBarBackground()
            .applyNativeVerticalToolbarBehavior()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    DuoNativeToolbarIconButton(systemImage: "xmark", accessibilityLabel: language.text("ui.common.dismiss")) {
                        dismiss()
                    }
                }
                .applyVerticalPreferredAxis()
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
            language.text("native.resetLibraryQuestion"),
            isPresented: $showResetConfirmation,
            titleVisibility: .visible
        ) {
            Button(
                language.text("native.resetLibrary"),
                role: .destructive
            ) {
                HapticsManager.selection()
                appVM.resetToBuiltInLibrary()
            }
            Button(language.text("native.cancel"), role: .cancel) {}
        } message: {
            Text(
                language.text("native.resetLibraryExplanation")
            )
        }
    }

    // MARK: - Section 1: Current Library Status

    private var currentLibrarySection: some View {
        let isExternal = activeLibrary?.isExternalLibrary == true
        let badgeColor = isExternal ? theme.goldBright : theme.emerald
        let badgeText = isExternal
            ? (language.text("native.externalLibrary"))
            : (language.text("native.builtInLibrary"))
        let nonZeroCategories = SongCategory.allCases.filter { appVM.categoryCount($0) > 0 }

        return sectionCard(title: language.text("native.currentLibrary")) {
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
                Text(activeLibrary?.displayName(language: language) ?? (language.text("native.builtInLibrary")))
                    .font(PianoFont.display(18, weight: .bold))
                    .foregroundColor(theme.textPrimary)

                if let info = activeLibrary, !info.builtAt.isEmpty {
                    Text(language.text("native.libraryBuiltAt", ["p0": String(displayBuiltAt(info.builtAt))]))
                        .font(.system(size: 11))
                        .foregroundColor(theme.textMuted)
                }
            }

            HStack(spacing: 10) {
                statTile(
                    label: language.text("native.pieces"),
                    value: formattedSongCount
                )
                statTile(
                    label: language.text("native.librarySize"),
                    value: formattedFileSize(activeLibrary?.fileSizeBytes ?? 0)
                )
                if let info = activeLibrary {
                    statTile(
                        label: language.text("native.librarySchema"),
                        value: "V\(info.schemaVersion)"
                    )
                }
            }

            if !nonZeroCategories.isEmpty {
                Divider().overlay(theme.borderSubtle)

                VStack(alignment: .leading, spacing: 7) {
                    Text(language.text("ui.home.categoriesAria"))
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundColor(theme.textSecondary)

                    LibraryChipFlowLayout(horizontalSpacing: 6, verticalSpacing: 6) {
                        ForEach(nonZeroCategories, id: \.self) { category in
                            HStack(spacing: 4) {
                                Text(category.shortLabel(language: language))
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
                    Text(language.text("native.installedPacks", ["p0": String(packs.count)]))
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
                        Text(language.text("native.preparingLibrary"))
                            .font(.system(size: 12.5, weight: .semibold))
                    } else {
                        Image(systemName: "square.and.arrow.up")
                            .font(.system(size: 13, weight: .semibold))
                        Text(language.text("native.exportLibrary"))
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
        let packName: String
        if ["public-domain", "builtin"].contains(pack.edition.lowercased()) {
            packName = language.text("native.builtInLibrary")
        } else if pack.nameEn.isEmpty && pack.nameZh.isEmpty {
            packName = language.text("native.importedLibrary")
        } else {
            packName = language == .simplifiedChinese
                ? (pack.nameZh.isEmpty ? pack.nameEn : pack.nameZh)
                : (pack.nameEn.isEmpty ? pack.nameZh : pack.nameEn)
        }
        let installedText = formattedLibraryDate(pack.installedAt)
        let formattedCount = pack.songCount.formatted(.number.locale(language.locale))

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

            Text(language.text("ui.home.songCountSuffix", ["count": formattedCount]))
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
                    language.text("native.notSignedIn"),
                    theme.textMuted,
                    "icloud.slash"
                )
            case .idle:
                return (
                    language.text("native.ready"),
                    theme.gold,
                    "icloud"
                )
            case .syncing:
                return (
                    language.text("native.syncing"),
                    theme.goldBright,
                    "arrow.triangle.2.circlepath.icloud"
                )
            case .synced:
                return (
                    language.text("native.synced"),
                    theme.emerald,
                    "checkmark.icloud.fill"
                )
            case .error:
                return (
                    language.text("native.syncIssue"),
                    theme.rose,
                    "exclamationmark.icloud.fill"
                )
            }
        }()

        let isSyncing: Bool = {
            if case .syncing = appVM.iCloudSyncState { return true }
            return false
        }()

        return sectionCard(title: language.text("native.iCloudSync")) {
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
                    Text(lastDate.formatted(.dateTime.month(.twoDigits).day(.twoDigits).hour().minute().second().locale(language.locale)))
                        .font(PianoFont.mono(10.5, weight: .medium))
                        .foregroundColor(theme.textMuted)
                }
            }

            if case .syncing(let progress, let message) = appVM.iCloudSyncState {
                VStack(alignment: .leading, spacing: 5) {
                    Text(message.text(language: language))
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
            } else if case .error(let msg) = appVM.iCloudSyncState, appVM.iCloudManualFeedback != msg.text(language: language) {
                Text(msg.text(language: language))
                    .font(.system(size: 11.5))
                    .foregroundColor(theme.rose)
            }

            Text(
                language.text("native.iCloudExplanation")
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
                    Text(language.text("native.syncExternalLibrary"))
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                    Text(language.text("native.syncExternalLibraryHint"))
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
                        Text(language.text("native.syncing"))
                            .font(.system(size: 12.5, weight: .bold))
                    } else {
                        Image(systemName: "arrow.triangle.2.circlepath")
                            .font(.system(size: 12, weight: .semibold))
                        Text(language.text("native.syncNow"))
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



    // MARK: - Section 2: Import External Library

    private var importLibrarySection: some View {
        sectionCard(title: language.text("native.importLibrary")) {
            VStack(alignment: .leading, spacing: 8) {
                Text(language.text("native.importMode"))
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(theme.textPrimary)

                Picker("", selection: $selectedMode) {
                    Text(language.text("native.autoImport")).tag(LibraryImportMode.auto)
                    Text(language.text("native.mergeLibrary")).tag(LibraryImportMode.merge)
                    Text(language.text("native.replaceLibrary")).tag(LibraryImportMode.replace)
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
                    Text(language.text("native.chooseLibrary"))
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
                    appVM.reportError(LocalizedMessage("native.openLibraryFailed"))
                }
            }

            if appVM.isImportingLibrary {
                importProgressView
            }

            Text(
                language.text("native.libraryFormatExplanation")
            )
            .font(.system(size: 11))
            .foregroundColor(theme.textMuted)
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var importProgressView: some View {
        HStack(spacing: 8) {
            ProgressView()
                .tint(theme.gold)
            Text(
                (appVM.libraryImportStatusText?.isEmpty == false)
                    ? appVM.libraryImportStatusText!
                    : (language.text("native.working"))
            )
            .font(.system(size: 11.5, weight: .medium))
            .foregroundColor(theme.textSecondary)
            .lineLimit(2)
            Spacer()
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
        sectionCard(title: language.text("native.importGuide")) {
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
                    Text(language.text("native.showImportGuide"))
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
                    guideGroupTitle(language.text("native.supportedFormats"))

                    guideRow(
                        badge: ".pianodb",
                        detail: language.text("native.pianodbFormatGuide")
                    )
                    guideRow(
                        badge: ".mid / .midi",
                        detail: language.text("native.midiFormatGuide")
                    )

                    Divider().overlay(theme.borderSubtle)

                    guideGroupTitle(language.text("native.threeImportWays"))

                    guideBullet(language.text("native.importWayOpen"))
                    guideBullet(language.text("native.importWayPicker"))
                    guideBullet(language.text("native.importWayCloud"))

                    Divider().overlay(theme.borderSubtle)

                    guideGroupTitle(language.text("native.importSafety"))

                    guideBullet(language.text("native.autoImportExplanation"))
                    guideBullet(language.text("native.exportLibraryGuide"))
                    guideBullet(language.text("native.resetLibraryGuide"))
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
        sectionCard(title: language.text("native.importSingleMIDI")) {
            VStack(alignment: .leading, spacing: 10) {
                Text(
                    appVM.isICloudAvailable
                        ? (language.text("native.importMIDICloudHint"))
                        : (language.text("native.importMIDILocalHint"))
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
                        Text(language.text("native.chooseMIDI"))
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
                        appVM.reportError(LocalizedMessage("native.openMIDIFailed"))
                    }
                }
            }
        }
    }

    // MARK: - Section 4: Reset to Built-in Library

    private var resetLibrarySection: some View {
        sectionCard(title: language.text("native.resetLibrary")) {
            VStack(alignment: .leading, spacing: 10) {
                Text(
                    language.text("native.resetLibraryExplanation")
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
                        Text(language.text("native.resetLibrary"))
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
            return language.text("native.autoImportHint")
        case .merge:
            return language.text("native.mergeLibraryHint")
        case .replace:
            return language.text("native.replaceLibraryHint")
        }
    }

    private func displayEditionLabel(_ edition: String) -> String {
        switch edition.lowercased() {
        case "public-domain", "builtin":
            return language.text("native.builtIn")
        case "full":
            return language.text("native.external")
        case "expansion":
            return language.text("native.expansion")
        case "merged":
            return language.text("native.merged")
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
            return formattedLibraryDate(date)
        }
        return trimmed
    }

    private func formattedLibraryDate(_ date: Date) -> String {
        date.formatted(.dateTime.year().month(.twoDigits).day(.twoDigits).locale(language.locale))
    }

    private func formattedFileSize(_ bytes: Int64) -> String {
        guard bytes > 0 else { return "—" }
        return bytes.formatted(ByteCountFormatStyle(
            style: .file, allowedUnits: .all, spellsOutZero: false,
            includesActualByteCount: false, locale: language.locale
        ))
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

    static func dismantleUIViewController(_ uiViewController: UIActivityViewController, coordinator: ()) {
        uiViewController.completionWithItemsHandler = nil
    }
}
