import SwiftUI
import UIKit

struct SongInfoSheet: View {
    @EnvironmentObject private var inheritedModel: AppViewModel
    let song: SongDefinition
    let language: AppLanguage
    var appVM: AppViewModel? = nil
    var initialShowComposerSongs = false

    var body: some View {
        SongInfoContent(song: song, appVM: appVM ?? inheritedModel,
                        showComposerSongs: initialShowComposerSongs)
    }
}

struct SongNavigationBar: ViewModifier {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.pianoTheme) private var theme
    let language: AppLanguage

    var isCollection = false

    private var backButton: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            DuoNativeToolbarBackButton(accessibilityLabel: language.text("native.back")) {
                dismiss()
            }
            .accessibilityIdentifier("songNavigationBack")
        }
    }

    func body(content: Content) -> some View {
        content
            .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
            .applyClearNavigationContainer()
            .navigationBarTitleDisplayMode(.inline)
            .navigationBarBackButtonHidden(true)
            .applyHiddenNavigationBarBackground()
            .applyNativeVerticalToolbarBehavior()
            .toolbar {
                // 曲目列表使用侧栏下方的空间，返回按钮随标题留在顶部。
                if isCollection {
                    backButton.applyHorizontalOnlyAxis()
                } else {
                    backButton.applyVerticalPreferredAxis()
                }
            }
    }
}

private struct SongInfoContent: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.dismiss) private var dismiss
    // 自动切到下一首时，仍可继续浏览原曲的作者。
    @State var song: SongDefinition
    @ObservedObject var appVM: AppViewModel
    private var language: AppLanguage { appVM.language }
    @State var showComposerSongs: Bool
    @State private var showSheetExport = false

    private var meta: SongCatalogEntry { song.meta }

    private var pitchRangeText: String {
        guard let first = song.score.notes.first else { return "—" }
        var low = first.midi
        var high = first.midi
        for note in song.score.notes {
            if note.midi < low { low = note.midi }
            if note.midi > high { high = note.midi }
        }
        return "\(MusicTheory.noteName(low)) – \(MusicTheory.noteName(high))"
    }

    private var measureCount: Int {
        let pickup = song.score.pickupBeats ?? meta.pickupBeats ?? 0
        let beatsPerBar = max(1, MusicTheory.beatsPerMeasure(meta.timeSignature))
        return Int(ceil(max(0, song.score.totalBeats - pickup) / beatsPerBar))
    }

    private var durationText: String {
        let sec = Int((song.score.totalBeats / max(1, meta.bpm) * 60).rounded())
        return String(format: "%d:%02d", sec / 60, sec % 60)
    }

    var body: some View {
        let songs = appVM.songs(byComposerOf: meta)
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    headerCard(count: songs.count)
                    statsGrid
                    if hasNamesBlock {
                        namesCard
                    }
                    if !focusTags.isEmpty {
                        tagsSection
                    }
                    if !introText.isEmpty {
                        introSection
                    }
                    if !tipsList.isEmpty {
                        tipsSection
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 14)
            }
            .background(theme.background.ignoresSafeArea())
            .navigationTitle(language.text("ui.songInfoDrawer.title"))
            .modifier(SongNavigationBar(language: language))
            .navigationDestination(isPresented: $showComposerSongs) {
                ComposerSongsView(appVM: appVM, composerName: meta.displayComposer(language: language),
                                  entries: songs, closeSheet: { dismiss() })
            }
            .navigationDestination(isPresented: $showSheetExport) {
                SheetExportSheet(song: song, initialSettings: appVM.settings, language: language)
            }
        }
        .preferredColorScheme(theme.colorScheme)
    }

    private func headerCard(count: Int) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                Text(categoryName(meta.category))
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(theme.goldBright)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(theme.goldSoft))

                Text(language.text("ui.home.gradeLabel", ["grade": String(meta.difficulty)]))
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(theme.textSecondary)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(theme.surfaceHover))

                if let year = meta.year, !year.isEmpty {
                    Text(year)
                        .font(PianoFont.mono(11))
                        .foregroundColor(theme.textMuted)
                }
                Spacer(minLength: 0)
                FavoriteButton(songId: song.id, isFavorite: appVM.isFavorite(song.id), language: language) {
                    appVM.toggleFavorite(song.id)
                }
                .padding(.vertical, -10)
            }

            Text(meta.displayTitle(language: language))
                .font(PianoFont.display(24, weight: .bold))
                .foregroundColor(theme.textPrimary)

            let secondaryTitle = meta.displaySubtitle(language: language)
            if secondaryTitle != meta.displayTitle(language: language) && !secondaryTitle.isEmpty {
                Text(secondaryTitle)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(theme.textSecondary)
            }

            Button {
                showComposerSongs = true
            } label: {
                HStack(spacing: 7) {
                    Text(meta.displayComposer(language: language))
                        .font(.system(size: 14, weight: .semibold))
                        .lineLimit(2)
                    Text(language.text("ui.home.songCountSuffix", ["count": String(count)]))
                        .font(.caption).fixedSize()
                    Image(systemName: "chevron.right").font(.caption.bold())
                }
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 13).padding(.vertical, 9)
                .background(Capsule().fill(theme.goldSoft))
                .overlay(Capsule().strokeBorder(theme.borderGold))
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("openComposerSongs")
            .disabled(count == 0)

            Button {
                showSheetExport = true
            } label: {
                HStack(spacing: 6) {
                    Image(systemName: "doc.richtext")
                        .font(.system(size: 13.5, weight: .semibold))
                    Text(language.text("ui.songInfoDrawer.exportA4Sheet"))
                        .font(.system(size: 13.5, weight: .semibold))
                }
                .foregroundColor(theme.goldBright)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(Capsule().fill(theme.surfaceHover))
                .overlay(Capsule().strokeBorder(theme.borderGold, lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("openSheetExport")

            if let era = meta.displayEraOrStyle(language: language), !era.isEmpty {
                Text(era)
                    .font(.system(size: 13))
                    .foregroundColor(theme.textMuted)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .glassCard(theme: theme, cornerRadius: 18, goldBorder: true)
    }

    private var statsGrid: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
            statCell(label: language.text("ui.home.keyLabel"), value: MusicTheory.keySignatureLabel(meta.keySignature, language: language))
            statCell(label: language.text("ui.visualizer.timeShort"), value: "\(meta.timeSignature.numerator)/\(meta.timeSignature.denominator)")
            statCell(label: language.text("ui.songInfoDrawer.tempoLabel"), value: "\(Int(meta.bpm.rounded())) BPM")
            statCell(label: language.text("ui.songInfoDrawer.durationLabel"), value: durationText)
            statCell(label: language.text("ui.songInfoDrawer.measuresLabel"), value: "\(measureCount)")
            statCell(label: language.text("ui.songInfoDrawer.notesLabel"), value: "\(song.score.notes.count)")
            statCell(label: language.text("ui.songInfoDrawer.rangeLabel"), value: pitchRangeText)
            statCell(label: language.text("ui.songInfoDrawer.tempoMarkingLabel"), value: meta.tempoMarking.isEmpty ? "—" : MusicTheory.tempoMarkingLabel(meta.tempoMarking, language: language))
            statCell(label: language.text("ui.songInfoDrawer.opusLabel"), value: meta.displayCatalogOpus(language: language).isEmpty ? "—" : meta.displayCatalogOpus(language: language))
        }
    }

    private func statCell(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.system(size: 10.5, weight: .medium))
                .foregroundColor(theme.textMuted)
            Text(value)
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .glassCard(theme: theme, cornerRadius: 12)
    }

    private var hasNamesBlock: Bool {
        !meta.displayAliases(language: language).isEmpty
            || meta.names?.original != nil
            || !meta.displayOriginalLang(language: language).isEmpty
            || meta.names?.officialEn != nil
            || (language == .simplifiedChinese && meta.names?.officialZh != nil)
    }

    private var namesCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(language.text("ui.songInfoDrawer.sectionNames"))
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)

            VStack(alignment: .leading, spacing: 6) {
                if language == .simplifiedChinese, let officialZh = meta.names?.officialZh, !officialZh.isEmpty {
                    nameRow(label: language.text("ui.songInfoDrawer.officialZhLabel"), value: officialZh)
                }
                if let officialEn = meta.names?.officialEn, !officialEn.isEmpty {
                    nameRow(label: language.text("ui.songInfoDrawer.officialEnLabel"), value: officialEn)
                }
                if meta.names?.original?.isEmpty == false {
                    nameRow(label: language.text("ui.songInfoDrawer.originalLabel"),
                            value: meta.displayOriginalTitle(language: language))
                }
                let originalLanguage = meta.displayOriginalLang(language: language)
                if !originalLanguage.isEmpty {
                    nameRow(label: language.text("native.originalLanguage"), value: originalLanguage)
                }
                let popular = meta.displayAliases(language: language)
                if !popular.isEmpty {
                    nameRow(label: language.text("ui.songInfoDrawer.popularLabel"), value: popular.joined(separator: " / "))
                }
            }
            .padding(14)
            .glassCard(theme: theme, cornerRadius: 14)
        }
    }

    private func nameRow(label: String, value: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text(label)
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(theme.textMuted)
                .frame(width: 82, alignment: .leading)
            Text(value)
                .font(.system(size: 12.5))
                .foregroundColor(theme.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
    }

    private var focusTags: [String] {
        meta.displayTechniqueFocus(language: language)
    }

    private var tagsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(language.text("ui.songInfoDrawer.techniqueFocus"))
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)

            FlexibleTagWrap(tags: focusTags) { tag in
                Text(tag)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(theme.goldBright)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(theme.goldSoft))
                    .overlay(Capsule().strokeBorder(theme.borderGold, lineWidth: 0.8))
            }
        }
    }

    private var introText: String {
        meta.displayDetailedIntro(language: language)
    }

    private var introSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(language.text("ui.songInfoDrawer.sectionIntro"))
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)

            Text(introText)
                .font(.system(size: 14))
                .lineSpacing(5)
                .foregroundColor(theme.textSecondary)
                .padding(14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .glassCard(theme: theme, cornerRadius: 14)
        }
    }

    private var tipsList: [String] {
        meta.displayPracticeTips(language: language)
    }

    private var tipsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(language.text("ui.songInfoDrawer.sectionTips"))
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)

            VStack(alignment: .leading, spacing: 10) {
                ForEach(Array(tipsList.enumerated()), id: \.offset) { index, tip in
                    HStack(alignment: .top, spacing: 10) {
                        Text("\(index + 1)")
                            .font(PianoFont.mono(11, weight: .bold))
                            .foregroundColor(theme.goldBright)
                            .frame(width: 20, height: 20)
                            .background(Circle().fill(theme.goldSoft))
                        Text(tip)
                            .font(.system(size: 13.5))
                            .lineSpacing(4)
                            .foregroundColor(theme.textSecondary)
                        Spacer(minLength: 0)
                    }
                }
            }
            .padding(14)
            .glassCard(theme: theme, cornerRadius: 14)
        }
    }

    private func categoryName(_ category: SongCategory) -> String {
        switch category {
        case .beginner: return language.text("categories.piano.badges.beginner")
        case .etude: return language.text("categories.piano.badges.etude")
        case .classical: return language.text("categories.piano.badges.classical")
        case .modern: return language.text("categories.piano.badges.modern")
        case .ost: return language.text("categories.piano.badges.ost")
        case .pop: return language.text("categories.piano.badges.pop")
        }
    }
}

private struct FlexibleTagWrap<Content: View>: View {
    let tags: [String]
    let content: (String) -> Content

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 90), spacing: 8)], alignment: .leading, spacing: 8) {
            ForEach(tags, id: \.self) { tag in
                content(tag)
            }
        }
    }
}
