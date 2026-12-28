import CoreGraphics
import CoreText
import UIKit
import XCTest
@testable import PianoVis

@MainActor
final class SheetRasterizationTests: XCTestCase {
    private func makeSong() -> SongDefinition {
        let id = "sheet-rasterization-test"
        let meta = SongCatalogEntry(
            id: id, slug: id, titleZh: "绘图测试", titleEn: "Rasterization Test",
            composer: "Test", composerEn: "Test", artistZh: nil, category: .classical,
            difficulty: 1, difficultyLabel: "1", bpm: 120, tempoMarking: "Moderato",
            timeSignature: .commonTime, timeSignatureChanges: nil, keySignature: .cMajor,
            pickupBeats: nil, totalBeats: 8, noteCount: 8, description: "Test", descriptionEn: "Test",
            techniqueFocus: [], techniqueFocusEn: nil, accentColor: "#d4af5a", scoreFile: "test.json",
            popularityRank: 1, popularityScore: 1, names: nil, year: nil, eraOrStyle: nil,
            eraOrStyleEn: nil, detailedIntro: nil, detailedIntroEn: nil, practiceTips: nil, practiceTipsEn: nil
        )
        // 基础指法练习与孤立和弦覆盖移位胶囊、和弦名、升号、跨手、力度和踏板。
        let notes = [
            NoteEvent(id: "start", midi: 60, startBeat: 0.5, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 1),
            NoteEvent(id: "middle", midi: 64, startBeat: 1.5, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 3),
            NoteEvent(id: "shift", midi: 77, startBeat: 2.5, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 1),
            NoteEvent(id: "chord1", midi: 61, startBeat: 4, durationBeats: 1, velocity: 0.7, hand: .right, finger: 1, accidental: "sharp"),
            NoteEvent(id: "chord2", midi: 65, startBeat: 4, durationBeats: 1, velocity: 0.7, hand: .right, finger: 3),
            NoteEvent(id: "chord3", midi: 68, startBeat: 4, durationBeats: 1, velocity: 0.7, hand: .right, finger: 5),
            NoteEvent(id: "cross1", midi: 67, startBeat: 6, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 5, isCrossover: true),
            NoteEvent(id: "cross2", midi: 48, startBeat: 7, durationBeats: 0.5, velocity: 0.7, hand: .left, finger: 1, isCrossover: true),
        ]
        return SongDefinition(meta: meta, score: SongScore(
            notes: notes, pedalEvents: [PedalEvent(startBeat: 0.5, endBeat: 7.5)],
            dynamics: [DynamicEvent(beat: 1, marking: .mf)], totalBeats: 8
        ))
    }

    private nonisolated static func rgba(_ image: CGImage) -> [UInt8] {
        var pixels = [UInt8](repeating: 0, count: image.width * image.height * 4)
        pixels.withUnsafeMutableBytes { bytes in
            let context = CGContext(data: bytes.baseAddress, width: image.width, height: image.height,
                                    bitsPerComponent: 8, bytesPerRow: image.width * 4,
                                    space: CGColorSpaceCreateDeviceRGB(),
                                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
            context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        }
        return pixels
    }

    func testConcurrentTilesWithShiftBadgesAndChordsWhileMainThreadLaysOutText() throws {
        let song = makeSong()
        let fixtures = [NoteBadgeMode.finger, .note].map {
            SheetTileRasterizationFixture(song: song, size: CGSize(width: 800, height: 260), scale: 2, badgeMode: $0)
        }
        XCTAssertGreaterThan(fixtures[0].shiftedNoteCount, 0)
        XCTAssertEqual(ChordSymbolDetector.detectChordSymbol(midis: [61, 65, 68], keySignature: .cMajor), "C#")
        let references = try fixtures.map { Self.rgba(try XCTUnwrap($0.render())) }
        let completed = expectation(description: "Four tile workers and a stage badge worker")
        completed.expectedFulfillmentCount = 5
        // 让谱面描边与舞台角标的半透明填充、阴影同时绘制。
        DispatchQueue.global(qos: .userInitiated).async {
            for index in 0..<2048 {
                autoreleasepool {
                    let badge = StageLabelRasterizer.Badge(hand: index.isMultiple(of: 2) ? .left : .right,
                                                           text: "C#", kind: .hand)
                    _ = StageLabelRasterizer.image(size: badge.size, draw: badge.draw)
                }
            }
            completed.fulfill()
        }
        for worker in 0..<4 {
            DispatchQueue.global(qos: .userInitiated).async {
                for iteration in 0..<24 {
                    autoreleasepool {
                        let index = (iteration + worker) % fixtures.count
                        let fixture = fixtures[index]
                        guard let image = fixture.render() else { XCTFail("Missing tile"); return }
                        XCTAssertEqual(image.width, Int(fixture.size.width * 2))
                        XCTAssertEqual(image.height, 520)
                        XCTAssertEqual(image.alphaInfo, .premultipliedLast)
                        let pixels = Self.rgba(image)
                        XCTAssertTrue(pixels == references[index], "Concurrent tile must match its serial reference")
                        let alpha = stride(from: 3, to: pixels.count, by: 4).map { pixels[$0] }
                        XCTAssertTrue(alpha.contains(where: { $0 > 100 }), "Tile must contain visible ink")
                        XCTAssertTrue(alpha.contains(0), "Tile must retain transparent background")
                    }
                }
                completed.fulfill()
            }
        }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        for index in 0..<96 {
            autoreleasepool {
                let text = "F L 7 C# 移位 \(index)" as NSString
                let attributes: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 18, weight: .bold)]
                XCTAssertGreaterThan(text.size(withAttributes: attributes).width, 0)
                _ = UIGraphicsImageRenderer(size: CGSize(width: 240, height: 40), format: format).image { _ in
                    text.draw(in: CGRect(x: 0, y: 0, width: 240, height: 40), withAttributes: attributes)
                }
            }
        }
        wait(for: [completed], timeout: 45)
    }

    func testTileBitmapMatchesUIKitReferenceAtEveryDisplayScale() throws {
        let song = makeSong()
        for scale: CGFloat in [1, 2, 3] {
            for mode in [NoteBadgeMode.finger, .note] {
                let fixture = SheetTileRasterizationFixture(song: song, size: CGSize(width: 800, height: 260), scale: scale, badgeMode: mode)
                let actual = try XCTUnwrap(fixture.render())
                let format = UIGraphicsImageRendererFormat()
                format.scale = scale
                format.opaque = false
                format.preferredRange = .standard
                // 原有 UIKit 上下文提供独立坐标参考，实际绘图内容保持相同。
                let reference = UIGraphicsImageRenderer(size: fixture.size, format: format).image { fixture.draw(in: $0.cgContext) }
                let expected = try XCTUnwrap(reference.cgImage)
                XCTAssertEqual(actual.width, expected.width)
                XCTAssertEqual(actual.height, expected.height)
                let lhs = Self.rgba(actual)
                let rhs = Self.rgba(expected)
                var alphaDifference = 0
                var referenceInk = 0
                for i in stride(from: 3, to: lhs.count, by: 4) {
                    alphaDifference += abs(Int(lhs[i]) - Int(rhs[i]))
                    referenceInk += Int(rhs[i])
                }
                XCTAssertGreaterThan(referenceInk, 10_000)
                XCTAssertLessThan(Double(alphaDifference) / Double(referenceInk), 0.01,
                                  "Notes, badges, chord names and pedal must retain their original orientation and position")
                if scale == 2 {
                    let comparison = UIGraphicsImageRenderer(size: CGSize(width: fixture.size.width, height: fixture.size.height * 2 + 8), format: format).image { ctx in
                        UIColor.white.setFill()
                        ctx.fill(CGRect(x: 0, y: 0, width: fixture.size.width, height: fixture.size.height * 2 + 8))
                        reference.draw(at: .zero)
                        UIImage(cgImage: actual, scale: scale, orientation: .up).draw(at: CGPoint(x: 0, y: fixture.size.height + 8))
                        ctx.cgContext.setLineWidth(2)
                        ctx.cgContext.setStrokeColor(UIColor.red.cgColor)
                        ctx.cgContext.stroke(CGRect(origin: .zero, size: fixture.size).insetBy(dx: 1, dy: 1))
                        ctx.cgContext.setStrokeColor(UIColor.green.cgColor)
                        ctx.cgContext.stroke(CGRect(origin: CGPoint(x: 0, y: fixture.size.height + 8), size: fixture.size).insetBy(dx: 1, dy: 1))
                    }
                    let attachment = XCTAttachment(image: comparison)
                    attachment.name = "Sheet-\(mode.rawValue)-red-reference-green-CoreGraphics"
                    attachment.lifetime = .keepAlways
                    add(attachment)
                }
            }
        }
    }

    func testCoreTextGlyphIsUprightInsideTopLeftBitmapContext() throws {
        let actual = try XCTUnwrap(SheetTileRasterizationFixture.renderOrientationText())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        // UIKit 独立绘制同一字形，不复用 CoreText 的定位或翻转逻辑。
        let reference = UIGraphicsImageRenderer(size: CGSize(width: 64, height: 64), format: format).image { _ in
            ("F" as NSString).draw(at: CGPoint(x: 10, y: 10), withAttributes: [
                .font: UIFont.systemFont(ofSize: 36, weight: .bold),
                .foregroundColor: UIColor.black,
            ])
        }

        func normalizedInk(_ image: CGImage) throws -> [UInt8] {
            let pixels = Self.rgba(image)
            let ink = (0..<(image.width * image.height)).filter { pixels[$0 * 4 + 3] > 8 }
            let minX = try XCTUnwrap(ink.map { $0 % image.width }.min())
            let maxX = try XCTUnwrap(ink.map { $0 % image.width }.max())
            let minY = try XCTUnwrap(ink.map { $0 / image.width }.min())
            let maxY = try XCTUnwrap(ink.map { $0 / image.width }.max())
            // 按字形边界归一化，排除两种排版方式亚像素起点不同带来的边缘误差。
            return (0..<4096).map { index in
                let x = minX + (index % 64) * (maxX - minX + 1) / 64
                let y = minY + (index / 64) * (maxY - minY + 1) / 64
                return pixels[(y * image.width + x) * 4 + 3]
            }
        }

        let observed = try normalizedInk(actual)
        let expected = try normalizedInk(XCTUnwrap(reference.cgImage))
        var uprightError = 0
        var flippedError = 0
        for index in observed.indices {
            uprightError += abs(Int(observed[index]) - Int(expected[index]))
            let flippedIndex = (63 - index / 64) * 64 + index % 64
            flippedError += abs(Int(observed[index]) - Int(expected[flippedIndex]))
        }
        XCTAssertGreaterThan(flippedError, 0, "F must distinguish upright and inverted text")
        XCTAssertLessThan(uprightError, flippedError / 2,
                          "The production CoreGraphics bitmap must match the upright UIKit glyph, not its vertical reflection")
    }
}
