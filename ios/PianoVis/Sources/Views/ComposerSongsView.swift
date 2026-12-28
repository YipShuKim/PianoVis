import SwiftUI

struct ComposerSongsView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    let composerName: String
    let entries: [SongCatalogEntry]
    let closeSheet: () -> Void
    @StateObject private var search = SongSearchInput()
    @State private var query = ""

    var body: some View {
        let results = query.isEmpty ? entries : CatalogOrdering.filterFavorites(
            entries: entries, composerKey: nil, searchQuery: query, sortBy: appVM.sortBy,
            playCounts: appVM.playCounts, playSeconds: appVM.playSeconds,
            lastPlayedAt: appVM.playLastPlayedAt, isEnglish: appVM.isEnglish
        )
        SongCollectionLayout {
            HStack(spacing: 10) {
                SongSearchBar(search: search, query: $query, isEnglish: appVM.isEnglish)
                Text(appVM.isEnglish ? "\(entries.count) pieces" : "\(entries.count) 首")
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(theme.gold)
                    .fixedSize()
            }
        } grid: {
            SongCollectionGrid(appVM: appVM, search: search, entries: results, trackPrefix: "composerTrack") { entry in
                search.endEditing()
                appVM.selectSongFromComposer(entry, composerName: composerName, entries: entries)
                closeSheet()
            }
        }
        .background(theme.pageGradient.ignoresSafeArea())
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .navigationTitle(composerName)
        .modifier(SongNavigationBar(isEnglish: appVM.isEnglish, isCollection: true))
    }
}
