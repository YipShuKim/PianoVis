import SwiftUI

struct FavoritesView: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.dismiss) private var dismiss
    @ObservedObject var appVM: AppViewModel
    @StateObject private var search = SongSearchInput()
    @State private var query = ""
    @State private var composerKey: String?

    private var isEnglish: Bool { appVM.isEnglish }

    var body: some View {
        let favorites = appVM.favoriteEntries
        let facets = CatalogOrdering.composerFacets(for: favorites, isEnglish: isEnglish)
        let composer = facets.first { $0.key == composerKey }
        let results = composer == nil && query.isEmpty ? favorites : CatalogOrdering.filterFavorites(
            entries: favorites, composerKey: composer?.key, searchQuery: query, sortBy: appVM.sortBy,
            playCounts: appVM.playCounts, playSeconds: appVM.playSeconds,
            lastPlayedAt: appVM.playLastPlayedAt, isEnglish: isEnglish
        )

        NavigationStack {
            SongCollectionLayout {
                SongSearchBar(search: search, query: $query, isEnglish: isEnglish)
                HomeArtistFilterView(facets: facets, total: favorites.count, isEnglish: isEnglish,
                                     composerKey: $composerKey)
            } grid: {
                SongCollectionGrid(appVM: appVM, search: search, entries: results, trackPrefix: "favoriteTrack",
                                   isEmptyLibrary: favorites.isEmpty) { entry in
                    appVM.selectSongFromFavorites(entry, filteredEntries: results,
                                                  composerFilter: composer?.displayName, searchQuery: query)
                    dismiss()
                }
            }
            .background(theme.pageGradient.ignoresSafeArea())
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .navigationTitle(isEnglish ? "My Favorites" : "我喜爱的音乐")
            .modifier(SongNavigationBar(isEnglish: isEnglish, isCollection: true))
            .onChange(of: facets.map(\.key)) { keys in
                if let composerKey, !keys.contains(composerKey) { self.composerKey = nil }
            }
            .onReceive(appVM.willSelectSong) { search.endEditing() }
        }
        .preferredColorScheme(theme.colorScheme)
    }
}

struct SongCollectionLayout<Header: View, Grid: View>: View {
    @ViewBuilder let header: Header
    @ViewBuilder let grid: Grid

    var body: some View {
        GeometryReader { geometry in
            let metrics = AdaptiveLayoutMetrics(size: geometry.size, safeAreaInsets: geometry.safeAreaInsets)
            let viewport = metrics.duoCatalogViewport(in: geometry)
            VStack(spacing: 0) {
                VStack(spacing: 10) { header }
                    .padding(.horizontal, 14)
                    .padding(.top, 8)
                    .padding(.bottom, 10)
                    .frame(minHeight: viewport?.minimumHeaderHeight)
                grid.padding(.horizontal, 14)
                    .modifier(CatalogViewportModifier(viewport: viewport))
            }
        }
    }
}

struct SongCollectionGrid: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    let search: SongSearchInput
    let entries: [SongCatalogEntry]
    let trackPrefix: String
    var isEmptyLibrary = false
    let onSelect: (SongCatalogEntry) -> Void

    var body: some View {
        GeometryReader { geometry in
            let metrics = AdaptiveLayoutMetrics(size: geometry.size, safeAreaInsets: geometry.safeAreaInsets)
            let columns = Array(repeating: GridItem(.flexible(), spacing: metrics.homeGridSpacing),
                                count: metrics.homeColumnCount)
            ScrollView {
                if entries.isEmpty {
                    Text(isEmptyLibrary
                         ? (appVM.isEnglish ? "Tap a heart in the library to add a favorite." : "轻点曲库里的爱心，即可收藏曲目。")
                         : (appVM.isEnglish ? "No matching pieces" : "没有找到匹配的曲目"))
                        .font(.subheadline)
                        .foregroundColor(theme.textSecondary)
                        .frame(maxWidth: .infinity).padding(.vertical, 48)
                }
                LazyVGrid(columns: columns, spacing: metrics.homeGridSpacing) {
                    ForEach(entries) { entry in
                        CatalogSongCard(appVM: appVM, entry: entry, metrics: metrics, trackPrefix: trackPrefix) {
                            onSelect(entry)
                        }
                        .overlay {
                            if appVM.selectedSong?.id == entry.id {
                                RoundedRectangle(cornerRadius: metrics.isCompactGridCard ? 12 : 16)
                                    .strokeBorder(theme.goldBright, lineWidth: 2.5)
                                    .allowsHitTesting(false)
                            }
                        }
                    }
                }
                .padding(.vertical, 4)
            }
            .scrollDismissesKeyboard(.immediately)
            // 只有一首曲目时列表可能无法滚动，第一次上滑也应收起键盘。
            .simultaneousGesture(DragGesture().onChanged { drag in
                if search.isEditing, abs(drag.translation.height) > abs(drag.translation.width) {
                    search.endEditing()
                }
            })
        }
    }
}
