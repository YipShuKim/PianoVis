import SwiftUI

// 只将滚动视口扩到侧栏下方，裁剪在底部安全区以内，回弹时也不越界。
struct CatalogViewportModifier: ViewModifier {
    let viewport: AdaptiveLayoutMetrics.CatalogViewport?

    func body(content: Content) -> some View {
        if let viewport {
            content.clipped().ignoresSafeArea(.container, edges: viewport.expandedEdge)
        } else {
            content
        }
    }
}

struct HomeView: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @ObservedObject var appVM: AppViewModel
    @State private var showFavorites = false
    @State private var favoritesUsesFullScreen = false
    @StateObject private var search = SongSearchInput()

    private var language: AppLanguage { appVM.language }

    var body: some View {
        GeometryReader { geometry in
            let metrics = AdaptiveLayoutMetrics(
                size: geometry.size,
                safeAreaInsets: geometry.safeAreaInsets,
                horizontalSizeClass: horizontalSizeClass,
                verticalSizeClass: verticalSizeClass
            )
            let viewport = metrics.duoCatalogViewport(in: geometry)
            let side = viewport?.expandedEdge ?? []
            let columns = Array(
                repeating: GridItem(.flexible(), spacing: metrics.homeGridSpacing),
                count: metrics.homeColumnCount
            )
            let sections = appVM.groupedSections
            let isFallback = appVM.isCrossCategorySearchFallback

            ZStack {
                theme.pageGradient.ignoresSafeArea()
                ambientGlows.ignoresSafeArea()

                VStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: metrics.isCompactHeight ? 7 : 9) {
                        headerSection(metrics: metrics)
                        SongSearchBar(search: search, query: $appVM.searchQuery, language: language)
                        if !side.isEmpty { filters }
                    }
                    .frame(maxWidth: metrics.homeMaxContentWidth ?? .infinity, alignment: .leading)
                    .padding(.leading, metrics.homeLeadingPadding)
                    .padding(.trailing, metrics.homeTrailingPadding)
                    .padding(.top, metrics.homeTopPadding)
                    .padding(.bottom, metrics.isCompactHeight ? 6 : 8)
                    .frame(maxWidth: .infinity, minHeight: viewport?.minimumHeaderHeight, alignment: .top)

                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: metrics.isCompactHeight ? 7 : 9) {
                            if side.isEmpty { filters }

                            if let error = appVM.loadError {
                                errorBanner(error)
                            }

                            if let message = appVM.libraryBannerMessage {
                                successBanner(message)
                            }

                            HomeFavoritesSectionView(
                                appVM: appVM,
                                theme: theme,
                                language: language,
                                onOpenAll: {
                                    search.endEditing()
                                    favoritesUsesFullScreen = metrics.usesDuoVerticalToolbar
                                    showFavorites = true
                                }
                            )

                            if !appVM.importedEntries.isEmpty {
                                importedMidiSection(columns: columns, metrics: metrics)
                            }

                            if isFallback {
                                crossCategorySearchBanner
                            }

                            if sections.isEmpty {
                                emptyState
                            } else {
                                ForEach(sections) { section in
                                    sectionView(section, columns: columns, metrics: metrics)
                                }
                            }
                        }
                        .frame(maxWidth: metrics.homeMaxContentWidth ?? .infinity, alignment: .leading)
                        .padding(.leading, side == .leading ? metrics.homeTrailingPadding : metrics.homeLeadingPadding)
                        .padding(.trailing, side == .trailing ? metrics.homeLeadingPadding : metrics.homeTrailingPadding)
                        .padding(.top, 1)
                        .padding(.bottom, 28)
                        .frame(maxWidth: .infinity)
                    }
                    .scrollDismissesKeyboard(.immediately)
                    .modifier(CatalogViewportModifier(viewport: viewport))
                }
            }
        }
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .onReceive(appVM.$searchQuery.dropFirst()) { search.syncQuery($0) }
        .onReceive(appVM.willSelectSong) { search.endEditing() }
        .accessibilityHidden(showFavorites)
        .sheet(
            isPresented: Binding(
                get: { showFavorites && !favoritesUsesFullScreen },
                set: { next in if !next && !favoritesUsesFullScreen { showFavorites = false } }
            )
        ) {
            FavoritesView(appVM: appVM)
        }
        .fullScreenCover(
            isPresented: Binding(
                get: { showFavorites && favoritesUsesFullScreen },
                set: { next in if !next && favoritesUsesFullScreen { showFavorites = false } }
            )
        ) {
            FavoritesView(appVM: appVM)
        }
        .sheet(isPresented: $appVM.showLibraryManager) {
            LibraryManagerSheet(appVM: appVM)
        }
    }

    @ViewBuilder
    private var filters: some View {
        HomeCategoryPillsView(appVM: appVM, theme: theme, language: language)
        HomeFilterControlsView(appVM: appVM, theme: theme, language: language)
    }

    private var ambientGlows: some View {
        ZStack {
            RadialGradient(
                colors: [theme.gold.opacity(theme.isDark ? 0.14 : 0.08), .clear],
                center: .top,
                startRadius: 10,
                endRadius: 420
            )
            RadialGradient(
                colors: [theme.leftHand.opacity(theme.isDark ? 0.07 : 0.05), .clear],
                center: UnitPoint(x: 0.9, y: 0.22),
                startRadius: 0,
                endRadius: 320
            )
        }
        .allowsHitTesting(false)
    }

    private func headerSection(metrics: AdaptiveLayoutMetrics) -> some View {
        let logoSize: CGFloat = metrics.isCompactHeight ? 28 : 30
        let showSubtitle = !metrics.isCompactHeight || metrics.size.height >= 420
        let isCJKLocale = [.simplifiedChinese, .traditionalChinese, .japanese, .korean].contains(language)
        let showLibraryLabel = !(metrics.size.width < 380 && !isCJKLocale)

        return HStack(alignment: .center, spacing: 10) {
            HStack(spacing: 9) {
                Image("LaunchLogo")
                    .resizable()
                    .scaledToFit()
                    .frame(width: logoSize, height: logoSize)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .shadow(color: theme.gold.opacity(0.26), radius: 6, y: 1.5)

                VStack(alignment: .leading, spacing: 1) {
                    Text("PianoVis")
                        .font(PianoFont.display(metrics.isCompactHeight ? 19 : 20.5, weight: .bold))
                        .foregroundColor(theme.gold)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                    if showSubtitle {
                        Text(language.text("ui.home.subtitle"))
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundColor(theme.textMuted)
                            .lineLimit(1)
                    }
                }
            }

            Spacer(minLength: 6)

            HStack(spacing: 6) {
                Button {
                    HapticsManager.selection()
                    search.endEditing()
                    appVM.showLibraryManager = true
                } label: {
                    if showLibraryLabel {
                        HStack(spacing: 4) {
                            Image(systemName: "books.vertical")
                                .font(.system(size: 11.5, weight: .semibold))
                            Text(language.text("native.library"))
                                .font(.system(size: 11.5, weight: .bold))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                        .foregroundColor(theme.goldBright)
                        .padding(.horizontal, 10)
                        .frame(height: 30)
                        .glassCapsule(theme: theme)
                    } else {
                        Image(systemName: "books.vertical")
                            .font(.system(size: 12.5, weight: .semibold))
                            .foregroundColor(theme.goldBright)
                            .frame(width: 30, height: 30)
                            .glassCapsule(theme: theme)
                    }
                }
                .buttonStyle(.plain)
                .accessibilityLabel(language.text("native.openLibraryManager"))

                LanguageMenu(appVM: appVM, size: 30)

                Button {
                    appVM.toggleTheme()
                } label: {
                    Image(systemName: appVM.isDarkTheme ? "sun.max.fill" : "moon.stars.fill")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(theme.goldBright)
                        .frame(width: 30, height: 30)
                        .glassCapsule(theme: theme)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(language.text("native.toggleTheme"))
            }
        }
    }

    private var crossCategorySearchBanner: some View {
        HStack(spacing: 6) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 11, weight: .semibold))
                .foregroundColor(theme.goldBright)
            Text(language.text("native.crossCategorySearch"))
                .font(.system(size: 11.5, weight: .medium))
                .foregroundColor(theme.textSecondary)
                .lineLimit(2)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .glassCard(theme: theme, cornerRadius: 9)
    }

    private func sectionView(
        _ section: HomeSectionGroup,
        columns: [GridItem],
        metrics: AdaptiveLayoutMetrics
    ) -> some View {
        VStack(alignment: .leading, spacing: metrics.isCompactGridCard ? 8 : 9) {
            if !section.title.isEmpty {
                HStack(alignment: .firstTextBaseline, spacing: 7) {
                    Text(section.title)
                        .font(PianoFont.display(metrics.isCompactGridCard ? 16.5 : 17.5, weight: .bold))
                        .foregroundColor(theme.textPrimary)
                        .lineLimit(1)
                    Text("\(section.entries.count)")
                        .font(PianoFont.mono(11, weight: .semibold))
                        .foregroundColor(theme.gold)
                        .padding(.horizontal, 6.5)
                        .padding(.vertical, 1.5)
                        .background(Capsule().fill(theme.goldSoft))
                    Spacer(minLength: 6)
                    if let subtitle = section.subtitle {
                        Text(subtitle)
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted)
                            .lineLimit(1)
                            .truncationMode(.tail)
                    }
                }
                .padding(.top, 2)
            }

            LazyVGrid(columns: columns, spacing: metrics.homeGridSpacing) {
                ForEach(section.entries) { entry in
                    CatalogSongCard(appVM: appVM, entry: entry, metrics: metrics, trackPrefix: "libraryTrack") {
                        appVM.selectSong(entry)
                    }
                }
            }
        }
    }

    private func importedMidiSection(columns: [GridItem], metrics: AdaptiveLayoutMetrics) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(language.text("ui.home.importedSectionTitle"))
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(theme.goldBright)
                Text("\(appVM.importedEntries.count)")
                    .font(PianoFont.mono(11, weight: .semibold))
                    .foregroundColor(theme.textMuted)
                Spacer()
                Text(appVM.isICloudAvailable
                     ? (language.text("native.syncedViaCloud"))
                     : (language.text("native.onDeviceOnly")))
                    .font(.system(size: 11))
                    .foregroundColor(theme.textMuted)
            }

            LazyVGrid(columns: columns, spacing: metrics.homeGridSpacing) {
                ForEach(appVM.importedEntries) { entry in
                    ZStack(alignment: .topTrailing) {
                        CatalogSongCard(
                            appVM: appVM,
                            entry: entry,
                            metrics: metrics,
                            trackPrefix: "importedTrack",
                            trailingBadgeInset: 30
                        ) {
                            appVM.selectSong(entry, isImportedList: true)
                        }

                        Button {
                            appVM.deleteImportedSong(id: entry.id)
                        } label: {
                            Image(systemName: "trash")
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundColor(.white)
                                .frame(width: 26, height: 26)
                                .background(Circle().fill(Color.black.opacity(0.6)))
                        }
                        .buttonStyle(.plain)
                        .padding(metrics.isCompactGridCard ? 5 : 6)
                        .accessibilityLabel(language.text("native.deleteImportedMIDI"))
                    }
                }
            }
        }
        .padding(.vertical, 4)
    }

    private func errorBanner(_ message: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundColor(theme.rose)
            Text(message)
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(theme.textPrimary)
            Spacer()
            Button {
                appVM.loadError = nil
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(theme.textMuted)
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(language.text("ui.common.dismiss"))
        }
        .padding(12)
        .glassCard(theme: theme, cornerRadius: 12)
    }

    private func successBanner(_ message: String) -> some View {
        HStack(spacing: 8) {
            Image(systemName: "checkmark.circle.fill")
                .foregroundColor(theme.emerald)
            Text(message)
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(theme.textPrimary)
            Spacer()
            Button {
                appVM.libraryBannerMessage = nil
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(theme.textMuted)
                    .frame(width: 28, height: 28)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(language.text("ui.common.dismiss"))
        }
        .padding(12)
        .glassCard(theme: theme, cornerRadius: 12, goldBorder: true)
    }

    private var emptyState: some View {
        VStack(spacing: 12) {
            Image(systemName: "music.note.list")
                .font(.system(size: 36))
                .foregroundColor(theme.textMuted)
            Text(language.text("ui.home.noMatches"))
                .font(.system(size: 16, weight: .semibold))
                .foregroundColor(theme.textPrimary)
            Button {
                appVM.resetFilters()
            } label: {
                Text(language.text("ui.home.clearFiltersShort"))
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(theme.goldBright)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 8)
                    .background(Capsule().fill(theme.goldSoft))
            }
            .buttonStyle(.plain)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 60)
    }

    private func shortCategoryLabel(_ category: SongCategory) -> String {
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

struct CompactSongCardView: View {
    @Environment(\.pianoTheme) private var theme

    let entry: SongCatalogEntry
    let language: AppLanguage
    let isLoading: Bool
    let playCount: Int
    let coverHeight: CGFloat
    var isFavorite = false
    var onToggleFavorite: (() -> Void)? = nil
    var trackPrefix = "libraryTrack"
    var trailingBadgeInset: CGFloat = 0
    let onTap: () -> Void

    var body: some View {
        Button {
            HapticsManager.light()
            onTap()
        } label: {
            VStack(alignment: .leading, spacing: 0) {
                compactCoverSection
                compactInfoSection
            }
            .background(theme.cardBackground)
            .contentShape(Rectangle())
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 0.9)
            )
            .shadow(color: Color.black.opacity(theme.isDark ? 0.30 : 0.07), radius: 8, x: 0, y: 3)
            .overlay {
                if isLoading {
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(Color.black.opacity(0.45))
                    ProgressView()
                        .tint(PianoTheme.dark.goldBright)
                }
            }
        }
        .buttonStyle(CompactCardPressStyle())
        .accessibilityIdentifier("\(trackPrefix).\(entry.id)")
        .overlay(alignment: .bottomTrailing) {
            FavoriteButton(songId: entry.id, isFavorite: isFavorite, language: language, action: onToggleFavorite)
                .padding(.bottom, 21)
        }
    }

    private var compactCoverSection: some View {
        ZStack(alignment: .topLeading) {
            PianoRollPreviewCanvas(
                entry: entry,
                preview: CatalogStore.shared.preview(for: entry.id),
                language: language
            )
            .frame(height: coverHeight)
            .frame(maxWidth: .infinity)

            HStack(spacing: 4) {
                gradePill
                Spacer(minLength: 2)
                if playCount > 0 {
                    HStack(spacing: 2) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 7))
                        Text("\(playCount)")
                            .font(PianoFont.mono(8.5, weight: .semibold))
                    }
                    .foregroundColor(Color(hex: 0xFCD34D))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(Capsule().fill(Color.black.opacity(0.55)))
                }
                Text(categoryShortLabel(entry.category))
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundColor(Color(hex: 0xE6ECF7))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.horizontal, 5.5)
                    .padding(.vertical, 2)
                    .background(Capsule().fill(Color.black.opacity(0.52)))
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.14), lineWidth: 0.5))
            }
            .padding(coverHeight <= 66 ? 4 : 5)
            .padding(.trailing, trailingBadgeInset)
        }
        .clipped()
    }

    private var gradePill: some View {
        let color = gradeColor(entry.difficulty)
        return Text(language.text("ui.home.gradeLabel", ["grade": String(entry.difficulty)]))
            .font(.system(size: 9, weight: .bold))
            .foregroundColor(color)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 5.5)
            .padding(.vertical, 2)
            .background(Capsule().fill(Color.black.opacity(0.58)))
            .overlay(Capsule().strokeBorder(color.opacity(0.52), lineWidth: 0.6))
    }

    private var compactInfoSection: some View {
        let isUltraCompact = coverHeight <= 66
        return VStack(alignment: .leading, spacing: isUltraCompact ? 3 : 4) {
            Text(entry.displayTitle(language: language))
                .font(.system(size: isUltraCompact ? 12.5 : 13, weight: .bold))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .truncationMode(.tail)
                .padding(.trailing, isFavorite || onToggleFavorite != nil ? 32 : 0)

            Text(entry.displayComposer(language: language))
                .font(.system(size: isUltraCompact ? 10 : 10.5, weight: .medium))
                .foregroundColor(theme.gold)
                .lineLimit(1)
                .truncationMode(.tail)
                .padding(.trailing, isFavorite || onToggleFavorite != nil ? 32 : 0)

            HStack(spacing: isUltraCompact ? 3.5 : 4) {
                HStack(spacing: 2) {
                    Image(systemName: "tuningfork")
                        .font(.system(size: 8.5))
                        .foregroundColor(theme.textMuted)
                    Text(MusicTheory.keySignatureLabel(entry.keySignature, language: language))
                        .font(.system(size: isUltraCompact ? 9.5 : 10, weight: .medium))
                        .foregroundColor(theme.textSecondary)
                        .lineLimit(1)
                        .truncationMode(.tail)
                        .minimumScaleFactor(0.82)
                }

                HStack(spacing: 2) {
                    Image(systemName: "metronome")
                        .font(.system(size: 8.5))
                        .foregroundColor(theme.textMuted)
                    Text("\(Int(entry.bpm.rounded()))")
                        .font(.system(size: isUltraCompact ? 9.5 : 10, weight: .medium))
                        .foregroundColor(theme.textSecondary)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }

                Spacer(minLength: 2)

                Text(formatDuration(entry.displayDurationSec))
                    .font(PianoFont.mono(isUltraCompact ? 9 : 9.5, weight: .medium))
                    .foregroundColor(theme.textMuted)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .padding(.top, 1)
        }
        .padding(.horizontal, isUltraCompact ? 7.5 : 8.5)
        .padding(.vertical, isUltraCompact ? 6 : 7)
    }

    private func gradeColor(_ grade: Int) -> Color {
        switch grade {
        case 1...2: return Color(hex: 0x34D399)
        case 3...5: return Color(hex: 0x38BDF8)
        case 6...8: return Color(hex: 0xFBBF24)
        default: return Color(hex: 0xFB7185)
        }
    }

    private func categoryShortLabel(_ category: SongCategory) -> String {
        switch category {
        case .beginner: return language.text("categories.piano.badges.beginner")
        case .etude: return language.text("categories.piano.badges.etude")
        case .classical: return language.text("categories.piano.badges.classical")
        case .modern: return language.text("categories.piano.badges.modern")
        case .ost: return language.text("categories.piano.badges.ost")
        case .pop: return language.text("categories.piano.badges.pop")
        }
    }

    private func formatDuration(_ sec: Double) -> String {
        let clamped = max(0, Int(sec.rounded()))
        return String(format: "%d:%02d", clamped / 60, clamped % 60)
    }
}

private struct CompactCardPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.975 : 1.0)
            .opacity(configuration.isPressed ? 0.92 : 1.0)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

struct SongSearchBar: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var search: SongSearchInput
    @Binding var query: String
    let language: AppLanguage

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass")
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(theme.gold)

            SongSearchField(
                input: search,
                query: $query,
                placeholder: language.text("ui.home.searchPlaceholder"),
                fontSize: 13.5
            )
            .fixedSize(horizontal: false, vertical: true)

            if search.hasText || !query.isEmpty {
                Button {
                    search.clear()
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 14))
                        .foregroundColor(theme.textMuted)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(language.text("ui.home.clearSearch"))
            }
        }
        .padding(.horizontal, 11)
        .padding(.vertical, 7)
        .glassCard(theme: theme, cornerRadius: 11)
    }
}

private struct HomeCategoryPillsView: View {
    @ObservedObject var appVM: AppViewModel
    let theme: PianoTheme
    let language: AppLanguage

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                categoryPill(
                    title: language.text("ui.home.all"),
                    count: appVM.categoryCount(nil),
                    selected: appVM.selectedCategory == nil
                ) {
                    HapticsManager.selection()
                    appVM.selectedCategory = nil
                }

                ForEach(SongCategory.allCases.filter { appVM.categoryCount($0) > 0 }, id: \.self) { category in
                    categoryPill(
                        title: category.shortLabel(language: language),
                        count: appVM.categoryCount(category),
                        selected: appVM.selectedCategory == category
                    ) {
                        HapticsManager.selection()
                        appVM.selectedCategory = category
                    }
                }
            }
            .padding(.vertical, 1)
        }

        if !appVM.homeArtistFacets.isEmpty {
            HomeArtistFilterView(facets: appVM.homeArtistFacets,
                                 total: appVM.categoryCount(appVM.selectedCategory),
                                 language: language, isPop: appVM.selectedCategory == .pop,
                                 composerKey: $appVM.selectedArtistKey)
                .id(appVM.selectedCategory)
        }
    }

    private func categoryPill(title: String, count: Int, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Text(title)
                    .font(.system(size: 12, weight: selected ? .bold : .medium))
                Text("\(count)")
                    .font(PianoFont.mono(10.5, weight: .semibold))
                    .opacity(selected ? 0.92 : 0.65)
            }
            .foregroundColor(selected ? Color(hex: 0x0A0C12) : theme.textSecondary)
            .padding(.horizontal, 10.5)
            .padding(.vertical, 5.5)
            .background(
                Capsule()
                    .fill(
                        selected
                            ? AnyShapeStyle(PianoTheme.selectionGradient)
                            : AnyShapeStyle(theme.surface)
                    )
            )
            .overlay(
                Capsule()
                    .strokeBorder(selected ? Color.clear : theme.borderHairline, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }
}

struct HomeArtistFilterView: View {
    @Environment(\.pianoTheme) private var theme
    let facets: [CatalogOrdering.ComposerFacet]
    let total: Int
    let language: AppLanguage
    var isPop = false
    @Binding var composerKey: String?

    var body: some View {
        let all = isPop ? (language.text("ui.home.allArtists")) : (language.text("ui.home.allComposers"))
        return HStack(spacing: 6) {
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 7) {
                        pill(all, count: total, key: nil).id("")
                        ForEach(facets, id: \.key) { facet in
                            pill(facet.displayName, count: facet.count, key: facet.key)
                        }
                    }
                }
                .frame(height: 36)
                .scrollDismissesKeyboard(.immediately)
                .onChange(of: composerKey) { value in
                    withAnimation { proxy.scrollTo(value ?? "", anchor: .center) }
                }
            }
            if facets.count > 3 {
                Menu {
                    Picker(all, selection: $composerKey) {
                        Text("\(all) (\(total))").tag(String?.none)
                        ForEach(facets, id: \.key) { facet in
                            Text("\(facet.displayName) (\(facet.count))").tag(Optional(facet.key))
                        }
                    }
                } label: {
                    Image(systemName: "line.3.horizontal.decrease.circle")
                        .font(.title2).foregroundColor(theme.gold)
                        .frame(width: 36, height: 36)
                }
                .accessibilityLabel(isPop ? (language.text("ui.home.artistFilterPop"))
                                          : (language.text("ui.home.artistFilterClassical")))
            }
        }
    }

    private func pill(_ name: String, count: Int, key: String?) -> some View {
        let selected = key == composerKey
        return Button {
            HapticsManager.selection()
            composerKey = key
        } label: {
            Text("\(name) (\(count))")
                .font(.system(size: 13, weight: selected ? .bold : .medium))
                .foregroundColor(selected ? theme.goldBright : theme.textSecondary)
                .padding(.horizontal, 12).frame(height: 32)
                .background(Capsule().fill(selected ? theme.goldSoft : theme.surface))
                .overlay(Capsule().strokeBorder(selected ? theme.borderGold : theme.borderHairline))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private struct HomeFilterControlsView: View {
    @ObservedObject var appVM: AppViewModel
    let theme: PianoTheme
    let language: AppLanguage

    private var selectedGradeLabel: String {
        if let grade = appVM.selectedDifficulty {
            return language.text("ui.home.gradeLabel", ["grade": String(grade)])
        }
        return language.text("ui.home.allGrades")
    }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 5.5) {
                Menu {
                    ForEach(HomeGroupBy.allCases) { mode in
                        Button {
                            HapticsManager.selection()
                            appVM.groupBy = mode
                        } label: {
                            if appVM.groupBy == mode {
                                Label(mode.label(language: language), systemImage: "checkmark")
                            } else {
                                Text(mode.label(language: language))
                            }
                        }
                    }
                } label: {
                    filterMenuChip(
                        icon: "rectangle.grid.2x2",
                        text: appVM.groupBy.label(language: language),
                        active: appVM.groupBy != .none
                    )
                }

                Menu {
                    ForEach(HomeSortBy.allCases) { mode in
                        Button {
                            HapticsManager.selection()
                            appVM.sortBy = mode
                        } label: {
                            if appVM.sortBy == mode {
                                Label(mode.label(language: language), systemImage: "checkmark")
                            } else {
                                Text(mode.label(language: language))
                            }
                        }
                    }
                } label: {
                    filterMenuChip(
                        icon: "arrow.up.arrow.down",
                        text: appVM.sortBy.label(language: language),
                        active: appVM.sortBy != .popular
                    )
                }

                Menu {
                    ForEach(HomeKeyFilter.allCases) { kf in
                        Button {
                            HapticsManager.selection()
                            appVM.keyFilter = kf
                        } label: {
                            if appVM.keyFilter == kf {
                                Label(kf.label(language: language), systemImage: "checkmark")
                            } else {
                                Text(kf.label(language: language))
                            }
                        }
                    }
                } label: {
                    filterMenuChip(
                        icon: "music.note",
                        text: appVM.keyFilter.label(language: language),
                        active: appVM.keyFilter != .all
                    )
                }

                Menu {
                    Button {
                        HapticsManager.selection()
                        appVM.selectedDifficulty = nil
                    } label: {
                        if appVM.selectedDifficulty == nil {
                            Label(language.text("ui.home.allGrades"), systemImage: "checkmark")
                        } else {
                            Text(language.text("ui.home.allGrades"))
                        }
                    }

                    ForEach(1...10, id: \.self) { grade in
                        Button {
                            HapticsManager.selection()
                            appVM.selectedDifficulty = grade
                        } label: {
                            let label = language.text("ui.home.gradeLabel", ["grade": String(grade)])
                            if appVM.selectedDifficulty == grade {
                                Label(label, systemImage: "checkmark")
                            } else {
                                Text(label)
                            }
                        }
                    }
                } label: {
                    filterMenuChip(
                        icon: "chart.bar.fill",
                        text: selectedGradeLabel,
                        active: appVM.selectedDifficulty != nil
                    )
                }

                if appVM.hasActiveFilters {
                    Button {
                        appVM.resetFilters()
                    } label: {
                        Image(systemName: "arrow.counterclockwise")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(theme.goldBright)
                            .frame(width: 26, height: 26)
                            .background(Circle().fill(theme.goldSoft))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(language.text("ui.home.resetFilters"))
                }
            }
            .padding(.vertical, 1)
            .padding(.trailing, 10)
        }
        .mask(
            HStack(spacing: 0) {
                Color.black
                LinearGradient(
                    colors: [Color.black, Color.black.opacity(0.0)],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .frame(width: 12)
            }
        )
    }

    private func filterMenuChip(icon: String, text: String, active: Bool = false) -> some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.system(size: 10, weight: .semibold))
                .foregroundColor(active ? theme.goldBright : theme.gold)
            Text(text)
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(active ? theme.goldBright : theme.textPrimary)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
            Image(systemName: "chevron.down")
                .font(.system(size: 8.5, weight: .semibold))
                .foregroundColor(active ? theme.gold : theme.textMuted)
        }
        .padding(.horizontal, 8.5)
        .padding(.vertical, 5)
        .background(
            Capsule()
                .fill(active ? theme.goldSoft : theme.surface)
        )
        .overlay(
            Capsule()
                .strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 0.9)
        )
    }
}

private struct HomeFavoritesSectionView: View {
    @ObservedObject var appVM: AppViewModel
    let theme: PianoTheme
    let language: AppLanguage
    let onOpenAll: () -> Void

    var body: some View {
        let entries = appVM.favoriteEntries
        VStack(alignment: .leading, spacing: 6) {
            Button(action: onOpenAll) {
                VStack(alignment: .leading, spacing: 5) {
                    HStack(spacing: 6) {
                        Image(systemName: "heart.fill").foregroundColor(theme.rose)
                        Text(language.text("ui.home.favorites"))
                            .font(.system(size: 15, weight: .bold))
                            .foregroundColor(theme.textPrimary)
                        Text("\(entries.count)")
                            .font(PianoFont.mono(11, weight: .semibold))
                            .foregroundColor(theme.rose)
                            .padding(.horizontal, 7).padding(.vertical, 2)
                            .background(Capsule().fill(theme.rose.opacity(0.12)))
                        Spacer()
                        Text(language.text("ui.home.viewAll"))
                        Image(systemName: "chevron.right").font(.caption2.bold())
                    }
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(theme.gold)
                    if entries.isEmpty {
                        Text(language.text("ui.home.favoritesEmpty"))
                            .font(.caption)
                            .foregroundColor(theme.textSecondary)
                            .lineLimit(1)
                    }
                }
                .padding(.horizontal, 11).padding(.vertical, 8)
                .glassCard(theme: theme, cornerRadius: 12)
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("openFavorites")
            if !entries.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 9) {
                        ForEach(entries) { entry in
                            CompactSongCardView(
                                entry: entry, language: language, isLoading: appVM.loadingSongId == entry.id,
                                playCount: appVM.playCount(for: entry.id), coverHeight: 60, isFavorite: true,
                                onToggleFavorite: { appVM.toggleFavorite(entry.id) }, trackPrefix: "previewTrack"
                            ) {
                                appVM.selectSongFromFavorites(entry, filteredEntries: entries)
                            }
                            .frame(width: 184)
                        }
                    }
                }
                .scrollDismissesKeyboard(.immediately)
            }
        }
    }
}
