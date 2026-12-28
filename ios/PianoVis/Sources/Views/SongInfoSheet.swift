import SwiftUI
import UIKit

struct SongInfoSheet: View {
    @EnvironmentObject private var inheritedModel: AppViewModel
    let song: SongDefinition
    let isEnglish: Bool
    var appVM: AppViewModel? = nil
    var initialShowComposerSongs = false

    var body: some View {
        SongInfoContent(song: song, isEnglish: isEnglish, appVM: appVM ?? inheritedModel,
                        showComposerSongs: initialShowComposerSongs)
    }
}

struct SongNavigationBar: ViewModifier {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.pianoTheme) private var theme
    let isEnglish: Bool

    var isCollection = false

    private var backButton: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            DuoNativeToolbarBackButton(accessibilityLabel: isEnglish ? "Back" : "返回") {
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
    let isEnglish: Bool
    @ObservedObject var appVM: AppViewModel
    @State var showComposerSongs: Bool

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
            .navigationTitle(isEnglish ? "Piece Notes" : "曲目详情与赏析")
            .modifier(SongNavigationBar(isEnglish: isEnglish))
            .navigationDestination(isPresented: $showComposerSongs) {
                ComposerSongsView(appVM: appVM, composerName: meta.displayComposer(isEnglish: isEnglish),
                                  entries: songs, closeSheet: { dismiss() })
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

                Text(isEnglish ? "Grade \(meta.difficulty)" : "\(meta.difficulty) 级")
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
                FavoriteButton(songId: song.id, isFavorite: appVM.isFavorite(song.id), isEnglish: isEnglish) {
                    appVM.toggleFavorite(song.id)
                }
                .padding(.vertical, -10)
            }

            Text(meta.displayTitle(isEnglish: isEnglish))
                .font(PianoFont.display(24, weight: .bold))
                .foregroundColor(theme.textPrimary)

            let secondaryTitle = meta.displayTitle(isEnglish: !isEnglish)
            if secondaryTitle != meta.displayTitle(isEnglish: isEnglish) && !secondaryTitle.isEmpty {
                Text(secondaryTitle)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(theme.textSecondary)
            }

            Button {
                showComposerSongs = true
            } label: {
                HStack(spacing: 7) {
                    Text(meta.displayComposer(isEnglish: isEnglish))
                        .font(.system(size: 14, weight: .semibold))
                        .lineLimit(2)
                    Text(isEnglish ? "\(count) pieces" : "\(count) 首")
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
            if let era = isEnglish ? meta.eraOrStyleEn ?? meta.eraOrStyle : meta.eraOrStyle, !era.isEmpty {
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
            statCell(label: isEnglish ? "Key" : "调号", value: isEnglish ? meta.keySignature.labelEn : meta.keySignature.labelZh)
            statCell(label: isEnglish ? "Meter" : "拍号", value: "\(meta.timeSignature.numerator)/\(meta.timeSignature.denominator)")
            statCell(label: isEnglish ? "Tempo" : "速度", value: "\(Int(meta.bpm.rounded())) BPM")
            statCell(label: isEnglish ? "Duration" : "时长", value: durationText)
            statCell(label: isEnglish ? "Measures" : "小节数", value: "\(measureCount)")
            statCell(label: isEnglish ? "Notes" : "音符数", value: "\(song.score.notes.count)")
            statCell(label: isEnglish ? "Range" : "音域", value: pitchRangeText)
            statCell(label: isEnglish ? "Marking" : "表情", value: meta.tempoMarking.isEmpty ? "—" : meta.tempoMarking)
            statCell(label: isEnglish ? "Opus" : "编号", value: meta.names?.catalogOpus ?? "—")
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
        guard let names = meta.names else { return false }
        let hasPop = !(names.popular ?? []).isEmpty
        return hasPop || names.original != nil || names.officialZh != nil || names.officialEn != nil
    }

    private var namesCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(isEnglish ? "TITLES & CATALOG" : "曲名与别名")
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundColor(theme.gold)

            VStack(alignment: .leading, spacing: 6) {
                if let officialZh = meta.names?.officialZh, !officialZh.isEmpty {
                    nameRow(label: isEnglish ? "Chinese" : "中文正式名", value: officialZh)
                }
                if let officialEn = meta.names?.officialEn, !officialEn.isEmpty {
                    nameRow(label: isEnglish ? "English" : "英文正式名", value: officialEn)
                }
                if let original = meta.names?.original, !original.isEmpty {
                    let langSuffix = meta.names?.originalLang.map { " (\($0))" } ?? ""
                    nameRow(label: isEnglish ? "Original" : "原名", value: "\(original)\(langSuffix)")
                }
                if let popular = meta.names?.popular, !popular.isEmpty {
                    nameRow(label: isEnglish ? "Also Known As" : "常用别名", value: popular.joined(separator: " / "))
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
        if isEnglish {
            return meta.techniqueFocusEn ?? meta.techniqueFocus
        }
        return meta.techniqueFocus
    }

    private var tagsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(isEnglish ? "TECHNIQUE FOCUS" : "演奏技巧重点")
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
        if isEnglish {
            return meta.detailedIntroEn ?? meta.descriptionEn ?? meta.detailedIntro ?? meta.description
        }
        return meta.detailedIntro ?? meta.description
    }

    private var introSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(isEnglish ? "BACKGROUND" : "作品简介")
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
        if isEnglish {
            return meta.practiceTipsEn ?? meta.practiceTips ?? []
        }
        return meta.practiceTips ?? []
    }

    private var tipsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(isEnglish ? "PRACTICE TIPS" : "练习建议")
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
        case .beginner: return isEnglish ? "Beginner" : "启蒙"
        case .etude: return isEnglish ? "Etude" : "练习曲"
        case .classical: return isEnglish ? "Classical" : "古典"
        case .modern: return isEnglish ? "Modern" : "现代"
        case .ost: return isEnglish ? "OST" : "影视"
        case .pop: return isEnglish ? "Pop" : "流行"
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
