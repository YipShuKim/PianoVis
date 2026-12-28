import SwiftUI

struct ComposerSongsView: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    let composerName: String
    let entries: [SongCatalogEntry]
    let closeSheet: () -> Void
    @StateObject private var search = SongSearchInput()
    @State private var query = ""

    private var displayComposerName: String {
        CatalogOrdering.composerName(in: entries, language: appVM.language) ?? composerName
    }

    var body: some View {
        let results = CatalogOrdering.filterFavorites(
            entries: entries, composerKey: nil, searchQuery: query, sortBy: appVM.sortBy,
            playCounts: appVM.playCounts, playSeconds: appVM.playSeconds,
            lastPlayedAt: appVM.playLastPlayedAt, language: appVM.language
        )
        SongCollectionLayout {
            HStack(spacing: 10) {
                SongSearchBar(search: search, query: $query, language: appVM.language)
                Text(appVM.language.text("ui.home.songCountSuffix", ["count": String(entries.count)]))
                    .font(.subheadline.weight(.semibold))
                    .foregroundColor(theme.gold)
                    .fixedSize()
            }
        } grid: {
            SongCollectionGrid(appVM: appVM, search: search, entries: results, trackPrefix: "composerTrack") { entry in
                search.endEditing()
                appVM.selectSongFromComposer(entry, composerName: displayComposerName, entries: results)
                closeSheet()
            }
        }
        .background(theme.pageGradient.ignoresSafeArea())
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .navigationTitle(displayComposerName)
        .modifier(SongNavigationBar(language: appVM.language, isCollection: true))
    }
}
