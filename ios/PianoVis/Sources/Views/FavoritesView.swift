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
            VStack(spacing: 10) {
                SongSearchBar(search: search, query: $query, isEnglish: isEnglish)
                composerPicker(facets, total: favorites.count)
                SongCollectionGrid(appVM: appVM, search: search, entries: results, trackPrefix: "favoriteTrack",
                                   isEmptyLibrary: favorites.isEmpty) { entry in
                    appVM.selectSongFromFavorites(entry, filteredEntries: results,
                                                  composerFilter: composer?.displayName, searchQuery: query)
                    dismiss()
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 8)
            .background(theme.pageGradient.ignoresSafeArea())
            .ignoresSafeArea(.keyboard, edges: .bottom)
            .navigationTitle(isEnglish ? "My Favorites" : "我喜爱的音乐")
            .modifier(SongNavigationBar(isEnglish: isEnglish))
            .onChange(of: facets.map(\.key)) { keys in
                if let composerKey, !keys.contains(composerKey) { self.composerKey = nil }
            }
            .onReceive(appVM.willSelectSong) { search.endEditing() }
        }
        .preferredColorScheme(theme.colorScheme)
    }

    private func composerPicker(_ facets: [CatalogOrdering.ComposerFacet], total: Int) -> some View {
        let all = isEnglish ? "All Composers" : "全部作者"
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
                .accessibilityLabel(isEnglish ? "Filter by composer" : "按作者筛选")
            }
        }
    }

    private func pill(_ name: String, count: Int, key: String?) -> some View {
        let selected = key == composerKey
        return Button {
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
