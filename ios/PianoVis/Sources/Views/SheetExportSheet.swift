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

    var body: some View {
        let doc = document
        VStack(spacing: 0) {
            summaryAndToolbar(doc: doc)
            previewScroll(doc: doc)
            bottomActionBar(doc: doc)
        }
        .background(theme.background.ignoresSafeArea())
        .navigationTitle(language.text("ui.sheetExport.title"))
        .modifier(SongNavigationBar(language: language))
        .preferredColorScheme(theme.colorScheme)
        .task(id: optionsSignature) {
            await renderAllPreviews(for: doc)
        }
    }

    private func summaryAndToolbar(doc: A4ScoreDocument) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(language.text("ui.sheetExport.summary", [
                "pages": String(doc.totalPages),
                "measures": String(doc.totalMeasures),
            ]))
            .font(.system(size: 12, weight: .medium))
            .foregroundColor(theme.textMuted)
            .padding(.horizontal, 16)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    pillGroup {
                        ForEach([NoteBadgeMode.none, .finger, .solfege, .note, .jianpu], id: \.rawValue) { mode in
                            filterPill(label: language.text("native.controlBar.badge.\(mode.rawValue)"), active: noteBadgeMode == mode) {
                                selectBadgeMode(mode)
                            }
                        }
                    }
                    pillGroup {
                        ForEach([HandPracticeMode.both, .right, .left], id: \.rawValue) { mode in
                            filterPill(label: mode.label(language: language), active: handMode == mode) {
                                handMode = mode
                            }
                        }
                    }
                    pillGroup {
                        ForEach(A4SheetDensity.allCases) { item in
                            filterPill(label: item.label(language: language), active: density == item) {
                                density = item
                            }
                        }
                    }
                }
                .padding(.horizontal, 16)
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    if hasPedals {
                        filterPill(label: language.text("ui.sheetExport.togglePedal"), active: showPedal) { showPedal.toggle() }
                    }
                    if hasDynamics {
                        filterPill(label: language.text("ui.sheetExport.toggleDynamics"), active: showDynamics) { showDynamics.toggle() }
                    }
                    filterPill(label: language.text("ui.sheetExport.toggleChords"), active: showChords) { showChords.toggle() }
                    filterPill(label: language.text("ui.sheetExport.toggleRests"), active: showRests) { showRests.toggle() }
                    filterPill(label: language.text("ui.sheetExport.toggleMeasureNumbers"), active: showMeasureNumbers) { showMeasureNumbers.toggle() }
                    if noteBadgeMode == .finger {
                        filterPill(label: language.text("ui.sheetExport.toggleShiftCrossover"), active: showShiftAndCrossover) { showShiftAndCrossover.toggle() }
                    }
                }
                .padding(.horizontal, 16)
            }
        }
        .padding(.vertical, 10)
        .background(theme.surfaceStrong)
        .overlay(alignment: .bottom) {
            Rectangle().fill(theme.borderHairline).frame(height: 0.7)
        }
    }

    private func pillGroup<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        HStack(spacing: 4) {
            content()
        }
        .padding(3)
        .background(Capsule().fill(theme.surfaceHover))
    }

    private func filterPill(label: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 12, weight: active ? .bold : .medium))
                .foregroundColor(active ? theme.goldBright : theme.textSecondary)
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Capsule().fill(active ? theme.goldSoft : Color.clear))
                .overlay(Capsule().strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 0.8))
        }
        .buttonStyle(.plain)
    }

    private func previewScroll(doc: A4ScoreDocument) -> some View {
        GeometryReader { proxy in
            let maxCardW = min(max(240, proxy.size.width - 32), 680)
            ScrollView {
                LazyVStack(spacing: 18) {
                    ForEach(0..<doc.totalPages, id: \.self) { idx in
                        VStack(spacing: 6) {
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
                .padding(.vertical, 16)
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func bottomActionBar(doc: A4ScoreDocument) -> some View {
        let busy = isExportingPdf || isPrinting
        return VStack(spacing: 8) {
            if let exportError {
                Text(exportError)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(theme.rose)
            }
            HStack(spacing: 12) {
                Button {
                    Task { await printVectorPdf(doc: doc) }
                } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "printer")
                        Text(language.text("ui.sheetExport.printVector"))
                            .lineLimit(1)
                    }
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(theme.textPrimary)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(Capsule().fill(theme.surfaceHover))
                    .overlay(Capsule().strokeBorder(theme.borderHairline, lineWidth: 1))
                }
                .buttonStyle(.plain)
                .disabled(busy)
                .accessibilityIdentifier("a4PrintButton")

                Button {
                    Task { await shareVectorPdf(doc: doc) }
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
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(Color(hex: 0x1B1813))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
                    .background(Capsule().fill(PianoTheme.selectionGradient))
                }
                .buttonStyle(.plain)
                .disabled(busy)
                .accessibilityIdentifier("a4SharePdfButton")
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 10)
        .padding(.bottom, 12)
        .background(theme.surfaceStrong.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) {
            Rectangle().fill(theme.borderHairline).frame(height: 0.7)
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

    private func shareVectorPdf(doc: A4ScoreDocument) async {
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
                pop.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.maxY - 64, width: 1, height: 1)
                pop.permittedArrowDirections = .down
            }
            presenter.present(activity, animated: true)
        } catch {
            exportError = language.text("ui.sheetExport.exportFailed")
        }
    }

    private func printVectorPdf(doc: A4ScoreDocument) async {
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
            let rect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.maxY - 64, width: 1, height: 1)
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
