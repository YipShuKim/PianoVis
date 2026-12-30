import SwiftUI

private struct SolfegePhrase {
    let startIndex: Int
    var endIndex: Int
    var notes: [LeadMelodyNote]
}

@MainActor
private enum SolfegePhraseCache {
    static var cachedKey: String = ""
    static var cachedPhrases: [SolfegePhrase] = []

    static func phrases(
        for song: SongDefinition,
        leadMelody: [LeadMelodyNote]
    ) -> [SolfegePhrase] {
        let key = "\(song.id)#\(leadMelody.count)#\(song.meta.timeSignature.numerator)/\(song.meta.timeSignature.denominator)#\(song.pickupBeats)"
        if key == cachedKey {
            return cachedPhrases
        }
        let built = buildSolfegePhrases(
            leadMelody: leadMelody,
            beatsPerMeasure: MusicTheory.beatsPerMeasure(song.meta.timeSignature),
            pickupBeats: song.pickupBeats
        )
        cachedKey = key
        cachedPhrases = built
        return built
    }

    private static func computeMedianIoi(_ leadMelody: [LeadMelodyNote]) -> Double {
        var iois: [Double] = []
        iois.reserveCapacity(max(0, leadMelody.count - 1))
        if leadMelody.count > 1 {
            for idx in 1..<leadMelody.count {
                let dt = leadMelody[idx].startBeat - leadMelody[idx - 1].startBeat
                if dt > 0.01 {
                    iois.append(dt)
                }
            }
        }
        guard !iois.isEmpty else { return 0.5 }
        iois.sort()
        let mid = iois.count / 2
        let raw = iois.count % 2 == 1 ? iois[mid] : (iois[mid - 1] + iois[mid]) * 0.5
        return max(0.25, min(1.0, raw))
    }

    private static func splitLongPhraseBalanced(
        _ phrase: SolfegePhrase,
        safeBpm: Double,
        pickupBeats: Double
    ) -> [SolfegePhrase] {
        let count = phrase.notes.count
        if count <= 8 {
            return [phrase]
        }

        let totalChunks = Int(ceil(Double(count) / 8.0))
        var out: [SolfegePhrase] = []
        out.reserveCapacity(totalChunks)
        var pos = 0
        var chunksLeft = totalChunks

        while chunksLeft > 1 {
            let remaining = count - pos
            let idealLen = Int((Double(remaining) / Double(chunksLeft)).rounded())
            let minLen = max(3, remaining - (chunksLeft - 1) * 8)
            let maxLen = min(8, remaining - (chunksLeft - 1) * 3)
            let searchStart = max(minLen, idealLen - 1)
            let searchEnd = min(maxLen, idealLen + 1)

            var bestLen = max(minLen, min(maxLen, idealLen))
            var bestScore = -Double.infinity

            if searchStart <= searchEnd {
                for len in searchStart...searchEnd {
                    let prev = phrase.notes[pos + len - 1]
                    let next = phrase.notes[pos + len]
                    let gap = max(0.0, next.startBeat - (prev.startBeat + max(0.0, prev.durationBeats)))
                    let ioi = max(0.0, next.startBeat - prev.startBeat)
                    let prevMeasure = Int(floor(max(0.0, prev.startBeat - pickupBeats) / safeBpm))
                    let nextMeasure = Int(floor(max(0.0, next.startBeat - pickupBeats) / safeBpm))
                    let crossesBarline = nextMeasure > prevMeasure ? 0.6 : 0.0
                    let score = gap * 3.0 + ioi * 2.0 + crossesBarline
                    if score > bestScore + 1e-6
                        || (abs(score - bestScore) <= 1e-6 && abs(len - idealLen) < abs(bestLen - idealLen))
                    {
                        bestScore = score
                        bestLen = len
                    }
                }
            }

            out.append(
                SolfegePhrase(
                    startIndex: phrase.startIndex + pos,
                    endIndex: phrase.startIndex + pos + bestLen - 1,
                    notes: Array(phrase.notes[pos..<(pos + bestLen)])
                )
            )
            pos += bestLen
            chunksLeft -= 1
        }

        out.append(
            SolfegePhrase(
                startIndex: phrase.startIndex + pos,
                endIndex: phrase.endIndex,
                notes: Array(phrase.notes[pos..<count])
            )
        )
        return out
    }

    private static func buildSolfegePhrases(
        leadMelody: [LeadMelodyNote],
        beatsPerMeasure: Double,
        pickupBeats: Double
    ) -> [SolfegePhrase] {
        guard !leadMelody.isEmpty else { return [] }
        let safeBpm = max(0.5, beatsPerMeasure)
        let medianIoi = computeMedianIoi(leadMelody)
        let longNoteThreshold = max(1.25, medianIoi * 2.1)
        let twoBarIoiThreshold = max(0.75, medianIoi * 1.4)

        var naturalPhrases: [SolfegePhrase] = []
        var cur: [LeadMelodyNote] = []
        var curStartIdx = 0

        for idx in 0..<leadMelody.count {
            let note = leadMelody[idx]
            if cur.count >= 2 {
                let prev = leadMelody[idx - 1]
                let gap = note.startBeat - (prev.startBeat + max(0.0, prev.durationBeats))
                let ioi = note.startBeat - prev.startBeat
                let prevMeasure = Int(floor(max(0.0, prev.startBeat - pickupBeats) / safeBpm))
                let curMeasure = Int(floor(max(0.0, note.startBeat - pickupBeats) / safeBpm))

                let hitRestBreak = gap >= 0.5
                let hitLongNoteBreak = ioi >= longNoteThreshold
                let hitTwoBarBreak =
                    cur.count >= 4
                    && curMeasure > prevMeasure
                    && (curMeasure / 2) > (prevMeasure / 2)
                    && ioi >= twoBarIoiThreshold

                if hitRestBreak || hitLongNoteBreak || hitTwoBarBreak {
                    naturalPhrases.append(
                        SolfegePhrase(
                            startIndex: curStartIdx,
                            endIndex: idx - 1,
                            notes: cur
                        )
                    )
                    cur = []
                    curStartIdx = idx
                }
            }
            cur.append(note)
        }

        if !cur.isEmpty {
            naturalPhrases.append(
                SolfegePhrase(
                    startIndex: curStartIdx,
                    endIndex: leadMelody.count - 1,
                    notes: cur
                )
            )
        }

        var phrases: [SolfegePhrase] = []
        phrases.reserveCapacity(naturalPhrases.count)
        for natural in naturalPhrases {
            phrases.append(
                contentsOf: splitLongPhraseBalanced(
                    natural,
                    safeBpm: safeBpm,
                    pickupBeats: pickupBeats
                )
            )
        }

        if phrases.count >= 2 {
            let last = phrases[phrases.count - 1]
            let prev = phrases[phrases.count - 2]
            if let prevEndNote = prev.notes.last, let lastStartNote = last.notes.first {
                let gap = lastStartNote.startBeat - (prevEndNote.startBeat + max(0.0, prevEndNote.durationBeats))
                if last.notes.count <= 2 && prev.notes.count + last.notes.count <= 8 && gap < 1.5 {
                    phrases[phrases.count - 2].notes.append(contentsOf: last.notes)
                    phrases[phrases.count - 2].endIndex = last.endIndex
                    phrases.removeLast()
                }
            }
        }

        return phrases
    }
}

/// Interactive solfege ribbon matching Web `LyricsSolfegeBar.tsx`:
/// interactive segmented Fixed/Movable switch and close button sit OUTSIDE `TimelineView`
/// so 20Hz syllable chip updates never swallow taps, while balanced 3–8 note phrases stay aligned.
struct SolfegeRibbonView: View {
    @Environment(\.pianoTheme) private var theme

    let song: SongDefinition
    let engine: PlaybackEngine
    let leadMelodyNotes: [LeadMelodyNote]
    let solfegeSystem: SolfegeSystem
    let isPlaying: Bool
    let language: AppLanguage
    let compact: Bool
    let onChangeSolfegeSystem: (SolfegeSystem) -> Void
    let onHideBar: () -> Void

    private var controlHeight: CGFloat {
        compact ? 22 : 24
    }

    var body: some View {
        let phrases = SolfegePhraseCache.phrases(for: song, leadMelody: leadMelodyNotes)
        if !phrases.isEmpty {
            HStack(alignment: .center, spacing: compact ? 5.5 : 7.5) {
                solfegeSystemSwitch

                TimelineView(.animation(minimumInterval: 1.0 / 8.0, paused: !isPlaying)) { _ in
                    let liveBeat = engine.liveState.songId == song.id ? engine.liveState.currentBeat : 0
                    syllableChipsRow(phrases: phrases, beat: liveBeat)
                }
                .allowsHitTesting(false)

                hideRibbonButton
            }
            .padding(.horizontal, compact ? 6 : 8)
            .padding(.vertical, compact ? 3.5 : 4.5)
            .glassCapsule(theme: theme)
        }
    }

    // MARK: - Interactive Controls (Outside TimelineView)

    private var solfegeSystemSwitch: some View {
        HStack(spacing: 2) {
            systemSegmentButton(
                system: .fixed,
                title: language.text("ui.settingsDrawer.fixedDoOption")
            )
            systemSegmentButton(
                system: .movable,
                title: language.text("ui.settingsDrawer.movableDoOption")
            )
        }
        .padding(2)
        .frame(height: controlHeight)
        .background(
            Capsule()
                .fill(theme.isDark ? Color.white.opacity(0.06) : Color.black.opacity(0.05))
        )
        .overlay(
            Capsule()
                .strokeBorder(Color(hex: 0xD4AF5A, opacity: theme.isDark ? 0.28 : 0.36), lineWidth: 0.8)
        )
        .fixedSize(horizontal: true, vertical: false)
    }

    private func systemSegmentButton(system: SolfegeSystem, title: String) -> some View {
        let selected = solfegeSystem == system
        return Button {
            HapticsManager.selection()
            onChangeSolfegeSystem(system)
        } label: {
            Text(title)
                .font(.system(size: compact ? 9.5 : 10.5, weight: selected ? .bold : .semibold))
                .foregroundColor(
                    selected
                        ? (theme.isDark ? Color(hex: 0xFFE58F) : Color(hex: 0x784E06))
                        : theme.textSecondary.opacity(0.82)
                )
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, compact ? 6 : 7.5)
                .frame(height: controlHeight - 4)
                .background(
                    Capsule()
                        .fill(
                            selected
                                ? AnyShapeStyle(
                                    LinearGradient(
                                        colors: theme.isDark
                                            ? [Color(hex: 0xF5B432, opacity: 0.32), Color(hex: 0xD4AF37, opacity: 0.20)]
                                            : [Color(hex: 0xF5C85B, opacity: 0.42), Color(hex: 0xD4AF5A, opacity: 0.28)],
                                        startPoint: .topLeading,
                                        endPoint: .bottomTrailing
                                    )
                                )
                                : AnyShapeStyle(Color.clear)
                        )
                )
                .overlay(
                    Capsule()
                        .strokeBorder(
                            selected ? Color(hex: 0xF5C85B, opacity: theme.isDark ? 0.52 : 0.65) : Color.clear,
                            lineWidth: 0.8
                        )
                )
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private var hideRibbonButton: some View {
        Button {
            HapticsManager.selection()
            onHideBar()
        } label: {
            Image(systemName: "xmark")
                .font(.system(size: compact ? 8.5 : 9.5, weight: .bold))
                .foregroundColor(theme.textMuted)
                .frame(width: controlHeight, height: controlHeight)
                .background(
                    Circle()
                        .fill(theme.isDark ? Color.white.opacity(0.06) : Color.black.opacity(0.05))
                )
                .overlay(
                    Circle()
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )
                .contentShape(Circle().inset(by: -4))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(language.text("ui.lyricsBar.hideBarTitle"))
    }

    // MARK: - 20Hz Read-Only Syllable Chips

    private func syllableChipsRow(phrases: [SolfegePhrase], beat: Double) -> some View {
        let lookup = activeLeadState(atBeat: beat)
        let phraseIdx = findPhraseIndex(in: phrases, noteIndex: lookup.anchorIndex)
        let phrase = (phraseIdx >= 0 && phraseIdx < phrases.count) ? phrases[phraseIdx] : phrases[0]
        let chipMinWidth: CGFloat = compact ? 24 : 32

        return HStack(alignment: .center, spacing: compact ? 3.5 : 5) {
            ForEach(Array(phrase.notes.enumerated()), id: \.element.id) { offset, note in
                let globalIndex = phrase.startIndex + offset
                let isCurrent = globalIndex == lookup.activeIndex
                let isPast = lookup.activeIndex >= 0
                    ? (globalIndex < lookup.activeIndex)
                    : (lookup.anchorIndex > 0 && globalIndex <= lookup.anchorIndex)
                let label = note.displayLabel(system: solfegeSystem)

                Text(label)
                    .font(.system(size: compact ? 10 : 11.5, weight: isCurrent ? .bold : .semibold))
                    .foregroundColor(chipForeground(isCurrent: isCurrent))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .padding(.horizontal, compact ? 4.5 : 6)
                    .frame(minWidth: chipMinWidth, minHeight: controlHeight - 2, maxHeight: controlHeight - 2)
                    .background(chipBackground(isCurrent: isCurrent))
                    .overlay(chipBorder(isCurrent: isCurrent, isLeftHand: note.hand == .left))
                    .shadow(
                        color: isCurrent ? Color(hex: 0xF5B432, opacity: 0.45) : .clear,
                        radius: isCurrent ? 6 : 0
                    )
                    .opacity(isPast && !isCurrent ? 0.42 : 1.0)
            }
        }
        .frame(height: controlHeight)
    }

    private func chipForeground(isCurrent: Bool) -> Color {
        if isCurrent {
            return Color(hex: 0x161005)
        }
        return theme.isDark ? Color(hex: 0xE2E8F0, opacity: 0.80) : theme.textSecondary
    }

    private func chipBackground(isCurrent: Bool) -> some View {
        Capsule()
            .fill(
                isCurrent
                    ? AnyShapeStyle(
                        LinearGradient(
                            colors: [Color(hex: 0xFDE68A), Color(hex: 0xF5B942), Color(hex: 0xD99B1E)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    : AnyShapeStyle(
                        theme.isDark ? Color.white.opacity(0.05) : Color.black.opacity(0.045)
                    )
            )
    }

    private func chipBorder(isCurrent: Bool, isLeftHand: Bool) -> some View {
        let strokeColor: Color = isCurrent
            ? Color(hex: 0xFFF3C4, opacity: 0.85)
            : (theme.isDark ? Color.white.opacity(0.11) : Color.black.opacity(0.10))
        return Capsule()
            .stroke(
                strokeColor,
                style: StrokeStyle(
                    lineWidth: isCurrent ? 1.0 : 0.8,
                    dash: (!isCurrent && isLeftHand) ? [2.5, 2.0] : []
                )
            )
    }

    // MARK: - Binary Search Helpers

    private func activeLeadState(atBeat beat: Double) -> (activeIndex: Int, anchorIndex: Int) {
        let count = leadMelodyNotes.count
        guard count > 0 else { return (-1, 0) }
        let targetBeat = beat + 0.03
        var lo = 0
        var hi = count - 1
        var lastStarted = -1
        while lo <= hi {
            let mid = (lo + hi) >> 1
            if leadMelodyNotes[mid].startBeat <= targetBeat {
                lastStarted = mid
                lo = mid + 1
            } else {
                hi = mid - 1
            }
        }
        guard lastStarted >= 0 else {
            return (-1, 0)
        }
        let note = leadMelodyNotes[lastStarted]
        let inWindow = beat <= note.startBeat + max(0.18, note.durationBeats) + 0.12
        return (inWindow ? lastStarted : -1, lastStarted)
    }

    private func findPhraseIndex(in phrases: [SolfegePhrase], noteIndex: Int) -> Int {
        guard !phrases.isEmpty else { return -1 }
        var lo = 0
        var hi = phrases.count - 1
        while lo <= hi {
            let mid = (lo + hi) >> 1
            let phrase = phrases[mid]
            if noteIndex < phrase.startIndex {
                hi = mid - 1
            } else if noteIndex > phrase.endIndex {
                lo = mid + 1
            } else {
                return mid
            }
        }
        return noteIndex <= phrases[0].startIndex ? 0 : phrases.count - 1
    }
}
