import SwiftUI
import UIKit

struct SheetExportSheet: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.displayScale) private var displayScale

    let song: SongDefinition
    let initialSettings: VisualizerSettings
    let language: AppLanguage

    private let hasPedals: Bool
    private let hasDynamics: Bool

    @State private var handMode: HandPracticeMode = .both
    @State private var noteBadgeMode: NoteBadgeMode = .none
    @State private var density: A4SheetDensity = .standard
    @State private var showPedal: Bool
    @State private var showDynamics: Bool
    @State private var showChords = false
    @State private var showRests = true
    @State private var showShiftAndCrossover = false
    @State private var showMeasureNumbers = true
    @State private var showAllOptions = false

    @State private var renderedPages: [Int: UIImage] = [:]
    @State private var isExportingPdf = false
    @State private var isPrinting = false
    @State private var exportError: String?

    init(song: SongDefinition, initialSettings: VisualizerSettings, language: AppLanguage) {
        self.song = song
        self.initialSettings = initialSettings
        self.language = language
        let pedalsExist = !song.pedalEvents.isEmpty
        let dynamicsExist = !song.dynamics.isEmpty
        self.hasPedals = pedalsExist
        self.hasDynamics = dynamicsExist
        _showPedal = State(initialValue: pedalsExist && initialSettings.showPedal)
        _showDynamics = State(initialValue: dynamicsExist && initialSettings.showDynamics)
    }

    static func usesSplitLayout(for size: CGSize) -> Bool {
        (size.width >= 640 && size.width > size.height) || size.width >= 820
    }

    private var meta: SongCatalogEntry { song.meta }

    private var displayTitle: String { meta.displayTitle(language: language) }
    private var displaySubtitle: String? {
        let sub = meta.displaySubtitle(language: language)
        return (!sub.isEmpty && sub != displayTitle) ? sub : nil
    }
    private var displayComposer: String { meta.displayComposer(language: language) }

    private var optionsSignature: String {
        "\(song.id)|\(language.rawValue)|\(handMode.rawValue)|\(noteBadgeMode.rawValue)|\(density.rawValue)|\(showPedal)|\(showDynamics)|\(showChords)|\(showRests)|\(showShiftAndCrossover)|\(showMeasureNumbers)"
    }

    private var document: A4ScoreDocument {
        let options = A4ExportOptions(
            handMode: handMode,
            noteBadgeMode: noteBadgeMode,
            solfegeSystem: initialSettings.solfegeSystem,
            showPedal: hasPedals && showPedal,
            showDynamics: hasDynamics && showDynamics,
            showChords: showChords,
            showRests: showRests,
            showShiftAndCrossover: noteBadgeMode == .finger && showShiftAndCrossover,
            showMeasureNumbers: showMeasureNumbers,
            density: density,
            language: language,
            title: displayTitle,
            subtitle: displaySubtitle,
            composer: displayComposer,
            metaLine: A4ExportMetaBuilder.metaLine(for: song, language: language),
            pageFooterLeft: "PianoVis · piano.ypw.io",
            crossoverTag: language.text("ui.sheet.crossoverTag"),
            pageNumberFormatter: { page, total in
                language.text("ui.sheetExport.pageCounter", ["page": String(page), "total": String(total)])
            }
        )
        return SheetA4LayoutBuilder.build(song: song, options: options)
    }

    private func summaryText(doc: A4ScoreDocument) -> String {
        language.text("ui.sheetExport.summary", [
            "pages": String(doc.totalPages),
            "measures": String(doc.totalMeasures),
        ])
    }

    var body: some View {
        let doc = document
        GeometryReader { proxy in
            let isSplit = Self.usesSplitLayout(for: proxy.size)
            let busy = isExportingPdf || isPrinting
            Group {
                if isSplit {
                    splitBody(doc: doc, containerWidth: proxy.size.width, busy: busy)
                } else {
                    portraitBody(doc: doc)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    if isSplit {
                        HStack(spacing: 8) {
                            Text(language.text("ui.sheetExport.title"))
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundColor(theme.textPrimary)
                                .lineLimit(1)
                            Text(summaryText(doc: doc))
                                .font(.system(size: 11, weight: .medium))
                                .foregroundColor(theme.textMuted)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 2)
                                .background(Capsule().fill(theme.surfaceHover))
                                .overlay(Capsule().strokeBorder(theme.borderHairline, lineWidth: 0.7))
                        }
                    } else {
                        VStack(spacing: 0) {
                            Text(language.text("ui.sheetExport.title"))
                                .font(.system(size: 14.5, weight: .semibold))
                                .foregroundColor(theme.textPrimary)
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                            Text(summaryText(doc: doc))
                                .font(.system(size: 10.5, weight: .medium))
                                .foregroundColor(theme.textMuted)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        }
                    }
                }

                if !isSplit {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            Task { await printVectorPdf(doc: doc, fromSplitLayout: false) }
                        } label: {
                            Image(systemName: "printer")
                                .font(.system(size: 14.5, weight: .semibold))
                                .foregroundColor(busy ? theme.textMuted.opacity(0.45) : theme.textPrimary)
                                .frame(minWidth: 32, minHeight: 32)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .disabled(busy)
                        .accessibilityLabel(language.text("ui.sheetExport.printVector"))
                        .accessibilityIdentifier("a4PrintButton")
                    }
                    .applyVerticalPreferredAxis()

                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            Task { await shareVectorPdf(doc: doc, fromSplitLayout: false) }
                        } label: {
                            HStack(spacing: 4) {
                                if isExportingPdf {
                                    ProgressView()
                                        .controlSize(.small)
                                        .tint(theme.goldBright)
                                } else {
                                    Image(systemName: "square.and.arrow.up")
                                        .font(.system(size: 13, weight: .bold))
                                }
                                Text("PDF")
                                    .font(.system(size: 12.5, weight: .bold))
                                    .lineLimit(1)
                            }
                            .foregroundColor(busy ? theme.goldBright.opacity(0.55) : theme.goldBright)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 5)
                            .background(Capsule().fill(theme.goldSoft))
                            .overlay(Capsule().strokeBorder(theme.borderGold, lineWidth: 0.8))
                        }
                        .buttonStyle(.plain)
                        .disabled(busy)
                        .accessibilityLabel(language.text("ui.sheetExport.sharePdf"))
                        .accessibilityIdentifier("a4SharePdfButton")
                    }
                    .applyVerticalPreferredAxis()
                }
            }
        }
        .background(theme.background.ignoresSafeArea())
        .navigationTitle(language.text("ui.sheetExport.title"))
        .modifier(SongNavigationBar(language: language))
        .preferredColorScheme(theme.colorScheme)
        .task(id: optionsSignature) {
            await renderAllPreviews(for: doc)
        }
    }

    // MARK: - Split Inspector Layout (Landscape / Duo Unfolded / iPad)

    private func splitBody(doc: A4ScoreDocument, containerWidth: CGFloat, busy: Bool) -> some View {
        let inspectorWidth: CGFloat = containerWidth >= 1080 ? 272 : 244
        return HStack(spacing: 0) {
            VStack(spacing: 0) {
                ScrollView(.vertical, showsIndicators: false) {
                    VStack(alignment: .leading, spacing: 10) {
                        CompactFlowLayout(horizontalSpacing: 5, verticalSpacing: 5) {
                            ForEach([NoteBadgeMode.none, .finger, .solfege, .note, .jianpu], id: \.rawValue) { mode in
                                filterPill(
                                    label: language.text("native.controlBar.badge.\(mode.rawValue)"),
                                    active: noteBadgeMode == mode,
                                    compact: false
                                ) {
                                    selectBadgeMode(mode)
                                }
                            }
                        }
                        .padding(5)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(theme.surfaceHover))

                        segmentedRow {
                            ForEach([HandPracticeMode.both, .right, .left], id: \.rawValue) { mode in
                                filterPill(
                                    label: mode.label(language: language),
                                    active: handMode == mode,
                                    compact: false,
                                    fillWidth: true
                                ) {
                                    handMode = mode
                                }
                            }
                        }

                        segmentedRow {
                            ForEach(A4SheetDensity.allCases) { item in
                                filterPill(
                                    label: item.label(language: language),
                                    active: density == item,
                                    compact: false,
                                    fillWidth: true
                                ) {
                                    density = item
                                }
                            }
                        }

                        toggleFlowChips(compact: false)
                    }
                    .padding(12)
                }

                VStack(spacing: 8) {
                    if let exportError {
                        Text(exportError)
                            .font(.system(size: 11.5, weight: .medium))
                            .foregroundColor(theme.rose)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    Button {
                        Task { await shareVectorPdf(doc: doc, fromSplitLayout: true) }
                    } label: {
                        HStack(spacing: 6) {
                            if isExportingPdf {
                                ProgressView().controlSize(.small).tint(Color(hex: 0x1B1813))
                                Text(language.text("ui.sheetExport.generatingPdf"))
                                    .lineLimit(1)
                            } else {
                                Image(systemName: "square.and.arrow.up")
                                Text(language.text("ui.sheetExport.sharePdf"))
                                    .lineLimit(1)
                            }
                        }
                        .font(.system(size: 13.5, weight: .bold))
                        .foregroundColor(Color(hex: 0x1B1813))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 9)
                        .background(Capsule().fill(PianoTheme.selectionGradient))
                    }
                    .buttonStyle(.plain)
                    .disabled(busy)
                    .accessibilityIdentifier("a4SharePdfButton")

                    Button {
                        Task { await printVectorPdf(doc: doc, fromSplitLayout: true) }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "printer")
                            Text(language.text("ui.sheetExport.printVector"))
                                .lineLimit(1)
                        }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(Capsule().fill(theme.surfaceHover))
                        .overlay(Capsule().strokeBorder(theme.borderHairline, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .disabled(busy)
                    .accessibilityIdentifier("a4PrintButton")
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .overlay(alignment: .top) {
                    Rectangle().fill(theme.borderHairline).frame(height: 0.7)
                }
            }
            .frame(width: inspectorWidth)
            .background(theme.surfaceStrong.ignoresSafeArea(edges: .bottom))
            .overlay(alignment: .trailing) {
                Rectangle().fill(theme.borderHairline).frame(width: 0.7)
            }

            previewScroll(doc: doc, isSplit: true)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - Compact Portrait Layout (Single Top Strip, Zero Bottom Bar)

    private func portraitBody(doc: A4ScoreDocument) -> some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 6) {
                    Button {
                        withAnimation(.easeInOut(duration: 0.18)) {
                            showAllOptions.toggle()
                        }
                    } label: {
                        Image(systemName: showAllOptions ? "chevron.up" : "slider.horizontal.3")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(showAllOptions ? theme.goldBright : theme.textSecondary)
                            .frame(width: 28, height: 28)
                            .background(Capsule().fill(showAllOptions ? theme.goldSoft : theme.surfaceHover))
                            .overlay(Capsule().strokeBorder(showAllOptions ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("a4OptionsExpandButton")
                    .padding(.leading, 12)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            pillGroup(compact: true) {
                                ForEach([NoteBadgeMode.none, .finger, .solfege, .note, .jianpu], id: \.rawValue) { mode in
                                    filterPill(
                                        label: language.text("native.controlBar.badge.\(mode.rawValue)"),
                                        active: noteBadgeMode == mode,
                                        compact: true
                                    ) {
                                        selectBadgeMode(mode)
                                    }
                                }
                            }
                            pillGroup(compact: true) {
                                ForEach([HandPracticeMode.both, .right, .left], id: \.rawValue) { mode in
                                    filterPill(
                                        label: mode.label(language: language),
                                        active: handMode == mode,
                                        compact: true
                                    ) {
                                        handMode = mode
                                    }
                                }
                            }
                            pillGroup(compact: true) {
                                ForEach(A4SheetDensity.allCases) { item in
                                    filterPill(
                                        label: item.label(language: language),
                                        active: density == item,
                                        compact: true
                                    ) {
                                        density = item
                                    }
                                }
                            }
                            toggleInlineChips(compact: true)
                        }
                        .padding(.trailing, 12)
                    }
                }
                .padding(.vertical, 5)

                if showAllOptions {
                    VStack(alignment: .leading, spacing: 8) {
                        CompactFlowLayout(horizontalSpacing: 5, verticalSpacing: 5) {
                            ForEach([NoteBadgeMode.none, .finger, .solfege, .note, .jianpu], id: \.rawValue) { mode in
                                filterPill(
                                    label: language.text("native.controlBar.badge.\(mode.rawValue)"),
                                    active: noteBadgeMode == mode,
                                    compact: true
                                ) {
                                    selectBadgeMode(mode)
                                }
                            }
                        }
                        HStack(spacing: 6) {
                            segmentedRow {
                                ForEach([HandPracticeMode.both, .right, .left], id: \.rawValue) { mode in
                                    filterPill(
                                        label: mode.label(language: language),
                                        active: handMode == mode,
                                        compact: true,
                                        fillWidth: true
                                    ) {
                                        handMode = mode
                                    }
                                }
                            }
                            segmentedRow {
                                ForEach(A4SheetDensity.allCases) { item in
                                    filterPill(
                                        label: item.label(language: language),
                                        active: density == item,
                                        compact: true,
                                        fillWidth: true
                                    ) {
                                        density = item
                                    }
                                }
                            }
                        }
                        toggleFlowChips(compact: true)
                    }
                    .padding(.horizontal, 12)
                    .padding(.bottom, 8)
                    .padding(.top, 2)
                }
            }
            .background(theme.surfaceStrong)
            .overlay(alignment: .bottom) {
                Rectangle().fill(theme.borderHairline).frame(height: 0.7)
            }

            if let exportError {
                Text(exportError)
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundColor(theme.rose)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(theme.surfaceStrong)
            }

            previewScroll(doc: doc, isSplit: false)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - Shared Controls

    private func pillGroup<Content: View>(compact: Bool, @ViewBuilder content: () -> Content) -> some View {
        HStack(spacing: compact ? 3 : 4) {
            content()
        }
        .padding(compact ? 2.5 : 3)
        .background(Capsule().fill(theme.surfaceHover))
    }

    private func segmentedRow<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        HStack(spacing: 3) {
            content()
        }
        .padding(3)
        .frame(maxWidth: .infinity)
        .background(Capsule().fill(theme.surfaceHover))
    }

    @ViewBuilder
    private func toggleInlineChips(compact: Bool) -> some View {
        if hasPedals {
            filterPill(label: language.text("ui.sheetExport.togglePedal"), active: showPedal, compact: compact) { showPedal.toggle() }
        }
        if hasDynamics {
            filterPill(label: language.text("ui.sheetExport.toggleDynamics"), active: showDynamics, compact: compact) { showDynamics.toggle() }
        }
        filterPill(label: language.text("ui.sheetExport.toggleChords"), active: showChords, compact: compact) { showChords.toggle() }
        filterPill(label: language.text("ui.sheetExport.toggleRests"), active: showRests, compact: compact) { showRests.toggle() }
        filterPill(label: language.text("ui.sheetExport.toggleMeasureNumbers"), active: showMeasureNumbers, compact: compact) { showMeasureNumbers.toggle() }
        if noteBadgeMode == .finger {
            filterPill(label: language.text("ui.sheetExport.toggleShiftCrossover"), active: showShiftAndCrossover, compact: compact) { showShiftAndCrossover.toggle() }
        }
    }

    private func toggleFlowChips(compact: Bool) -> some View {
        CompactFlowLayout(horizontalSpacing: 6, verticalSpacing: 6) {
            toggleInlineChips(compact: compact)
        }
    }

    private func filterPill(
        label: String,
        active: Bool,
        compact: Bool,
        fillWidth: Bool = false,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: compact ? 11.5 : 12, weight: active ? .bold : .medium))
                .foregroundColor(active ? theme.goldBright : theme.textSecondary)
                .lineLimit(1)
                .minimumScaleFactor(0.85)
                .padding(.horizontal, compact ? 8 : 10)
                .padding(.vertical, compact ? 4 : 5)
                .frame(maxWidth: fillWidth ? .infinity : nil)
                .background(Capsule().fill(active ? theme.goldSoft : Color.clear))
                .overlay(Capsule().strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
    }

    private func previewScroll(doc: A4ScoreDocument, isSplit: Bool) -> some View {
        GeometryReader { paneProxy in
            let maxCardW: CGFloat = {
                if isSplit {
                    let fitW = max(340, (paneProxy.size.height - 24) * (A4PageMetrics.pageWidth / A4PageMetrics.pageHeight) * 1.12)
                    return min(max(240, paneProxy.size.width - 28), min(620, fitW))
                }
                return min(max(240, paneProxy.size.width - 20), 640)
            }()
            ScrollView {
                LazyVStack(spacing: isSplit ? 12 : 16) {
                    ForEach(0..<doc.totalPages, id: \.self) { idx in
                        VStack(spacing: 5) {
                            Group {
                                if let image = renderedPages[idx] {
                                    Image(uiImage: image)
                                        .resizable()
                                        .aspectRatio(A4PageMetrics.pageWidth / A4PageMetrics.pageHeight, contentMode: .fit)
                                } else {
                                    Rectangle()
                                        .fill(Color.white)
                                        .aspectRatio(A4PageMetrics.pageWidth / A4PageMetrics.pageHeight, contentMode: .fit)
                                        .overlay(ProgressView().tint(Color(hex: 0x805813)))
                                }
                            }
                            .frame(width: maxCardW)
                            .background(Color.white)
                            .environment(\.colorScheme, .light)
                            .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
                            .shadow(color: Color.black.opacity(theme.isDark ? 0.45 : 0.14), radius: 10, x: 0, y: 4)
                            .accessibilityIdentifier("a4PreviewPage_\(idx + 1)")

                            Text(language.text("ui.sheetExport.pageCounter", [
                                "page": String(idx + 1),
                                "total": String(doc.totalPages),
                            ]))
                            .font(.system(size: 11, weight: .medium))
                            .foregroundColor(theme.textMuted)
                        }
                    }
                }
                .padding(.top, isSplit ? 4 : 8)
                .padding(.bottom, isSplit ? 20 : 24)
                .frame(maxWidth: .infinity)
            }
            .ignoresSafeArea(edges: .bottom)
        }
    }

    private func selectBadgeMode(_ mode: NoteBadgeMode) {
        noteBadgeMode = mode
        if mode == .finger {
            showShiftAndCrossover = true
            showChords = false
        } else if mode == .none {
            showShiftAndCrossover = false
        } else {
            showChords = true
        }
    }

    private func renderAllPreviews(for doc: A4ScoreDocument) async {
        renderedPages.removeAll()
        let scale = max(2, min(3, displayScale))
        for idx in 0..<doc.totalPages {
            if Task.isCancelled { return }
            let cgImage = await Task.detached(priority: .userInitiated) {
                SheetA4Renderer.renderPreviewImage(doc: doc, pageIndex: idx, targetWidth: 600, scale: scale)
            }.value
            if Task.isCancelled { return }
            if let cgImage {
                renderedPages[idx] = UIImage(cgImage: cgImage, scale: scale, orientation: .up)
            }
        }
    }

    private func shareVectorPdf(doc: A4ScoreDocument, fromSplitLayout: Bool) async {
        guard !isExportingPdf else { return }
        exportError = nil
        isExportingPdf = true
        defer { isExportingPdf = false }
        let title = displayTitle
        let suffix = language.text("ui.sheetExport.filenameSuffix")
        do {
            let url = try await Task.detached(priority: .userInitiated) {
                try SheetA4Renderer.writeTemporaryPDF(doc: doc, title: title, suffix: suffix)
            }.value
            guard let presenter = Self.topPresentingController() else { return }
            let activity = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let pop = activity.popoverPresentationController {
                pop.sourceView = presenter.view
                if fromSplitLayout {
                    pop.sourceRect = CGRect(x: 124, y: presenter.view.bounds.maxY - 64, width: 1, height: 1)
                    pop.permittedArrowDirections = .down
                } else {
                    pop.sourceRect = CGRect(x: presenter.view.bounds.maxX - 48, y: presenter.view.bounds.minY + 88, width: 1, height: 1)
                    pop.permittedArrowDirections = .up
                }
            }
            presenter.present(activity, animated: true)
        } catch {
            exportError = language.text("ui.sheetExport.exportFailed")
        }
    }

    private func printVectorPdf(doc: A4ScoreDocument, fromSplitLayout: Bool) async {
        guard !isPrinting else { return }
        exportError = nil
        isPrinting = true
        defer { isPrinting = false }
        let jobName = SheetA4Renderer.buildSafeExportFilename(
            title: displayTitle,
            suffix: language.text("ui.sheetExport.filenameSuffix"),
            ext: "pdf"
        )
        let pdfData = await Task.detached(priority: .userInitiated) {
            SheetA4Renderer.renderPDFData(doc: doc)
        }.value
        let controller = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .grayscale
        info.jobName = jobName
        info.orientation = .portrait
        controller.printInfo = info
        controller.printingItem = pdfData
        if UIDevice.current.userInterfaceIdiom == .pad, let presenter = Self.topPresentingController() {
            let rect = fromSplitLayout
                ? CGRect(x: 124, y: presenter.view.bounds.maxY - 64, width: 1, height: 1)
                : CGRect(x: presenter.view.bounds.maxX - 48, y: presenter.view.bounds.minY + 88, width: 1, height: 1)
            controller.present(from: rect, in: presenter.view, animated: true, completionHandler: nil)
        } else {
            controller.present(animated: true, completionHandler: nil)
        }
    }

    private static func topPresentingController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap(\.windows).first { $0.isKeyWindow } ?? scenes.flatMap(\.windows).first
        var top = window?.rootViewController
        while let presented = top?.presentedViewController {
            top = presented
        }
        return top
    }
}

private struct CompactFlowLayout: Layout {
    var horizontalSpacing: CGFloat = 6
    var verticalSpacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard !subviews.isEmpty else { return .zero }
        let maxWidth = (proposal.width ?? 220) > 0 ? (proposal.width ?? 220) : 220
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var maxRowWidth: CGFloat = 0

        for subview in subviews {
            let sz = subview.sizeThatFits(.unspecified)
            if x > 0 && x + sz.width > maxWidth {
                maxRowWidth = max(maxRowWidth, x - horizontalSpacing)
                x = 0
                y += rowHeight + verticalSpacing
                rowHeight = 0
            }
            x += sz.width + horizontalSpacing
            rowHeight = max(rowHeight, sz.height)
        }
        maxRowWidth = max(maxRowWidth, x - horizontalSpacing)
        return CGSize(width: min(maxRowWidth, maxWidth), height: y + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let maxWidth = bounds.width > 0 ? bounds.width : 220
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let sz = subview.sizeThatFits(.unspecified)
            if x > bounds.minX && (x - bounds.minX) + sz.width > maxWidth {
                x = bounds.minX
                y += rowHeight + verticalSpacing
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(sz))
            x += sz.width + horizontalSpacing
            rowHeight = max(rowHeight, sz.height)
        }
    }
}
