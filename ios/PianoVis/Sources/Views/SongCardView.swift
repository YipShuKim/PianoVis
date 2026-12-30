import SwiftUI

struct FavoriteButton: View {
    @Environment(\.pianoTheme) private var theme
    let songId: String
    let isFavorite: Bool
    let language: AppLanguage
    let action: (() -> Void)?

    var body: some View {
        if let action {
            Button(action: action) {
                Image(systemName: isFavorite ? "heart.fill" : "heart")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(isFavorite ? theme.rose : theme.textMuted)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("favorite.\(songId)")
            .accessibilityLabel(isFavorite
                ? (language.text("ui.home.removeFavorite"))
                : (language.text("ui.home.addFavorite")))
        } else if isFavorite {
            Image(systemName: "heart.fill")
                .foregroundColor(theme.rose)
                .frame(width: 44, height: 44)
                .allowsHitTesting(false)
        }
    }
}

struct CatalogSongCard: View {
    @ObservedObject var appVM: AppViewModel
    let entry: SongCatalogEntry
    let metrics: AdaptiveLayoutMetrics
    let trackPrefix: String
    var trailingBadgeInset: CGFloat = 0
    let onTap: () -> Void

    var body: some View {
        if metrics.isCompactGridCard {
            CompactSongCardView(
                entry: entry, language: appVM.language, isLoading: appVM.loadingSongId == entry.id,
                playCount: appVM.playCount(for: entry.id), coverHeight: metrics.homeCoverHeight,
                isFavorite: appVM.isFavorite(entry.id), onToggleFavorite: { appVM.toggleFavorite(entry.id) },
                trackPrefix: trackPrefix, trailingBadgeInset: trailingBadgeInset, onTap: onTap
            )
        } else {
            SongCardView(
                entry: entry, language: appVM.language, isLoading: appVM.loadingSongId == entry.id,
                playCount: appVM.playCount(for: entry.id), coverHeight: metrics.homeCoverHeight,
                isFavorite: appVM.isFavorite(entry.id), onToggleFavorite: { appVM.toggleFavorite(entry.id) },
                trackPrefix: trackPrefix, trailingBadgeInset: trailingBadgeInset, onTap: onTap
            )
        }
    }
}

struct SongCardView: View {
    @Environment(\.pianoTheme) private var theme
    let entry: SongCatalogEntry
    let language: AppLanguage
    let isLoading: Bool
    let playCount: Int
    var coverHeight: CGFloat = 112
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
                coverSection
                infoSection
            }
            .background(theme.cardBackground)
            .contentShape(Rectangle())
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(theme.borderHairline, lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(theme.isDark ? 0.34 : 0.08), radius: 12, x: 0, y: 5)
            .overlay {
                if isLoading {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .fill(Color.black.opacity(0.45))
                    ProgressView()
                        .tint(PianoTheme.dark.goldBright)
                        .scaleEffect(1.1)
                }
            }
        }
        .buttonStyle(CardPressStyle())
        .accessibilityIdentifier("\(trackPrefix).\(entry.id)")
        .overlay(alignment: .bottomTrailing) {
            FavoriteButton(songId: entry.id, isFavorite: isFavorite, language: language, action: onToggleFavorite)
                .padding(.bottom, 29)
        }
    }

    private var coverSection: some View {
        ZStack(alignment: .topLeading) {
            PianoRollPreviewCanvas(
                entry: entry,
                preview: CatalogStore.shared.preview(for: entry.id),
                language: language
            )
            .frame(height: coverHeight)
            .frame(maxWidth: .infinity)

            HStack(spacing: 6) {
                gradePill
                Spacer()
                if playCount > 0 {
                    HStack(spacing: 3) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 8))
                        Text("\(playCount)")
                            .font(PianoFont.mono(10, weight: .semibold))
                    }
                    .foregroundColor(Color(hex: 0xFCD34D))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(Color.black.opacity(0.55)))
                }
                Text(categoryShortLabel(entry.category))
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(Color(hex: 0xE6ECF7))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(Capsule().fill(Color.black.opacity(0.52)))
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.14), lineWidth: 0.6))
            }
            .padding(8)
            .padding(.trailing, trailingBadgeInset)
        }
        .clipped()
    }

    private var gradePill: some View {
        let color = gradeColor(entry.difficulty)
        return Text(language.text("ui.home.gradeLabel", ["grade": String(entry.difficulty)]))
            .font(.system(size: 10, weight: .bold))
            .foregroundColor(color)
            .lineLimit(1)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .background(Capsule().fill(Color.black.opacity(0.58)))
            .overlay(Capsule().strokeBorder(color.opacity(0.52), lineWidth: 0.7))
    }

    private var infoSection: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(entry.displayTitle(language: language))
                .font(.system(size: 15.5, weight: .bold))
                .foregroundColor(theme.textPrimary)
                .lineLimit(1)
                .padding(.trailing, isFavorite || onToggleFavorite != nil ? 32 : 0)

            Text(entry.displayComposer(language: language))
                .font(.system(size: 12.5, weight: .medium))
                .foregroundColor(theme.gold)
                .lineLimit(1)
                .padding(.trailing, isFavorite || onToggleFavorite != nil ? 32 : 0)

            HStack(spacing: 8) {
                metaTag(icon: "tuningfork", text: MusicTheory.keySignatureLabel(entry.keySignature, language: language))
                metaTag(icon: "metronome", text: "\(Int(entry.bpm.rounded()))")
                Spacer(minLength: 4)
                Text(formatDuration(entry.displayDurationSec))
                    .font(PianoFont.mono(11, weight: .medium))
                    .foregroundColor(theme.textMuted)
            }
            .padding(.top, 2)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
    }

    private func metaTag(icon: String, text: String) -> some View {
        HStack(spacing: 3) {
            Image(systemName: icon)
                .font(.system(size: 9.5))
                .foregroundColor(theme.textMuted)
            Text(text)
                .font(.system(size: 11, weight: .medium))
                .foregroundColor(theme.textSecondary)
                .lineLimit(1)
        }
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

private struct CardPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.975 : 1.0)
            .opacity(configuration.isPressed ? 0.92 : 1.0)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

struct PianoRollPreviewCanvas: View {
    let entry: SongCatalogEntry
    let preview: SongPreview?
    let language: AppLanguage

    var body: some View {
        Canvas { ctx, size in
            let width = size.width
            let height = size.height

            // Midnight stage backdrop
            ctx.fill(
                Path(CGRect(origin: .zero, size: size)),
                with: .linearGradient(
                    Gradient(colors: [
                        Color(hex: 0x080E20),
                        Color(hex: 0x142138),
                        Color(hex: 0x080F20),
                    ]),
                    startPoint: .zero,
                    endPoint: CGPoint(x: 0, y: height)
                )
            )

            // Subtle radial accent glow
            let accent = Color(hexString: entry.accentColor, fallback: Color(hex: 0xD4AF5A))
            ctx.fill(
                Path(CGRect(origin: .zero, size: size)),
                with: .radialGradient(
                    Gradient(colors: [accent.opacity(0.22), accent.opacity(0.0)]),
                    center: CGPoint(x: width * 0.46, y: 18),
                    startRadius: 0,
                    endRadius: width * 0.56
                )
            )

            let top: CGFloat = 28
            let bottom: CGFloat = height - (preview != nil ? 22 : 6)
            let left: CGFloat = 8
            let span: CGFloat = max(1, width - left - 6)

            let low = Int(preview?.minMidi ?? 48)
            let high = max(low + 12, Int(preview?.maxMidi ?? 84))
            let step = (bottom - top) / CGFloat(high - low)

            func pitchY(_ midi: Int) -> CGFloat {
                let clamped = min(max(midi, low), high)
                return top + CGFloat(high - clamped) * step
            }

            // Left pitch ruler & concert-C octave lines
            for m in low...high {
                let y = pitchY(m)
                let keyColor = MusicTheory.isBlackKey(m)
                    ? Color(hex: 0x182137)
                    : Color(hex: 0xA9B8CC, opacity: 0.72)
                ctx.fill(Path(CGRect(x: 0, y: y - step * 0.5, width: 4, height: max(0.8, step))), with: .color(keyColor))
                if m % 12 == 0 {
                    ctx.fill(Path(CGRect(x: 4, y: y, width: width - 4, height: 0.6)), with: .color(Color(hex: 0xCEE4FF, opacity: 0.13)))
                }
            }

            // Measure lines
            let bar = max(1.0, Double(preview?.beatsPerMeasure ?? Float(MusicTheory.beatsPerMeasure(entry.timeSignature))))
            let pickup = Double(preview?.pickupBeats ?? Float(entry.pickupBeats ?? 0))
            let startBeat = Double(preview?.startBeat ?? 0)
            let endBeat = Double(preview?.endBeat ?? Float(max(1, entry.totalBeats)))
            let beatSpan = max(1.0, endBeat - startBeat)
            let barWidthPx = (bar / beatSpan) * Double(span)
            let barStride = barWidthPx >= 12 ? 1 : (barWidthPx >= 6 ? 2 : 4)
            let firstBar = max(0, Int(ceil((startBeat - pickup) / bar - 0.0001)))
            var barIdx = firstBar
            while pickup + Double(barIdx) * bar < endBeat {
                if barIdx % barStride == 0 {
                    let bx = left + span * CGFloat((pickup + Double(barIdx) * bar - startBeat) / beatSpan)
                    let alpha: Double = (barIdx % 4 == 0) ? 0.18 : 0.08
                    ctx.fill(Path(CGRect(x: bx, y: top - 2, width: 0.8, height: bottom - top + 4)), with: .color(Color(hex: 0xD9E7FF, opacity: alpha)))
                }
                barIdx += 1
            }

            // Piano-roll note bars
            if let preview, !preview.notes.isEmpty {
                var lhPath = Path()
                var rhPath = Path()
                var leadPath = Path()
                for note in preview.notes {
                    let x = left + span * CGFloat(note.xNorm)
                    let y = pitchY(Int(note.midi))
                    let barHeight: CGFloat = note.isLead ? 2.8 : 2.1
                    let barWidth = max(barHeight + 0.8, min(1.0 - CGFloat(note.xNorm), CGFloat(note.widthNorm)) * span)
                    let rect = CGRect(x: x, y: y - barHeight * 0.5, width: barWidth, height: barHeight)
                    let r = barHeight * 0.5
                    if note.isLead {
                        leadPath.addRoundedRect(in: rect, cornerSize: CGSize(width: r, height: r))
                    } else if note.isRightHand {
                        rhPath.addRoundedRect(in: rect, cornerSize: CGSize(width: r, height: r))
                    } else {
                        lhPath.addRoundedRect(in: rect, cornerSize: CGSize(width: r, height: r))
                    }
                }
                ctx.fill(lhPath, with: .color(Color(hex: 0x38BDF8, opacity: 0.78)))
                ctx.fill(rhPath, with: .color(Color(hex: 0xF59E0B, opacity: 0.85)))
                ctx.stroke(leadPath, with: .color(Color(hex: 0xFCD34D, opacity: 0.28)), lineWidth: 2.6)
                ctx.fill(leadPath, with: .color(Color(hex: 0xFEF08A, opacity: 0.96)))

                // Bottom caption bar with chords & excerpt time range
                let captionRect = CGRect(x: 0, y: height - 20, width: width, height: 20)
                ctx.fill(Path(captionRect), with: .color(Color(hex: 0x040914, opacity: 0.62)))
                ctx.fill(Path(CGRect(x: 0, y: height - 20, width: width, height: 0.7)), with: .color(Color(hex: 0xC2D4F3, opacity: 0.14)))

                let isFull = preview.startSec == 0 && preview.endSec == preview.totalSec
                let timeTag = isFull
                    ? (language.text("ui.home.fullSongTag"))
                    : "\(compactTime(preview.startSec))–\(compactTime(preview.endSec))"
                let timeText = Text(timeTag)
                    .font(.system(size: 9.5, weight: .medium, design: .monospaced))
                    .foregroundColor(Color(hex: 0xC8D6ED))
                let resolvedTime = ctx.resolve(timeText)
                let timeWidth = resolvedTime.measure(in: CGSize(width: width, height: 20)).width
                ctx.draw(resolvedTime, at: CGPoint(x: width - 8, y: height - 10), anchor: .trailing)

                if !preview.chords.isEmpty {
                    let maxChordWidth = max(0, width - 8 - 8 - timeWidth - 8)
                    let candidates = preview.chords.prefix(4).map { $0.1 }
                    var chosen: [String] = []
                    for chord in candidates {
                        let next = (chosen + [chord]).joined(separator: " · ")
                        let nextText = Text(next)
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundColor(Color(hex: 0xFFE6A7))
                        let nextWidth = ctx.resolve(nextText).measure(in: CGSize(width: width, height: 20)).width
                        if chosen.isEmpty || nextWidth <= maxChordWidth {
                            chosen.append(chord)
                        } else {
                            break
                        }
                    }
                    if !chosen.isEmpty && maxChordWidth > 16 {
                        let displayChords = chosen.joined(separator: " · ")
                        let chordText = Text(displayChords)
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundColor(Color(hex: 0xFFE6A7))
                        let resolvedChord = ctx.resolve(chordText)
                        ctx.drawLayer { layer in
                            layer.clip(to: Path(CGRect(x: 8, y: height - 20, width: maxChordWidth, height: 20)))
                            layer.draw(resolvedChord, at: CGPoint(x: 8, y: height - 10), anchor: .leading)
                        }
                    }
                }
            }
        }
    }

    private func compactTime(_ sec: Float) -> String {
        let s = max(0, Int(sec.rounded()))
        return String(format: "%d:%02d", s / 60, s % 60)
    }
}
