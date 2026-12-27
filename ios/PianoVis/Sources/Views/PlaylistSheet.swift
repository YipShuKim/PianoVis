import SwiftUI

struct PlaylistSheet: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.dismiss) private var dismiss
    @ObservedObject var appVM: AppViewModel

    @StateObject private var search = SongSearchInput()
    @State private var searchQuery: String = ""
    @State private var detent: PresentationDetent = .medium

    private var isEnglish: Bool { appVM.isEnglish }
    private var state: PlaylistState { appVM.playlistState }

    private struct IndexedTrack: Identifiable {
        let originalIndex: Int
        let entry: SongCatalogEntry
        var id: String { "\(entry.id)-\(originalIndex)" }
    }

    private var filteredTracks: [IndexedTrack] {
        let all = state.orderedEntries.enumerated().map { IndexedTrack(originalIndex: $0.offset, entry: $0.element) }
        let trimmed = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !trimmed.isEmpty else { return all }
        let tokens = trimmed.split(whereSeparator: { $0.isWhitespace }).map(String.init)
        return all.filter { item in
            let haystack = [
                item.entry.titleZh,
                item.entry.titleEn,
                item.entry.composer,
                item.entry.composerEn ?? "",
            ].joined(separator: " ").lowercased()
            return tokens.allSatisfy { haystack.contains($0) }
        }
    }

    var body: some View {
        NavigationStack {
            ScrollViewReader { proxy in
                let items = filteredTracks
                VStack(spacing: 0) {
                    headerControls(proxy: proxy, matchedCount: items.count)

                    Divider()
                        .overlay(theme.borderHairline)

                    trackListSection(items: items)
                }
                .background(theme.background.ignoresSafeArea())
                .onAppear {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) {
                        scrollToCurrent(proxy: proxy, animated: false)
                    }
                }
            }
            .onReceive(appVM.willSelectSong) { search.endEditing() }
            .navigationTitle(isEnglish ? "Playlist" : "播放列表")
            .navigationBarTitleDisplayMode(.inline)
            .background(TransparentNavigationBacking(barTintColor: UIColor(theme.gold)))
            .applyClearNavigationContainer()
            .applyHiddenNavigationBarBackground()
            .applyNativeVerticalToolbarBehavior()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    DuoNativeToolbarIconButton(systemImage: "xmark", accessibilityLabel: isEnglish ? "Close" : "关闭") {
                        search.endEditing()
                        dismiss()
                    }
                }
                .applyVerticalPreferredAxis()
            }
        }
        .preferredColorScheme(theme.colorScheme)
        .presentationDragIndicator(.visible)
        .presentationDetents([.medium, .large], selection: $detent)
        .onChange(of: search.isEditing) { editing in
            // Keep the keyboard-expanded sheet in place through the first scroll.
            if editing { detent = .large }
        }
    }

    // MARK: - Top Controls

    private func headerControls(proxy: ScrollViewProxy, matchedCount: Int) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            // Source label + position pill
            HStack(spacing: 6) {
                Image(systemName: "line.3.horizontal.decrease.circle")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(theme.gold)
                Text((isEnglish ? "Source: " : "列表来源：") + state.source.formattedLabel(isEnglish: isEnglish))
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundColor(theme.textSecondary)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if state.totalCount > 0 {
                    Text("\(state.displayPosition)/\(state.totalCount)")
                        .font(PianoFont.mono(11, weight: .bold))
                        .foregroundColor(theme.goldBright)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.horizontal, 7.5)
                        .padding(.vertical, 2.5)
                        .background(Capsule().fill(theme.goldSoft))
                        .overlay(Capsule().strokeBorder(theme.borderGold.opacity(0.6), lineWidth: 0.7))
                }
            }

            // Play order mode picker + reshuffle button
            HStack(spacing: 8) {
                HStack(spacing: 3) {
                    ForEach(PlayOrderMode.allCases) { mode in
                        let selected = state.mode == mode
                        Button {
                            HapticsManager.selection()
                            appVM.setPlayOrderMode(mode)
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: mode.systemImage)
                                    .font(.system(size: 11, weight: .semibold))
                                Text(mode.label(isEnglish: isEnglish))
                                    .font(.system(size: 11.5, weight: selected ? .bold : .medium))
                                    .lineLimit(1)
                            }
                            .foregroundColor(selected ? Color(hex: 0x0A0C12) : theme.textSecondary)
                            .frame(maxWidth: .infinity)
                            .frame(height: 32)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(
                                        selected
                                            ? AnyShapeStyle(LinearGradient(colors: [theme.goldBright, theme.gold], startPoint: .topLeading, endPoint: .bottomTrailing))
                                            : AnyShapeStyle(Color.clear)
                                    )
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(3)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.surface)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )

                if state.mode == .shuffle && state.totalCount > 1 {
                    Button {
                        HapticsManager.selection()
                        appVM.reshufflePlaylist()
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                            scrollToCurrent(proxy: proxy, animated: true)
                        }
                    } label: {
                        Image(systemName: "die.face.5")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(theme.goldBright)
                            .frame(width: 38, height: 38)
                            .background(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .fill(theme.goldSoft)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .strokeBorder(theme.borderGold.opacity(0.65), lineWidth: 0.8)
                            )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(isEnglish ? "Reshuffle" : "重新洗牌")
                }
            }

            // Up Next / Single Loop banner card
            upNextCard

            // Search bar + Locate current button
            HStack(spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundColor(theme.gold)
                    SongSearchField(
                        input: search,
                        query: $searchQuery,
                        placeholder: isEnglish ? "Filter this playlist…" : "在当前列表中搜索曲名或作曲家…",
                        fontSize: 12.5
                    )

                    if search.hasText || !searchQuery.isEmpty {
                        Button {
                            search.clear()
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 13))
                                .foregroundColor(theme.textMuted)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(isEnglish ? "Clear filter" : "清空搜索")
                    }
                }
                .padding(.horizontal, 10)
                .frame(height: 34)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(theme.surface)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )

                Button {
                    HapticsManager.selection()
                    search.clear()
                    search.endEditing()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                        scrollToCurrent(proxy: proxy, animated: true)
                    }
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: "scope")
                            .font(.system(size: 11.5, weight: .semibold))
                        Text(isEnglish ? "Locate" : "定位当前")
                            .font(.system(size: 11.5, weight: .semibold))
                    }
                    .foregroundColor(theme.goldBright)
                    .padding(.horizontal, 10)
                    .frame(height: 34)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(theme.goldSoft.opacity(0.8))
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(theme.borderGold.opacity(0.55), lineWidth: 0.8)
                    )
                }
                .buttonStyle(.plain)
                .disabled(state.totalCount == 0)
            }

            if !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                Text(
                    isEnglish
                        ? "\(matchedCount) / \(state.totalCount) matched"
                        : "匹配 \(matchedCount) / \(state.totalCount) 首"
                )
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(theme.textMuted)
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 10)
        .padding(.bottom, 12)
    }

    @ViewBuilder
    private var upNextCard: some View {
        if state.totalCount == 0 {
            EmptyView()
        } else if state.mode == .singleLoop {
            let manualNext = state.nextEntry(manual: true)
            HStack(spacing: 10) {
                Image(systemName: "repeat.1")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(theme.goldBright)
                    .frame(width: 28, height: 28)
                    .background(Circle().fill(theme.goldSoft))

                VStack(alignment: .leading, spacing: 2) {
                    Text(isEnglish ? "Single loop active (replays current track)" : "单曲循环中（播完重播当前曲目）")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(theme.textPrimary)
                        .lineLimit(1)
                    if let manualNext, state.canStep {
                        Text(
                            isEnglish
                                ? "Manual next: \(manualNext.displayTitle(isEnglish: true))"
                                : "手动切下一首：\(manualNext.displayTitle(isEnglish: false))"
                        )
                        .font(.system(size: 11))
                        .foregroundColor(theme.textMuted)
                        .lineLimit(1)
                    } else {
                        Text(isEnglish ? "Only one track in this queue" : "当前列表仅此一首")
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted)
                    }
                }
                Spacer(minLength: 4)
                if state.canStep {
                    Button {
                        HapticsManager.light()
                        appVM.playlistNext(manual: true)
                        dismiss()
                    } label: {
                        Text(isEnglish ? "Next" : "跳至此曲")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(theme.goldBright)
                            .padding(.horizontal, 9)
                            .padding(.vertical, 5)
                            .background(Capsule().fill(theme.goldSoft))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(10)
            .glassCard(theme: theme, cornerRadius: 12, goldBorder: true)
        } else if let next = state.nextEntry(manual: false), state.totalCount > 1 {
            Button {
                HapticsManager.light()
                appVM.playlistNext(manual: true)
                dismiss()
            } label: {
                HStack(spacing: 10) {
                    Image(systemName: "play.fill")
                        .font(.system(size: 11.5, weight: .bold))
                        .foregroundColor(Color(hex: 0x0A0C12))
                        .frame(width: 28, height: 28)
                        .background(Circle().fill(theme.goldBright))

                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 6) {
                            Text(isEnglish ? "Up Next" : "下一首")
                                .font(.system(size: 10, weight: .bold))
                                .foregroundColor(theme.goldBright)
                            Text(next.displayTitle(isEnglish: isEnglish))
                                .font(.system(size: 12.5, weight: .semibold))
                                .foregroundColor(theme.textPrimary)
                                .lineLimit(1)
                        }
                        Text("\(next.displayComposer(isEnglish: isEnglish)) · \(formatDuration(next.displayDurationSec))")
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 4)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(theme.textMuted)
                }
                .padding(10)
                .glassCard(theme: theme, cornerRadius: 12, goldBorder: true)
            }
            .buttonStyle(.plain)
        } else {
            HStack(spacing: 8) {
                Image(systemName: "repeat.1")
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(theme.textMuted)
                Text(isEnglish ? "Only one track in this queue — replays when finished" : "当前列表仅一首曲目，播完后自动重播")
                    .font(.system(size: 11.5))
                    .foregroundColor(theme.textSecondary)
                Spacer()
            }
            .padding(10)
            .glassCard(theme: theme, cornerRadius: 12)
        }
    }

    // MARK: - Track List

    private func trackListSection(items: [IndexedTrack]) -> some View {
        let nextIdx = state.nextQueueIndex

        return Group {
            if state.totalCount == 0 {
                emptyState(isEnglish ? "Playlist is empty" : "播放列表为空")
            } else if items.isEmpty {
                emptyState(isEnglish ? "No tracks match your filter" : "列表中未找到匹配的曲目")
            } else {
                ScrollView {
                    LazyVStack(spacing: 4) {
                        ForEach(items) { item in
                            let isCurrent = item.originalIndex == state.currentIndex
                            let isNext = item.originalIndex == nextIdx
                            trackRow(item: item, isCurrent: isCurrent, isNext: isNext)
                                .id(item.originalIndex)
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                }
                .scrollDismissesKeyboard(.immediately)
            }
        }
    }

    private func trackRow(item: IndexedTrack, isCurrent: Bool, isNext: Bool) -> some View {
        let isLocal = ImportedSongStore.isImportedSongId(item.entry.id)
        let badgeLabel = isLocal
            ? (isEnglish ? "Local" : "本地")
            : item.entry.category.shortLabel(isEnglish: isEnglish)

        return Button {
            HapticsManager.light()
            appVM.playlistJump(to: item.originalIndex)
            dismiss()
        } label: {
            HStack(spacing: 10) {
                Group {
                    if isCurrent {
                        Image(systemName: "speaker.wave.2.fill")
                            .font(.system(size: 12.5, weight: .bold))
                            .foregroundColor(theme.goldBright)
                    } else {
                        Text("\(item.originalIndex + 1)")
                            .font(PianoFont.mono(11.5, weight: .medium))
                            .foregroundColor(theme.textMuted)
                    }
                }
                .frame(width: 28, alignment: .center)

                VStack(alignment: .leading, spacing: 2.5) {
                    HStack(spacing: 6) {
                        Text(item.entry.displayTitle(isEnglish: isEnglish))
                            .font(.system(size: 13.5, weight: isCurrent ? .bold : .medium))
                            .foregroundColor(isCurrent ? theme.goldBright : theme.textPrimary)
                            .lineLimit(1)
                        if isNext {
                            Text(isEnglish ? "Next" : "下一首")
                                .font(.system(size: 9.5, weight: .bold))
                                .foregroundColor(theme.goldBright)
                                .padding(.horizontal, 5.5)
                                .padding(.vertical, 1.5)
                                .background(Capsule().fill(theme.goldSoft))
                        }
                    }

                    HStack(spacing: 5) {
                        Text(item.entry.displayComposer(isEnglish: isEnglish))
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted)
                            .lineLimit(1)
                        Text("·")
                            .font(.system(size: 11))
                            .foregroundColor(theme.textMuted.opacity(0.6))
                        Text(badgeLabel)
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundColor(theme.textSecondary)
                            .lineLimit(1)
                    }
                }

                Spacer(minLength: 6)

                Text(formatDuration(item.entry.displayDurationSec))
                    .font(PianoFont.mono(11, weight: .medium))
                    .foregroundColor(isCurrent ? theme.goldBright : theme.textMuted)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 9)
            .background(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .fill(
                        isCurrent
                            ? theme.goldSoft.opacity(theme.isDark ? 0.9 : 0.95)
                            : (isNext ? theme.surface.opacity(0.85) : Color.clear)
                    )
            )
            .overlay(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .strokeBorder(
                        isCurrent ? theme.borderGold.opacity(0.75) : (isNext ? theme.borderHairline : Color.clear),
                        lineWidth: 0.8
                    )
            )
            .contentShape(Rectangle())
        }
        .accessibilityIdentifier("queueTrack.\(item.entry.id)")
        .buttonStyle(.plain)
    }

    private func emptyState(_ text: String) -> some View {
        VStack(spacing: 8) {
            Image(systemName: "music.note.list")
                .font(.system(size: 26))
                .foregroundColor(theme.textMuted)
            Text(text)
                .font(.system(size: 13))
                .foregroundColor(theme.textSecondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(24)
    }

    private func scrollToCurrent(proxy: ScrollViewProxy, animated: Bool) {
        guard state.currentIndex >= 0 && state.currentIndex < state.totalCount else { return }
        if animated {
            withAnimation(.easeOut(duration: 0.22)) {
                proxy.scrollTo(state.currentIndex, anchor: .center)
            }
        } else {
            proxy.scrollTo(state.currentIndex, anchor: .center)
        }
    }

    private func formatDuration(_ seconds: Double) -> String {
        let clamped = max(0, Int(seconds.rounded()))
        return String(format: "%d:%02d", clamped / 60, clamped % 60)
    }
}
