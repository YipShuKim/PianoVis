import CoreGraphics
import CoreText
import PDFKit
import SwiftUI
import UIKit
import XCTest
@testable import PianoVis

@MainActor
final class SheetA4ExportTests: XCTestCase {
    private func ensureOfflineAudio() {
        let key = "PIANOVIS_UI_TEST"
        if ProcessInfo.processInfo.environment[key] != "1" {
            setenv(key, "1", 1)
        }
        XCTAssertTrue(PianoAudioEngine.usesOfflineAudio, "Tests must stay strictly audio-isolated")
    }

    private func loadFurElise() async throws -> SongDefinition {
        let catalog = CatalogStore.shared
        catalog.loadIfNeeded()
        let entry = try XCTUnwrap(catalog.entry(for: "fur-elise"), "Bundled catalog must contain fur-elise")
        return try await ScoreLoader.shared.loadSong(for: entry)
    }

    private func makeOptions(
        song: SongDefinition,
        density: A4SheetDensity = .standard,
        badgeMode: NoteBadgeMode = .none,
        showMeasureNumbers: Bool = true,
        showShiftAndCrossover: Bool = false
    ) -> A4ExportOptions {
        A4ExportOptions(
            handMode: .both,
            noteBadgeMode: badgeMode,
            solfegeSystem: .fixed,
            showPedal: true,
            showDynamics: true,
            showChords: false,
            showRests: true,
            showShiftAndCrossover: showShiftAndCrossover,
            showMeasureNumbers: showMeasureNumbers,
            density: density,
            language: .simplifiedChinese,
            title: song.meta.displayTitle(language: .simplifiedChinese),
            subtitle: song.meta.displaySubtitle(language: .simplifiedChinese),
            composer: song.meta.displayComposer(language: .simplifiedChinese),
            metaLine: A4ExportMetaBuilder.metaLine(for: song, language: .simplifiedChinese),
            pageFooterLeft: "PianoVis · piano.ypw.io",
            crossoverTag: AppLanguage.simplifiedChinese.text("ui.sheet.crossoverTag"),
            pageNumberFormatter: { p, total in "第 \(p) / \(total) 页" }
        )
    }

    private func segIntersect(_ a: CGPoint, _ b: CGPoint, _ c: CGPoint, _ d: CGPoint) -> Bool {
        func cross(_ p: CGPoint, _ q: CGPoint, _ r: CGPoint) -> CGFloat {
            (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
        }
        let o1 = cross(a, b, c)
        let o2 = cross(a, b, d)
        let o3 = cross(c, d, a)
        let o4 = cross(c, d, b)
        return (o1 * o2 < 0) && (o3 * o4 < 0)
    }

    private func inRotatedEllipse(px: CGFloat, py: CGFloat, cx: CGFloat, cy: CGFloat, rx: CGFloat, ry: CGFloat) -> Bool {
        let theta = CGFloat(-18.0 * .pi / 180.0)
        let c = cos(theta)
        let s = sin(theta)
        let dx = px - cx
        let dy = py - cy
        let u = dx * c + dy * s
        let v = -dx * s + dy * c
        return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1.0
    }

    func testAllSmuflGlyphsParseToValidPaths() {
        XCTAssertNotNil(Bundle.main.url(forResource: "BRAVURA_OFL", withExtension: "txt"))
        let pedLine = CTLineCreateWithAttributedString(NSAttributedString(string: "Ped.", attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): SheetA4Renderer.pedalFont,
        ]))
        let pedW = CGFloat(CTLineGetTypographicBounds(pedLine, nil, nil, nil))
        XCTAssertGreaterThanOrEqual(A4PageMetrics.pedalLabelWidth - 1 - pedW, 2)
        for glyph in SmuflGlyph.allCases {
            let p = BravuraSmuflGlyphs.path(for: glyph)
            let m = BravuraSmuflGlyphs.metrics(for: glyph)
            XCTAssertEqual(p.boundingBoxOfPath.minX, m.x0, accuracy: 0.011, glyph.rawValue)
            XCTAssertEqual(p.boundingBoxOfPath.maxX, m.x1, accuracy: 0.011, glyph.rawValue)
            XCTAssertEqual(p.boundingBoxOfPath.minY, m.y0, accuracy: 0.011, glyph.rawValue)
            XCTAssertEqual(p.boundingBoxOfPath.maxY, m.y1, accuracy: 0.011, glyph.rawValue)
            XCTAssertFalse(p.isEmpty, "Glyph \(glyph.rawValue) parsed to empty CGPath")
            let box = p.boundingBoxOfPath
            XCTAssertTrue(box.origin.x.isFinite && box.origin.y.isFinite && box.width.isFinite && box.height.isFinite,
                          "Glyph \(glyph.rawValue) has non-finite bounds: \(box)")
            XCTAssertGreaterThan(box.width, 0.5, "Glyph \(glyph.rawValue) has degenerate width")
            XCTAssertGreaterThan(box.height, 0.5, "Glyph \(glyph.rawValue) has degenerate height")
        }
        // Verify modern short Bravura ss02 flags and zero stem-tip overshoot on 32nd flags
        for g in [SmuflGlyph.flag8thUp, .flag8thDown] {
            let m = BravuraSmuflGlyphs.metrics(for: g)
            XCTAssertLessThanOrEqual(m.y1 - m.y0, 23.5, g.rawValue)
        }
        for g in [SmuflGlyph.flag16thUp, .flag16thDown] {
            let m = BravuraSmuflGlyphs.metrics(for: g)
            XCTAssertLessThanOrEqual(m.y1 - m.y0, 26.5, g.rawValue)
        }
        for g in [SmuflGlyph.flag32ndUp, .flag32ndDown] {
            let m = BravuraSmuflGlyphs.metrics(for: g)
            XCTAssertLessThanOrEqual(m.y1 - m.y0, 34.5, g.rawValue)
        }
        XCTAssertGreaterThanOrEqual(BravuraSmuflGlyphs.metrics(for: .flag32ndUp).y0, -0.05)
        XCTAssertLessThanOrEqual(BravuraSmuflGlyphs.metrics(for: .flag32ndDown).y1, 0.05)
    }

    func testBeamPolygonVerticalEdgesAndTimeSigGap() {
        let quad = BravuraSmuflGlyphs.beamPolygonPath(
            x1: 100, y1: 80, x2: 140, y2: 72,
            thickness: 3.6, halfStem: 0.625
        )
        let box = quad.boundingBoxOfPath
        XCTAssertEqual(box.minX, 99.375, accuracy: 1e-4)
        XCTAssertEqual(box.maxX, 140.625, accuracy: 1e-4)
        var pts: [CGPoint] = []
        quad.applyWithBlock { elem in
            if elem.pointee.type == .moveToPoint || elem.pointee.type == .addLineToPoint {
                pts.append(elem.pointee.points[0])
            }
        }
        guard pts.count == 4 else { return XCTFail("Expected four corners") }
        XCTAssertEqual(pts[0].x, pts[3].x, accuracy: 1e-4)
        XCTAssertEqual(pts[1].x, pts[2].x, accuracy: 1e-4)
        XCTAssertEqual(pts[3].y - pts[0].y, 3.6, accuracy: 1e-4)
        XCTAssertEqual(pts[2].y - pts[1].y, 3.6, accuracy: 1e-4)

        XCTAssertEqual(pts[0].y, 78.325, accuracy: 1e-4)
        for side in [BeamStubSide.left, .right] {
            let left = side == .left
            let stub = BravuraSmuflGlyphs.beamPolygonPath(
                x1: 100, y1: 80, x2: left ? 91 : 109, y2: left ? 81.8 : 78.2,
                thickness: 2.9, halfStem: 0.625, stub: side
            ).boundingBoxOfPath
            XCTAssertEqual(stub.minX, left ? 91 : 99.375)
            XCTAssertEqual(stub.maxX, left ? 100.625 : 109)
        }
        let tiny = BravuraSmuflGlyphs.beamPolygonPath(
            x1: 30, y1: 10, x2: 30, y2: 10, thickness: 3, halfStem: 0.65
        ).boundingBoxOfPath
        XCTAssertEqual(tiny.width, 1.3, accuracy: 1e-6)
        XCTAssertEqual(tiny.height, 3)

        let scale = BravuraSmuflGlyphs.timeSigInitialScale
        XCTAssertEqual(scale, 0.92)
        XCTAssertEqual(BravuraSmuflGlyphs.timeSigInlineScale, 0.86)
        XCTAssertEqual(BravuraSmuflGlyphs.timeSigNumOffsetY, 9.5)
        XCTAssertEqual(BravuraSmuflGlyphs.timeSigDenOffsetY, 30.5)
        for (numGlyph, denGlyph) in [(SmuflGlyph.timeSig2, SmuflGlyph.timeSig4), (.timeSig2, .timeSig8), (.timeSig3, .timeSig8), (.timeSig4, .timeSig4)] {
            let numBox = BravuraSmuflGlyphs.path(for: numGlyph).boundingBoxOfPath
            let denBox = BravuraSmuflGlyphs.path(for: denGlyph).boundingBoxOfPath
            let numTop = BravuraSmuflGlyphs.timeSigNumOffsetY + numBox.minY * scale
            let numBot = BravuraSmuflGlyphs.timeSigNumOffsetY + numBox.maxY * scale
            let denTop = BravuraSmuflGlyphs.timeSigDenOffsetY + denBox.minY * scale
            let denBot = BravuraSmuflGlyphs.timeSigDenOffsetY + denBox.maxY * scale
            XCTAssertGreaterThanOrEqual(numTop, -0.05)
            XCTAssertLessThanOrEqual(denBot, 40.05)
            XCTAssertGreaterThanOrEqual(denTop - numBot, 2.0, "\(numGlyph.rawValue)/\(denGlyph.rawValue) gap too tight")
        }
    }

    func testPedalReleaseCornerAndClippedContinuation() {
        for height: CGFloat in [0, 5, 7] {
            let path = CGMutablePath()
            BravuraSmuflGlyphs.addPedalBracket(to: path, start: 10, end: 50, baseline: 20, hookHeight: height)
            let ink = path.copy(strokingWithWidth: 2, lineCap: .butt, lineJoin: .miter, miterLimit: 10)
            XCTAssertTrue(ink.contains(CGPoint(x: 25, y: 20)))
            XCTAssertEqual(ink.contains(CGPoint(x: 50.8, y: 20.8)), height > 0)
            XCTAssertEqual(path.boundingBoxOfPath.minY, 20 - height)
        }
    }

    func testAccidentalSpellingMatchesLiveAndPrintedStaff() throws {
        let fMajor = KeySignature(tonic: "F", mode: "major", sharps: -1, labelZh: "F 大调", labelEn: "F Major")
        let cases: [(Int, [String?], KeySignature, String, Int, String?)] = [
            (70, ["flat", " B ", "♭"], .cMajor, "B♭4", 6, "♭"),
            (66, ["sharp", "Sharp", "#", "♯"], fMajor, "F♯4", 3, "♯"),
            (71, ["natural", "N", "♮"], fMajor, "B4", 6, "♮"),
            (60, ["#"], .cMajor, "B♯3", -1, "♯"),
            (59, ["b"], .cMajor, "C♭4", 0, "♭"),
            (61, ["##", "x", "X", "𝄪", "♯♯", "double-sharp"], fMajor, "B𝄪3", -1, "𝄪"),
            (58, ["bb", "𝄫", "♭♭", "double-flat"], .cMajor, "C𝄫4", 0, "𝄫"),
            (70, [nil, "", "  ", "?", "n", "flat"], fMajor, "B♭4", 6, nil)
        ]
        for (midi, spellings, key, badge, step, symbol) in cases {
            for raw in spellings {
                let note = NoteEvent(id: "a", midi: midi, startBeat: 0, durationBeats: 1,
                                     velocity: 0.8, hand: .right, finger: 3, accidental: raw)
                XCTAssertEqual(MusicTheory.formatNoteBadge(note: note, mode: .note, keySignature: key,
                                                           solfegeSystem: .fixed), badge, raw ?? "nil")
                let printed = MusicTheory.midiToStaffStep(midi, keySignature: key, accidental: raw)
                XCTAssertEqual(printed.diatonicStep, step)
                XCTAssertEqual(printed.accidentalSymbol, symbol)
                let live = try XCTUnwrap(SheetSegment.layout(sortedNotes: [note], bars: [0], meter: .commonTime,
                                                            changes: [], key: key).first)
                XCTAssertEqual(live.step, 28 + step)
                XCTAssertEqual(live.accidentalSymbol, raw == "flat" ? "♭" : symbol)
            }
        }
    }

    func testChordSymbolDisplay() {
        let cases = [
            "G#m": "G♯m", "Bb": "B♭", "Dm7b5": "Dm7♭5", "F#7/A#": "F♯7/A♯", "B/D#": "B/D♯",
            "Cb": "C♭", "Fb": "F♭", "E#": "E♯", "B#": "B♯", "C/Bb": "C/B♭", "Bbmaj7/Db": "B♭maj7/D♭",
            "G7b9#11": "G7♭9♯11", "b9": "♭9", "#11": "♯11", "m7b5": "m7♭5"
        ]
        for (raw, display) in cases {
            XCTAssertEqual(ChordSymbolDetector.formatDisplay(raw), display)
            XCTAssertEqual(ChordSymbolDetector.formatDisplay(display), display)
        }
        for raw in ["C", "Am", "Cadd9", "Cdim", "Cdim7", "Caug", "Csus4", "G7/B", "b", "sub", "xAb"] {
            XCTAssertEqual(ChordSymbolDetector.formatDisplay(raw), raw)
        }
        XCTAssertEqual(ChordSymbolDetector.detectChordSymbol(midis: [61, 65, 68]), "C#")
    }

    func testVerticalFingerStacking() async throws {
        ensureOfflineAudio()
        let song = try await loadFurElise()
        let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song, badgeMode: .finger, showShiftAndCrossover: true))
        let notes = Dictionary(uniqueKeysWithValues: song.notes.map { ($0.id, $0) })
        let chords = doc.pages.flatMap(\.systems).flatMap(\.chords).filter { $0.segments.count > 1 }
        XCTAssertTrue(chords.contains { $0.badgeLines.count >= 3 })
        for chord in chords {
            let attacks = chord.segments.filter { !$0.isContinuation }.compactMap { notes[$0.noteId] }
            var expected: [String] = []
            for note in attacks.sorted(by: { $0.midi > $1.midi }) where note.finger > 0 {
                let label = String(note.finger)
                if !expected.contains(label) { expected.append(label) }
            }
            XCTAssertEqual(chord.badgeLines, expected)
        }

        // Geometric clearance check for shifted chords on real fur-elise
        let fingerLineGap: CGFloat = A4PageMetrics.fingerLineGap
        let centerOff = CTFontGetCapHeight(A4PageMetrics.fingerFont) * 0.5
        var furEliseShiftCount = 0
        for sys in doc.pages.flatMap(\.systems) {
            for c in sys.chords where c.hasShift && !c.badgeLines.isEmpty {
                furEliseShiftCount += 1
                let isSingle = c.badgeLines.count == 1 && (c.badgeLines.first?.count ?? 0) <= 1
                let capR: CGFloat = isSingle ? 7.2 : 6.6
                let outerR: CGFloat = capR + 0.575
                let baseY = c.hand == .right
                    ? c.badgeAnchorY - CGFloat(c.badgeLines.count - 1) * fingerLineGap
                    : c.badgeAnchorY
                let topEdge = baseY - centerOff - outerR
                let botEdge = baseY + CGFloat(c.badgeLines.count - 1) * fingerLineGap - centerOff + outerR
                if c.hand == .right {
                    let obsTop = (c.hasStem && c.stemDir == -1) ? c.stemTipY : ((c.segments.map(\.y).min() ?? 0) - 4.5)
                    XCTAssertGreaterThanOrEqual(obsTop - botEdge, 5 - 0.001, "RH shift badge too close to notehead/stem in \(c.key)")
                } else {
                    let obsBot = (c.hasStem && c.stemDir == 1) ? c.stemTipY : ((c.segments.map(\.y).max() ?? 0) + 4.5)
                    XCTAssertGreaterThanOrEqual(topEdge - obsBot, 5 - 0.001, "LH shift badge too close to notehead/stem in \(c.key)")
                    for p in sys.pedals where p.x2 >= c.x - capR && p.x1 <= c.x + capR {
                        XCTAssertGreaterThanOrEqual(p.y - 8, botEdge - 0.5, "LH shift badge collides with Ped. in \(c.key)")
                    }
                }
            }
        }
        XCTAssertGreaterThan(furEliseShiftCount, 5, "Expected shifted chords in fur-elise")

        // Synthetic bass bottom-line 3-note shifted chord (upward stem) pixel symmetry & clearance check @ 3x
        let synthNotes = [
            NoteEvent(id: "prev", midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.8, hand: .left, finger: 1),
            NoteEvent(id: "g2", midi: 43, startBeat: 1, durationBeats: 0.5, velocity: 0.8, hand: .left, finger: 5),
            NoteEvent(id: "d3", midi: 50, startBeat: 1, durationBeats: 0.5, velocity: 0.8, hand: .left, finger: 3),
            NoteEvent(id: "g3", midi: 55, startBeat: 1, durationBeats: 0.5, velocity: 0.8, hand: .left, finger: 1),
        ]
        let synthMeta = SongCatalogEntry(
            id: "capsule-sym-test", slug: "capsule-sym-test", titleZh: "胶囊测试", titleEn: "Capsule Test",
            composer: "Test", composerEn: "Test", artistZh: nil, category: .classical,
            difficulty: 1, difficultyLabel: "1", bpm: 90, tempoMarking: "Moderato",
            timeSignature: .commonTime, timeSignatureChanges: nil, keySignature: .cMajor,
            pickupBeats: nil, totalBeats: 4, noteCount: synthNotes.count, description: "Test", descriptionEn: "Test",
            techniqueFocus: [], techniqueFocusEn: nil, accentColor: "#d4af5a", scoreFile: "test.json",
            popularityRank: 1, popularityScore: 1, names: nil, year: nil, eraOrStyle: nil,
            eraOrStyleEn: nil, detailedIntro: nil, detailedIntroEn: nil, practiceTips: nil, practiceTipsEn: nil
        )
        let synthSong = SongDefinition(meta: synthMeta, score: SongScore(
            notes: synthNotes, pedalEvents: [], dynamics: [], totalBeats: 4
        ))
        let synthDoc = SheetA4LayoutBuilder.build(song: synthSong, options: makeOptions(song: synthSong, badgeMode: .finger, showShiftAndCrossover: true))
        let synthSys = try XCTUnwrap(synthDoc.pages.first?.systems.first)
        let shifted = try XCTUnwrap(synthSys.chords.first { $0.startBeat == 1 && $0.badgeLines == ["1", "3", "5"] })
        XCTAssertTrue(shifted.hasShift)
        let obsBot = (shifted.hasStem && shifted.stemDir == 1) ? shifted.stemTipY : ((shifted.segments.map(\.y).max() ?? 0) + 4.5)
        let synthTopEdge = shifted.badgeAnchorY - centerOff - (6.6 + 0.575)
        XCTAssertGreaterThanOrEqual(synthTopEdge - obsBot, 5 - 0.001)

        let scale: CGFloat = 3
        let imgCG = try XCTUnwrap(SheetA4Renderer.renderPreviewImage(doc: synthDoc, pageIndex: 0, targetWidth: 794, scale: scale))
        let w = imgCG.width, h = imgCG.height
        let rgb = CGColorSpaceCreateDeviceRGB()
        let info = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let ctx = try XCTUnwrap(CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: rgb, bitmapInfo: info))
        ctx.draw(imgCG, in: CGRect(x: 0, y: 0, width: w, height: h))
        let ptr = try XCTUnwrap(ctx.data).assumingMemoryBound(to: UInt8.self)
        let cx = Int(((synthSys.pageX + shifted.x * synthSys.scale) * scale).rounded())
        let noteBotDocY = synthSys.pageY + (synthSys.topPad + (shifted.segments.map(\.y).max() ?? 0) + 4.5) * synthSys.scale
        let capTopDocY = synthSys.pageY + (synthSys.topPad + shifted.badgeAnchorY - centerOff - 6.6) * synthSys.scale
        let capBotDocY = synthSys.pageY + (synthSys.topPad + shifted.badgeAnchorY + 2 * fingerLineGap - centerOff + 6.6) * synthSys.scale
        let yStart = max(0, Int((capTopDocY * scale).rounded()) - 6)
        let yEnd = min(h - 1, Int((capBotDocY * scale).rounded()) + 6)
        let xHalf = Int((3.8 * synthSys.scale * scale).rounded())
        var inkYs: [Int] = []
        var strokeTopY = -1
        var strokeBotY = -1
        for y in yStart...yEnd {
            let i0 = (y * w + cx) * 4
            let r0 = Int(ptr[i0]), g0 = Int(ptr[i0 + 1]), b0 = Int(ptr[i0 + 2])
            if g0 - r0 > 20 && r0 < 120 {
                if strokeTopY == -1 { strokeTopY = y }
                strokeBotY = y
            }
            var hasDarkDigit = false
            for x in max(0, cx - xHalf)...min(w - 1, cx + xHalf) {
                let i = (y * w + x) * 4
                let r = Int(ptr[i]), g = Int(ptr[i + 1]), b = Int(ptr[i + 2])
                // Dark teal digit ink inside capsule (much darker than #f0fdfa fill)
                if r < 80 && g < 120 && b < 130 {
                    hasDarkDigit = true; break
                }
            }
            if hasDarkDigit { inkYs.append(y) }
        }
        XCTAssertGreaterThanOrEqual(strokeTopY, 0, "Must detect the top outline")
        XCTAssertGreaterThan(strokeBotY, strokeTopY, "Must detect the bottom outline")
        // Strip outer capsule top/bottom stroke bands (within 5px of strokeTopY/strokeBotY)
        let digitYs = inkYs.filter { $0 > strokeTopY + 5 && $0 < strokeBotY - 5 }
        let digitBandStarts = digitYs.enumerated().compactMap { index, y in
            index == 0 || y > digitYs[index - 1] + 4 ? y : nil
        }
        XCTAssertEqual(digitBandStarts.count, 3, "Must detect three separate digits, got \(digitBandStarts)")
        let minDigitY = try XCTUnwrap(digitYs.min(), "Must detect rendered 1/3/5 digits inside capsule")
        let maxDigitY = try XCTUnwrap(digitYs.max(), "Must detect rendered 1/3/5 digits inside capsule")
        let topInnerPad = CGFloat(minDigitY - strokeTopY) / (synthSys.scale * scale)
        let botInnerPad = CGFloat(strokeBotY - maxDigitY) / (synthSys.scale * scale)
        print(String(format: "[IOS_CAPSULE_METRICS] topPad=%.2f botPad=%.2f diff=%.2f noteGap=%.2f",
                     topInnerPad, botInnerPad, abs(topInnerPad - botInnerPad), (capTopDocY - noteBotDocY) / synthSys.scale))
        XCTAssertLessThanOrEqual(abs(topInnerPad - botInnerPad), 1.0,
                                 String(format: "Capsule inner padding asymmetric: top=%.2f bot=%.2f", topInnerPad, botInnerPad))
        XCTAssertGreaterThanOrEqual(capTopDocY - noteBotDocY, 4.0 * synthSys.scale - 0.5)
    }

    func testQuarterRestHasZeroSelfIntersections() {
        let pts = SheetA4Renderer.sampledQuarterRestVertices()
        XCTAssertGreaterThan(pts.count, 10)
        let n = pts.count
        for i in 0..<n {
            let a = pts[i]
            let b = pts[(i + 1) % n]
            if i + 2 >= n { continue }
            for j in (i + 2)..<n {
                if i == 0 && j == n - 1 { continue }
                let c = pts[j]
                let d = pts[(j + 1) % n]
                XCTAssertFalse(segIntersect(a, b, c, d), "Quarter rest self-intersects between \(i) and \(j)")
            }
        }
    }

    func testFurEliseFullNotationAndEngravingRegressions() async throws {
        ensureOfflineAudio()
        let song = try await loadFurElise()

        // Meta line includes explicit beat units for 3/8 meter
        let metaLine = A4ExportMetaBuilder.metaLine(for: song, language: .simplifiedChinese)
        XCTAssertTrue(metaLine.contains("♩ = 60"), metaLine)
        XCTAssertTrue(metaLine.contains("♪ = 120"), metaLine)

        // Balanced pages across compact / standard / large
        for density in A4SheetDensity.allCases {
            let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song, density: density))
            XCTAssertEqual(doc.pageWidth, 794)
            XCTAssertEqual(doc.pageHeight, 1123)
            XCTAssertEqual(doc.totalMeasures, 105)
            XCTAssertEqual(doc.pages.flatMap(\.systems).flatMap(\.measures).count, 106)
            if doc.totalPages >= 2 {
                XCTAssertGreaterThanOrEqual(doc.pages.last!.systems.count, 2, "[\(density.rawValue)] final page orphan")
            }
            for page in doc.pages {
                for (i, sys) in page.systems.enumerated() {
                    XCTAssertLessThanOrEqual(sys.pageX + sys.pageWidth, doc.pageWidth - doc.marginX + 1.5)
                    XCTAssertLessThanOrEqual(sys.pageY + sys.pageHeight, page.footer.y - 10)
                    if i > 0 {
                        let prev = page.systems[i - 1]
                        XCTAssertGreaterThanOrEqual(sys.pageY, prev.pageY + prev.pageHeight + 10)
                    }
                }
            }
        }

        // Default mode: 0 fingering badges, editorial measure numbers ON for systems >= 1
        let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song))
        XCTAssertEqual(doc.totalPages, 5)
        XCTAssertGreaterThanOrEqual(doc.pages[0].systems.count, 4)
        let allSystems = doc.pages.flatMap(\.systems)
        XCTAssertEqual(allSystems.flatMap(\.chords).filter { !$0.badgeLines.isEmpty }.count, 0)
        XCTAssertEqual(allSystems[0].measures.filter(\.showMeasureNumber).count, 0)
        for si in 1..<allSystems.count {
            let shown = allSystems[si].measures.filter(\.showMeasureNumber)
            XCTAssertEqual(shown.count, 1, "System \(si) must display 1 start measure number")
            XCTAssertEqual(shown[0].measureIndex, allSystems[si].measures[0].measureIndex)
            XCTAssertTrue((-24 ... -8).contains(allSystems[si].measureNumberY), "System \(si) measureNumberY drifted: \(allSystems[si].measureNumberY)")
        }

        // Explicit hide option hides all measure numbers
        let hiddenDoc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song, showMeasureNumbers: false))
        XCTAssertEqual(hiddenDoc.pages.flatMap(\.systems).flatMap(\.measures).filter(\.showMeasureNumber).count, 0)

        // (1) Zero barline hits across all 106 bars + dynamics spacing
        var measureLookup: [Int: (A4SystemLayout, A4SystemMeasureLayout)] = [:]
        for sys in allSystems {
            for m in sys.measures { measureLookup[m.measureNumber] = (sys, m) }
            for c in sys.chords {
                let m = try XCTUnwrap(sys.measures.first { $0.measureIndex == c.measureIndex })
                for seg in c.segments {
                    let nx = c.x + seg.headOffsetX
                    XCTAssertGreaterThan(nx - 5.6, m.startX + 1, "Bar \(m.measureNumber) notehead crosses start barline")
                    XCTAssertLessThan(nx + 5.6, m.endX - 1, "Bar \(m.measureNumber) notehead crosses end barline")
                    if seg.accidentalSymbol != nil {
                        XCTAssertGreaterThan(nx + seg.accidentalOffsetX - 4.2, m.startX + 0.5, "Bar \(m.measureNumber) accidental crosses barline")
                    }
                }
                if c.hasStem {
                    XCTAssertGreaterThan(c.stemX, m.startX + 1, "Bar \(m.measureNumber) stem crosses barline")
                }
            }
            for b in sys.beams {
                let minX = min(b.primary.x1, b.primary.x2)
                let maxX = max(b.primary.x1, b.primary.x2)
                if let owner = sys.measures.first(where: { minX >= $0.startX - 5 && minX <= $0.endX + 5 }) {
                    XCTAssertGreaterThan(minX, owner.startX + 1)
                    XCTAssertLessThan(maxX, owner.endX - 1)
                }
            }
            for (di, dyn) in sys.dynamics.enumerated() {
                if let owner = sys.measures.first(where: { dyn.x >= $0.startX && dyn.x <= $0.endX }) {
                    XCTAssertGreaterThanOrEqual(dyn.x, owner.startX + 11.5)
                }
                if di > 0 {
                    XCTAssertGreaterThanOrEqual(dyn.x - sys.dynamics[di - 1].x, 17.5)
                }
            }
        }

        // (2) Bars 25, 26, 31 beat 3 dotted 16ths + trailing 32nd
        for barNo in [25, 26, 31] {
            let (sys, m) = try XCTUnwrap(measureLookup[barNo])
            let rh = sys.chords.filter { $0.measureIndex == m.measureIndex && $0.hand == .right }
            let beat3 = rh.first { abs(($0.startBeat - m.startBeat) - 1.0) < 0.02 }
            let trail = rh.first { abs(($0.startBeat - m.startBeat) - 1.375) < 0.02 }
            XCTAssertTrue(beat3?.hasDot == true && beat3?.flags == 2, "Bar \(barNo) beat 3 must be dotted 16th")
            XCTAssertEqual(trail?.flags, 3, "Bar \(barNo) trailing note must be 32nd")
        }

        // (3) Bars 79-83: 45 triplet notes, 15 tuplet '3' beams, 0 tertiary beams, 0 beam-ledger hits
        let triplets = allSystems.flatMap(\.chords).filter { $0.tuplet == 3 }
        XCTAssertEqual(triplets.count, 45)
        XCTAssertTrue(triplets.allSatisfy { $0.flags == 2 && !$0.hasDot })
        XCTAssertEqual(allSystems.flatMap(\.beams).filter { $0.tupletLabel?.text == "3" }.count, 15)
        for sys in allSystems {
            for barNo in 79...83 {
                if let m = sys.measures.first(where: { $0.measureNumber == barNo }) {
                    let barBeams = sys.beams.filter { $0.hand == .right && $0.primary.x1 >= m.startX && $0.primary.x2 <= m.endX }
                    XCTAssertEqual(barBeams.reduce(0) { $0 + $1.tertiary.count }, 0, "Bar \(barNo) must have no 32nd beams")
                }
            }
            for b in sys.beams {
                let segs: [(A4BeamSegment, CGFloat)] = [(b.primary, PianoBeam.primary / 2)]
                    + b.secondary.map { ($0, PianoBeam.secondary / 2) }
                    + b.tertiary.map { ($0, PianoBeam.tertiary / 2) }
                for c in sys.chords where c.hand == b.hand {
                    for led in c.mergedLedgers {
                        for (bs, hw) in segs {
                            let bx1 = min(bs.x1, bs.x2), bx2 = max(bs.x1, bs.x2)
                            if led.x2 < bx1 || led.x1 > bx2 { continue }
                            let ox1 = max(led.x1, bx1), ox2 = min(led.x2, bx2)
                            for x in [ox1, (ox1 + ox2) * 0.5, ox2] {
                                let t = bs.x1 == bs.x2 ? 0 : max(0, min(1, (x - bs.x1) / (bs.x2 - bs.x1)))
                                let by = bs.y1 + t * (bs.y2 - bs.y1)
                                XCTAssertGreaterThan(abs(by - led.y), hw + 0.55, "Beam \(b.key) hits ledger at y=\(led.y)")
                            }
                        }
                    }
                }
            }
        }

        // (4) Bars 32-36 genuine 32nds keep 1 primary beam + 4+4+4 sub-beam breaks
        for barNo in 32...36 {
            let (sys, m) = try XCTUnwrap(measureLookup[barNo])
            let barBeams = sys.beams.filter { $0.hand == .right && $0.primary.x1 >= m.startX && $0.primary.x2 <= m.endX }
            XCTAssertEqual(barBeams.count, 1)
            XCTAssertEqual(barBeams[0].secondary.count, 9)
            XCTAssertEqual(barBeams[0].tertiary.count, 9)
        }

        // (5) Zero line-sitting dots, (6) zero ellipse+stroke overlap, (7) unique merged ledgers
        for sys in allSystems {
            for c in sys.chords {
                let staffTop = c.hand == .right ? sys.trebleTopY : sys.bassTopY
                for dot in c.dots {
                    let mod = (dot.y - staffTop).truncatingRemainder(dividingBy: 10)
                    let normMod = mod < 0 ? mod + 10 : mod
                    XCTAssertLessThan(abs(normMod - 5), 0.25, "Dot sits on staff line in \(c.key)")
                }
                let uniqueLedgers = Set(c.mergedLedgers.map { Int(($0.y * 100).rounded()) })
                XCTAssertEqual(uniqueLedgers.count, c.mergedLedgers.count)
                for i in 0..<c.segments.count {
                    for j in (i + 1)..<c.segments.count {
                        let ax = c.x + c.segments[i].headOffsetX, ay = c.segments[i].y
                        let bx = c.x + c.segments[j].headOffsetX, by = c.segments[j].y
                        var overlap = false
                        var sx = min(ax, bx) - 6
                        while sx <= max(ax, bx) + 6 && !overlap {
                            var sy = min(ay, by) - 5
                            while sy <= max(ay, by) + 5 {
                                if inRotatedEllipse(px: sx, py: sy, cx: ax, cy: ay, rx: 6.05, ry: 4.45) &&
                                    inRotatedEllipse(px: sx, py: sy, cx: bx, cy: by, rx: 6.05, ry: 4.45) {
                                    overlap = true; break
                                }
                                sy += 0.4
                            }
                            sx += 0.4
                        }
                        XCTAssertFalse(overlap, "Notehead overlap in chord \(c.key)")
                    }
                }
            }
        }

        // Bars 62 & 70 four-note chords emit 4 distinct dots right of displaced notehead
        for barNo in [62, 70] {
            let (sys, m) = try XCTUnwrap(measureLookup[barNo])
            let chord = try XCTUnwrap(sys.chords.first { $0.measureIndex == m.measureIndex && $0.hand == .right && $0.segments.count == 4 })
            XCTAssertEqual(chord.dots.count, 4)
            XCTAssertEqual(Set(chord.dots.map { Int(($0.y * 10).rounded()) }).count, 4)
            let maxRight = chord.segments.map { chord.x + $0.headOffsetX + 6.05 }.max() ?? chord.x
            XCTAssertGreaterThan(chord.dots[0].x, maxRight + 1.5)
        }

        // Down-stem 2nd intervals in Bars 24, 27, 32, 34 LH place lower note left
        for barNo in [24, 27, 32, 34] {
            let (sys, m) = try XCTUnwrap(measureLookup[barNo])
            let seconds = sys.chords.filter { c in
                c.measureIndex == m.measureIndex && c.hand == .left && c.stemDir == 1 &&
                c.segments.indices.contains { i in i > 0 && abs(c.segments[i].diatonicStep - c.segments[i - 1].diatonicStep) == 1 }
            }
            XCTAssertFalse(seconds.isEmpty)
            for c in seconds {
                for i in 0..<(c.segments.count - 1) where abs(c.segments[i + 1].diatonicStep - c.segments[i].diatonicStep) == 1 && c.segments[i + 1].headOffsetX == 0 {
                    XCTAssertLessThan(c.segments[i].headOffsetX, 0)
                }
            }
        }

        // Wide-span LH beams in Bars 13, 51, 95 <= 79
        for barNo in [13, 51, 95] {
            let (sys, m) = try XCTUnwrap(measureLookup[barNo])
            let maxLen = sys.chords.filter { $0.measureIndex == m.measureIndex && $0.hand == .left && $0.isBeamed }
                .map { abs($0.stemTipY - $0.stemBaseY) }.max() ?? 0
            XCTAssertGreaterThan(maxLen, 0)
            XCTAssertLessThanOrEqual(maxLen, 79, "Bar \(barNo) LH stem too long: \(maxLen)")
        }

        // Pedals: zero horizontal overlap & Bar 28 beat-1 aligned to downbeat
        for sys in allSystems {
        if sys.pedals.count > 1 {
            for i in 1..<sys.pedals.count {
                XCTAssertLessThanOrEqual(sys.pedals[i - 1].x2, sys.pedals[i].x1 - 2.0)
            }
        }
        }
        let (b28Sys, b28) = try XCTUnwrap(measureLookup[28])
        let b28Chord = try XCTUnwrap(b28Sys.chords.first { $0.measureIndex == b28.measureIndex })
        let b28Ped = try XCTUnwrap(b28Sys.pedals.first { $0.x1 >= b28.startX && $0.x1 <= b28.endX })
        XCTAssertTrue(b28Ped.showLabel)
        XCTAssertLessThan(abs(b28Ped.x1 - b28Chord.x), 1.5)
    }

    func testVectorPdfOutputAndSwiftUILightDarkPreviews() async throws {
        ensureOfflineAudio()
        let song = try await loadFurElise()
        let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song))

        // Verify filename sanitization
        XCTAssertEqual(SheetA4Renderer.buildSafeExportFilename(title: "致爱丽丝", suffix: "A4琴谱"), "致爱丽丝-A4琴谱.pdf")
        XCTAssertEqual(SheetA4Renderer.buildSafeExportFilename(title: "Sonata: No. 14 / \"Moonlight\"", suffix: "A4-Sheet"), "Sonata No. 14 Moonlight-A4-Sheet.pdf")

        // Generate native vector PDF
        let pdfData = SheetA4Renderer.renderPDFData(doc: doc)
        XCTAssertTrue(String(decoding: pdfData.prefix(5), as: UTF8.self) == "%PDF-")
        let pdfDoc = try XCTUnwrap(PDFDocument(data: pdfData))
        XCTAssertEqual(pdfDoc.pageCount, 5)

        let shouldDump = ProcessInfo.processInfo.environment["PIANOVIS_DUMP_A4_AUDIT"] == "1"
        let dumpDir = URL(fileURLWithPath: "/tmp/pianovis_ios_a4_audit")
        if shouldDump {
            try? FileManager.default.removeItem(at: dumpDir)
            try FileManager.default.createDirectory(at: dumpDir, withIntermediateDirectories: true)
            try pdfData.write(to: dumpDir.appendingPathComponent("fur-elise-ios-a4.pdf"))
        }

        for idx in 0..<pdfDoc.pageCount {
            let page = try XCTUnwrap(pdfDoc.page(at: idx))
            let bounds = page.bounds(for: .mediaBox)
            XCTAssertEqual(bounds.width, 595.28, accuracy: 0.5)
            XCTAssertEqual(bounds.height, 841.89, accuracy: 0.5)
            let w = 1200
            let h = Int((CGFloat(w) * bounds.height / bounds.width).rounded())
            let rgb = CGColorSpaceCreateDeviceRGB()
            let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
            let cgCtx = try XCTUnwrap(CGContext(
                data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                space: rgb, bitmapInfo: bitmapInfo
            ))
            cgCtx.setFillColor(UIColor.white.cgColor)
            cgCtx.fill(CGRect(x: 0, y: 0, width: w, height: h))
            cgCtx.scaleBy(x: CGFloat(w) / bounds.width, y: CGFloat(h) / bounds.height)
            page.draw(with: .mediaBox, to: cgCtx)

            let cgImg = try XCTUnwrap(cgCtx.makeImage())
            let stats = try paperAndInkStats(cgImg)
            XCTAssertGreaterThan(stats.paperLuminance, 0.90, "PDF page \(idx + 1) must stay crisp white")
            XCTAssertGreaterThan(stats.inkRatio, 0.015, "PDF page \(idx + 1) must render visible notation")

            if shouldDump, let png = UIImage(cgImage: cgImg).pngData() {
                try png.write(to: dumpDir.appendingPathComponent("ios_a4_fur_elise_p\(idx + 1).png"))
            }
        }

        // Verify responsive split-layout breakpoint across key form factors
        XCTAssertFalse(SheetExportSheet.usesSplitLayout(for: CGSize(width: 393, height: 852)))
        XCTAssertFalse(SheetExportSheet.usesSplitLayout(for: CGSize(width: 466, height: 678)))
        XCTAssertFalse(SheetExportSheet.usesSplitLayout(for: CGSize(width: 669, height: 951)))
        XCTAssertTrue(SheetExportSheet.usesSplitLayout(for: CGSize(width: 951, height: 669)))
        XCTAssertTrue(SheetExportSheet.usesSplitLayout(for: CGSize(width: 852, height: 393)))
        XCTAssertTrue(SheetExportSheet.usesSplitLayout(for: CGSize(width: 1194, height: 834)))
        XCTAssertTrue(SheetExportSheet.usesSplitLayout(for: CGSize(width: 834, height: 1194)))

        // Verify SwiftUI SheetExportSheet + SongInfoSheet across Dark/Light/Duo/Landscape
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let vmDefaults = UserDefaults(suiteName: "pianovis.a4.export.test")!
        vmDefaults.removePersistentDomain(forName: "pianovis.a4.export.test")
        defer { vmDefaults.removePersistentDomain(forName: "pianovis.a4.export.test") }
        let vm = AppViewModel(defaults: vmDefaults)
        vm.language = .simplifiedChinese
        struct SheetCase {
            let name: String
            let size: CGSize
            let isDark: Bool
            let xRange: ClosedRange<Double>?
            let maxTopRatio: Double?
            let minBottomRatio: Double?
            let minSpanRatio: Double?
            let view: AnyView
        }
        let cases: [SheetCase] = [
            SheetCase(
                name: "ios_a4_info_entry.png",
                size: CGSize(width: 393, height: 852),
                isDark: true,
                xRange: nil, maxTopRatio: nil, minBottomRatio: nil, minSpanRatio: nil,
                view: AnyView(SongInfoSheet(song: song, language: .simplifiedChinese, appVM: vm).environment(\.pianoTheme, .dark))
            ),
            SheetCase(
                name: "ios_a4_sheet_ui_dark.png",
                size: CGSize(width: 393, height: 852),
                isDark: true,
                xRange: 0.25...0.75, maxTopRatio: 0.23, minBottomRatio: 0.94, minSpanRatio: 0.74,
                view: AnyView(NavigationStack { SheetExportSheet(song: song, initialSettings: VisualizerSettings(), language: .simplifiedChinese) }.environment(\.pianoTheme, .dark))
            ),
            SheetCase(
                name: "ios_a4_sheet_ui_light.png",
                size: CGSize(width: 393, height: 852),
                isDark: false,
                xRange: 0.25...0.75, maxTopRatio: 0.23, minBottomRatio: 0.94, minSpanRatio: 0.74,
                view: AnyView(NavigationStack { SheetExportSheet(song: song, initialSettings: VisualizerSettings(), language: .simplifiedChinese) }.environment(\.pianoTheme, .light))
            ),
            SheetCase(
                name: "ios_a4_sheet_ui_duo.png",
                size: CGSize(width: 951, height: 669),
                isDark: true,
                xRange: 0.44...0.82, maxTopRatio: 0.22, minBottomRatio: 0.94, minSpanRatio: 0.76,
                view: AnyView(NavigationStack { SheetExportSheet(song: song, initialSettings: VisualizerSettings(), language: .simplifiedChinese) }.environment(\.pianoTheme, .dark))
            ),
            SheetCase(
                name: "ios_a4_sheet_ui_duo_outer.png",
                size: CGSize(width: 466, height: 678),
                isDark: true,
                xRange: 0.25...0.75, maxTopRatio: 0.28, minBottomRatio: 0.94, minSpanRatio: 0.68,
                view: AnyView(NavigationStack { SheetExportSheet(song: song, initialSettings: VisualizerSettings(), language: .simplifiedChinese) }.environment(\.pianoTheme, .dark))
            ),
            SheetCase(
                name: "ios_a4_sheet_ui_landscape.png",
                size: CGSize(width: 852, height: 393),
                isDark: true,
                xRange: 0.44...0.82, maxTopRatio: nil, minBottomRatio: 0.92, minSpanRatio: nil,
                view: AnyView(NavigationStack { SheetExportSheet(song: song, initialSettings: VisualizerSettings(), language: .simplifiedChinese) }.environment(\.pianoTheme, .dark))
            ),
        ]
        for item in cases {
            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(origin: .zero, size: item.size)
            window.overrideUserInterfaceStyle = item.isDark ? .dark : .light
            let host = UIHostingController(rootView: item.view)
            host.overrideUserInterfaceStyle = item.isDark ? .dark : .light
            window.rootViewController = host
            window.isHidden = false
            host.view.frame = CGRect(origin: .zero, size: item.size)
            host.view.setNeedsLayout()
            host.view.layoutIfNeeded()
            try await Task.sleep(nanoseconds: 850_000_000)
            host.view.layoutIfNeeded()
            let fmt = UIGraphicsImageRendererFormat()
            fmt.scale = 2
            let img = UIGraphicsImageRenderer(size: item.size, format: fmt).image { _ in
                host.view.drawHierarchy(in: CGRect(origin: .zero, size: item.size), afterScreenUpdates: true)
            }
            window.isHidden = true
            window.rootViewController = nil
            if let xRange = item.xRange, let cg = img.cgImage {
                let sampleRegion = CGRect(
                    x: xRange.lowerBound,
                    y: 0.35,
                    width: xRange.upperBound - xRange.lowerBound,
                    height: 0.4
                )
                let stats = try paperAndInkStats(cg, region: sampleRegion)
                XCTAssertGreaterThan(stats.paperLuminance, 0.85, "\(item.name) A4 paper card must remain bright white even in Dark mode")
                XCTAssertGreaterThan(stats.inkRatio, 0.005, "\(item.name) A4 paper card must contain rendered music ink")

                let bounds = try measurePaperVerticalBounds(cg, xRange: xRange)
                print(String(format: "[A4_LAYOUT_METRICS] %@ top=%.3f bottom=%.3f span=%.3f", item.name, bounds.topRatio, bounds.bottomRatio, bounds.visibleSpanRatio))
                if let maxTop = item.maxTopRatio {
                    XCTAssertLessThanOrEqual(bounds.topRatio, maxTop, "\(item.name) top chrome too tall: \(bounds.topRatio)")
                }
                if let minBottom = item.minBottomRatio {
                    XCTAssertGreaterThanOrEqual(bounds.bottomRatio, minBottom, "\(item.name) bottom chrome encroaches: \(bounds.bottomRatio)")
                }
                if let minSpan = item.minSpanRatio {
                    XCTAssertGreaterThanOrEqual(bounds.visibleSpanRatio, minSpan, "\(item.name) paper visible height too small: \(bounds.visibleSpanRatio)")
                }
            }
            if shouldDump, let data = img.pngData() {
                try data.write(to: dumpDir.appendingPathComponent(item.name))
            }
        }
    }

    private func measurePaperVerticalBounds(_ image: CGImage, xRange: ClosedRange<Double>) throws -> (topRatio: Double, bottomRatio: Double, visibleSpanRatio: Double) {
        let w = image.width, h = image.height
        let rgb = CGColorSpaceCreateDeviceRGB()
        let info = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let ctx = try XCTUnwrap(CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: rgb, bitmapInfo: info))
        ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        let ptr = try XCTUnwrap(ctx.data).assumingMemoryBound(to: UInt8.self)
        let x0 = Int(xRange.lowerBound * CGFloat(w))
        let x1 = Int(xRange.upperBound * CGFloat(w))
        let step = 4
        let sampleCount = max(1, (x1 - x0 + step - 1) / step)
        var firstY = -1
        var lastY = -1
        for y in 0..<h {
            var whiteCount = 0
            var x = x0
            while x < x1 {
                let i = (y * w + x) * 4
                if ptr[i] >= 253 && ptr[i + 1] >= 253 && ptr[i + 2] >= 253 { whiteCount += 1 }
                x += step
            }
            if Double(whiteCount) / Double(sampleCount) >= 0.55 {
                if firstY == -1 { firstY = y }
                lastY = y
            }
        }
        guard firstY >= 0, lastY >= firstY else {
            return (1.0, 0.0, 0.0)
        }
        let top = Double(firstY) / Double(h)
        let bottom = Double(lastY + 1) / Double(h)
        return (top, bottom, bottom - top)
    }

    private func paperAndInkStats(_ image: CGImage, region: CGRect = CGRect(x: 0, y: 0, width: 1, height: 1)) throws -> (paperLuminance: Double, inkRatio: Double) {
        let w = image.width, h = image.height
        let rgb = CGColorSpaceCreateDeviceRGB()
        let info = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let ctx = try XCTUnwrap(CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: rgb, bitmapInfo: info))
        ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        let ptr = try XCTUnwrap(ctx.data).assumingMemoryBound(to: UInt8.self)
        let x0 = Int(region.minX * CGFloat(w)), x1 = Int(region.maxX * CGFloat(w))
        let y0 = Int(region.minY * CGFloat(h)), y1 = Int(region.maxY * CGFloat(h))
        var hist = [Int](repeating: 0, count: 1001)
        var ink = 0, total = 0
        for y in y0..<y1 {
            for x in x0..<x1 {
                let i = (y * w + x) * 4
                let lum = 0.2126 * Double(ptr[i]) / 255 + 0.7152 * Double(ptr[i + 1]) / 255 + 0.0722 * Double(ptr[i + 2]) / 255
                hist[Int((lum * 1000).rounded())] += 1
                if lum < 0.2 { ink += 1 }
                total += 1
            }
        }
        var acc = 0, paper = 1.0
        for (i, c) in hist.enumerated() {
            acc += c
            if acc > total / 2 { paper = Double(i) / 1000; break }
        }
        return (paper, Double(ink) / Double(max(1, total)))
    }

    func testEngravingPolishRegressions() async throws {
        ensureOfflineAudio()
        let song = try await loadFurElise()
        let simplified = A4EngravingHelpers.simplifyDisplayDynamics(song.dynamics, beatsPerMeasure: 1.5)
        XCTAssertLessThanOrEqual(simplified.count, 22, "Simplified Für Elise dynamics should be <= 22")
        XCTAssertEqual(simplified.first?.marking, .pp)
        XCTAssertEqual(simplified.map(\.beat),
                       [0, 14, 18.5, 24.5, 34.5, 41.5, 47, 50, 71, 75.5, 81.5, 95, 98, 108.5, 114, 137, 141.5, 147.5])

        let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song, badgeMode: .none, showShiftAndCrossover: false))
        let p1Dynamics = doc.pages[0].systems.flatMap(\.dynamics)
        XCTAssertEqual(doc.pages.flatMap(\.systems).flatMap(\.dynamics).map(\.marking), simplified.map(\.marking))
        XCTAssertLessThanOrEqual(p1Dynamics.count, 5, "Page 1 dynamics should be <= 5, got \(p1Dynamics.count)")

        let allRests = doc.pages.flatMap(\.systems).flatMap(\.rests)
        let bar2Lh = allRests.filter { $0.measureIndex == 2 && $0.hand == .left }.sorted { $0.x < $1.x }
        XCTAssertEqual(bar2Lh.map(\.kind), [.sixteenth, .eighth], "3/8 bar 2 LH should split into sixteenth + eighth rest")
        XCTAssertTrue(bar2Lh.allSatisfy { !$0.hasDot })
        if bar2Lh.count == 2 {
            XCTAssertGreaterThanOrEqual(bar2Lh[1].x - bar2Lh[0].x, 10.0)
        }

        // Verify wider secondary beam gap (>= 6.0)
        if let secBeam = doc.pages[0].systems.flatMap(\.beams).first(where: { !$0.secondary.isEmpty }) {
            XCTAssertGreaterThanOrEqual(abs(secBeam.secondary[0].y1 - secBeam.primary.y1), 6.0)
        } else {
            XCTFail("Expected secondary beam on Für Elise page 1")
        }
    }

    func testDisplayDynamicsPreserveContrastsAndOriginalText() throws {
        let data = Data(#"""
        [{"beat":0,"marking":"pp"},{"beat":0,"marking":"p"},{"beat":0.1,"marking":"ff"},
         {"beat":0.2,"marking":"pp"},{"beat":0.3,"marking":"sfz"},{"beat":0.3,"marking":"constructor"},
         {"beat":0.4,"marking":"sfz"},{"beat":10,"marking":"p"},{"beat":48,"marking":"p"}]
        """#.utf8)
        let events = try JSONDecoder().decode([DynamicEvent].self, from: data)
        XCTAssertEqual(events[4].marking, .f)
        XCTAssertEqual(events[5].marking, .mf)
        XCTAssertEqual(events.compactMap(\.displayText), ["sfz", "constructor", "sfz"])
        let sparse = [DynamicEvent(beat: 0, marking: .p), DynamicEvent(beat: 4, marking: .mp),
                      DynamicEvent(beat: 8, marking: .mp)]
        XCTAssertEqual(A4EngravingHelpers.simplifyDisplayDynamics(sparse), sparse)
        for bar in [1e-9, 1.5, 4, 1e9, Double.nan, Double.infinity] {
            func simplify(_ input: [DynamicEvent]) -> [DynamicEvent] {
                A4EngravingHelpers.simplifyDisplayDynamics(input, beatsPerMeasure: bar)
            }
            XCTAssertEqual(simplify([]), [])
            XCTAssertEqual(simplify([events[0]]), [events[0]])
            XCTAssertEqual(simplify([events[8]] + events.dropLast()), [events[0]] + events.dropFirst(2))
            XCTAssertEqual(simplify([events[0], events[0], events[2]]), [events[0], events[2]])
        }
    }

    func testRestBoundariesAndBeamSpacing() throws {
        // Verify 4/4 beats 2-3 midpoint split emits two quarter rests instead of one half rest
        let synthNotes: [NoteEvent] = [
            NoteEvent(id: "l1", midi: 60, startBeat: 0.0, durationBeats: 1.0, velocity: 0.7, hand: .left, finger: 5),
            NoteEvent(id: "l2", midi: 60, startBeat: 3.0, durationBeats: 1.0, velocity: 0.7, hand: .left, finger: 5),
            NoteEvent(id: "r1", midi: 72, startBeat: 0.0, durationBeats: 4.0, velocity: 0.7, hand: .right, finger: 1),
        ]
        let synthMeta = SongCatalogEntry(
            id: "rest-4-4-synth", slug: "rest-4-4-synth", titleZh: "T", titleEn: "T",
            composer: "T", composerEn: "T", artistZh: nil, category: .classical,
            difficulty: 1, difficultyLabel: "1", bpm: 90, tempoMarking: "Moderato",
            timeSignature: .commonTime, timeSignatureChanges: nil, keySignature: .cMajor,
            pickupBeats: nil, totalBeats: 4, noteCount: synthNotes.count, description: "T", descriptionEn: "T",
            techniqueFocus: [], techniqueFocusEn: nil, accentColor: "#d4af5a", scoreFile: "test.json",
            popularityRank: 1, popularityScore: 1, names: nil, year: nil, eraOrStyle: nil,
            eraOrStyleEn: nil, detailedIntro: nil, detailedIntroEn: nil, practiceTips: nil, practiceTipsEn: nil
        )
        let synthSong = SongDefinition(meta: synthMeta, score: SongScore(
            notes: synthNotes, pedalEvents: [], dynamics: [], totalBeats: 4
        ))
        let synthDoc = SheetA4LayoutBuilder.build(song: synthSong, options: makeOptions(song: synthSong, badgeMode: .none, showShiftAndCrossover: false))
        let synthLhRests = synthDoc.pages.flatMap(\.systems).flatMap(\.rests).filter { $0.hand == .left }.sorted { $0.x < $1.x }
        XCTAssertEqual(synthLhRests.map(\.kind), [.quarter, .quarter], "4/4 beats 2-3 rest must split into two quarters")

        let cases: [(Int, Int, Double, Double, Double, [Double])] = [
            (3, 8, 0.75, 1.5, 0, [0.25, 0.5]), (3, 8, 0, 0.75, 0.75, [0.25, 0.5]),
            (6, 8, 0.25, 3, 0, [0.25, 0.5, 0.5, 1.5]), (9, 8, 1.5 - 1e-6, 4.5, 0, [1.5, 1.5]),
            (12, 8, 1.5, 6, 0, [1.5, 1.5, 1.5]), (2, 4, 0.875, 2, 0, [1]),
            (3, 4, 0.5, 3, 0, [0.5, 1, 1]), (4, 4, 1 + 1e-6, 3, 0, [1, 1]),
            (4, 4, 2, 4, 0, [2]), (4, 4, 1.77, 2, 0, []), (4, 4, 0, 1.5, 1.5, [0.5, 1])
        ]
        func note(_ hand: Hand, _ beat: Double, _ duration: Double) -> NoteEvent {
            NoteEvent(id: "\(hand)-\(beat)", midi: hand == .right ? 71 : 48, startBeat: beat,
                      durationBeats: duration, velocity: 0.7, hand: hand, finger: 1)
        }
        let durations: [A4RestKind: Double] = [.sixteenth: 0.25, .eighth: 0.5, .quarter: 1, .half: 2]
        for (n, d, start, end, pickup, expected) in cases {
            let total = pickup > 0 ? pickup : Double(n * 4) / Double(d)
            var notes = [note(.right, 0, total)]
            if start > 0 { notes.append(note(.left, 0, start)) }
            if end < total { notes.append(note(.left, end, total - end)) }
            let song = SongDefinition(meta: synthMeta, score: SongScore(
                notes: notes, pedalEvents: [], dynamics: [], totalBeats: total, pickupBeats: pickup,
                timeSignatureChanges: [TimeSignatureChange(beat: 0, numerator: n, denominator: d)]
            ))
            let doc = SheetA4LayoutBuilder.build(song: song, options: makeOptions(song: song))
            let rests = doc.pages[0].systems[0].rests.filter { $0.hand == .left }
            XCTAssertEqual(rests.map { (durations[$0.kind] ?? 4) * ($0.hasDot ? 1.5 : 1) }, expected, "\(n)/\(d)")
            var cursor = start
            for r in rests {
                XCTAssertGreaterThanOrEqual(r.startBeat, cursor - 1e-8)
                XCTAssertGreaterThan(r.durationBeats, 0)
                cursor = r.startBeat + r.durationBeats
                XCTAssertLessThanOrEqual(cursor, end + 1e-8)
            }
        }

        let notes = [Hand.right, .left].flatMap { [note($0, 0, 0.5), note($0, 0.5, 0.5)] }
        let beamed = SongDefinition(meta: synthMeta, score: SongScore(
            notes: notes, pedalEvents: [], dynamics: [DynamicEvent(beat: 0, marking: .mf)], totalBeats: 4
        ))
        let sys = SheetA4LayoutBuilder.build(song: beamed, options: makeOptions(song: beamed)).pages[0].systems[0]
        XCTAssertTrue(sys.chords.allSatisfy(\.isBeamed))
        XCTAssertEqual(sys.bassTopY, 88)
        XCTAssertEqual(PianoBeam.gap - (PianoBeam.primary + PianoBeam.secondary) / 2, 2.25, accuracy: 1e-6)
        XCTAssertEqual(PianoBeam.gap - (PianoBeam.secondary + PianoBeam.tertiary) / 2, 2.9, accuracy: 1e-6)
    }
}
