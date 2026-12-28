import CoreGraphics
import UIKit
import XCTest
@testable import PianoVis

final class StageLabelRasterizationTests: XCTestCase {
    private static func pixels(_ image: CGImage) -> [UInt8] {
        let cg = CGContext(data: nil, width: image.width, height: image.height, bitsPerComponent: 8,
                           bytesPerRow: image.width * 4, space: CGColorSpaceCreateDeviceRGB(),
                           bitmapInfo: StageLabelRasterizer.bitmapInfo)!
        cg.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        return withExtendedLifetime(cg) {
            Array(UnsafeBufferPointer(start: cg.data!.assumingMemoryBound(to: UInt8.self),
                                      count: image.width * image.height * 4))
        }
    }

    @MainActor
    func testCoreTextLabelsKeepUIKitMetricsAndUprightGlyphs() {
        for scale: CGFloat in [1, 2, 3] {
            let scaled = StageLabelRasterizer.image(size: CGSize(width: 4, height: 4), scale: scale) { cg in
                cg.setFillColor(CGColor(gray: 1, alpha: 1))
                cg.fill(CGRect(x: 0, y: 0, width: 4, height: 1))
            }
            XCTAssertEqual(scaled.width, Int(4 * scale))
            XCTAssertEqual(scaled.height, Int(4 * scale))
            let bytes = Self.pixels(scaled)
            XCTAssertEqual(bytes[3], 255)
            XCTAssertEqual(bytes[(scaled.height - 1) * scaled.width * 4 + 3], 0)
        }
        for text in ["F", "L", "7", "C#"] {
            for fontSize: CGFloat in [44, 68] {
                let size = CGSize(width: 160, height: 128)
                let label = StageLabelRasterizer.Label(text: text, fontSize: fontSize,
                                                       color: CGColor(gray: 1, alpha: 1))
                let font = UIFont.systemFont(ofSize: fontSize, weight: .heavy)
                let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.white]
                let measured = (text as NSString).size(withAttributes: attributes)
                XCTAssertEqual(label.size.width, ceil(measured.width), accuracy: 0.5)
                XCTAssertEqual(label.size.height, ceil(measured.height), accuracy: 0.5)
                let format = UIGraphicsImageRendererFormat()
                format.scale = 1
                format.preferredRange = .standard
                let reference = UIGraphicsImageRenderer(size: size, format: format).image { _ in
                    (text as NSString).draw(in: CGRect(x: (size.width - measured.width) * 0.5,
                                                       y: (size.height - measured.height) * 0.5 + 1,
                                                       width: measured.width, height: measured.height),
                                            withAttributes: attributes)
                }
                let cg = StageLabelRasterizer.context(width: 160, height: 128)!
                label.drawCentered(in: CGRect(origin: .zero, size: size), context: cg)
                let rendered = cg.makeImage()!
                let expected = Self.pixels(reference.cgImage!)
                // 生产纹理直接上传这些字节，必须与旧 CGImage 转换路径方向相同。
                let actual = withExtendedLifetime(cg) {
                    Array(UnsafeBufferPointer(start: cg.data!.assumingMemoryBound(to: UInt8.self),
                                              count: 160 * 128 * 4))
                }
                XCTAssertTrue(actual == Self.pixels(rendered), "Raw upload bytes must match the image snapshot")
                var uprightError = 0
                var flippedError = 0
                var ink = 0
                for y in 0..<128 {
                    for x in 0..<160 {
                        let offset = (y * 160 + x) * 4 + 3
                        let flipped = ((127 - y) * 160 + x) * 4 + 3
                        uprightError += abs(Int(actual[offset]) - Int(expected[offset]))
                        flippedError += abs(Int(actual[flipped]) - Int(expected[offset]))
                        ink += Int(expected[offset])
                    }
                }
                XCTAssertGreaterThan(ink, 10_000)
                XCTAssertLessThan(Double(uprightError) / Double(ink), 0.20, "\(text), \(fontSize)")
                XCTAssertLessThan(uprightError * 2, flippedError, "Glyph must face upward: \(text)")
                if text == "F" && fontSize == 44 {
                    for (name, image) in [("Before – UIKit F", reference), ("After – CoreText F", UIImage(cgImage: rendered))] {
                        let attachment = XCTAttachment(image: image)
                        attachment.name = name
                        attachment.lifetime = .keepAlways
                        add(attachment)
                    }
                }
            }
        }
    }

    @MainActor
    func testBackgroundBadgesRemainStableDuringMainThreadTextLayout() async {
        let kinds: [StageLabelRasterizer.Badge.Kind] = [.waterfall, .hand]
        let labels = ["F", "L", "7", "C#"]
        let completed = expectation(description: "Concurrent badge rasterization")
        DispatchQueue.global(qos: .userInitiated).async {
            DispatchQueue.concurrentPerform(iterations: 128) { index in
                autoreleasepool {
                    let badge = StageLabelRasterizer.Badge(hand: index % 2 == 0 ? .left : .right,
                                                           text: labels[index % labels.count],
                                                           kind: kinds[(index / 2) % kinds.count])
                    let first = StageLabelRasterizer.image(size: badge.size, draw: badge.draw)
                    let second = StageLabelRasterizer.image(size: badge.size, draw: badge.draw)
                    let bytes = Self.pixels(first)
                    XCTAssertEqual(first.width, Int(badge.size.width))
                    XCTAssertEqual(first.height, badge.kind == .waterfall ? 80 : 128)
                    let repeatedBytes = Self.pixels(second)
                    XCTAssertTrue(bytes == repeatedBytes,
                                  Self.describeMismatch(bytes, repeatedBytes, width: first.width,
                                                        name: "\(badge.kind) \(labels[index % labels.count])"))
                    XCTAssertGreaterThan(bytes[(first.height / 2 * first.width + first.width / 2) * 4 + 3], 200)
                    XCTAssertLessThan(bytes[3], 30)
                    let invalidPixels = stride(from: 0, to: bytes.count, by: 4).filter { offset in
                        max(bytes[offset], bytes[offset + 1], bytes[offset + 2]) > bytes[offset + 3]
                    }
                    XCTAssertTrue(invalidPixels.isEmpty, "RGBA bytes must remain premultiplied")
                }
            }
            completed.fulfill()
        }
        for index in 0..<128 {
            _ = (labels[index % labels.count] as NSString).size(withAttributes: [
                .font: UIFont.systemFont(ofSize: CGFloat(20 + index % 30), weight: .heavy),
            ])
            await Task.yield()
        }
        await fulfillment(of: [completed], timeout: 30)
    }

    private static func describeMismatch(_ expected: [UInt8], _ actual: [UInt8], width: Int, name: String) -> String {
        guard expected.count == actual.count else { return "\(name): byte counts \(expected.count) vs \(actual.count)" }
        let changed = expected.indices.filter { expected[$0] != actual[$0] }
        guard let first = changed.first else { return name }
        let peak = changed.map { abs(Int(expected[$0]) - Int(actual[$0])) }.max()!
        let offset = first / 4 * 4
        let pixel = offset..<(offset + 4)
        return "\(name): \(changed.count) changed bytes; max delta \(peak); " +
            "first at (\(first / 4 % width), \(first / 4 / width)) RGBA \(expected[pixel]) -> \(actual[pixel])"
    }

    func testConcurrentBadgeUploadBytesMatchSerialReference() {
        // 每次用独立缓冲区，混合两种角标的左右手配色，直接比较上传前的全部字节。
        let labels = ["F", "L", "7", "C#"]
        func badge(_ i: Int) -> StageLabelRasterizer.Badge {
            StageLabelRasterizer.Badge(hand: i.isMultiple(of: 2) ? .left : .right, text: labels[i],
                                       kind: i < 2 ? .waterfall : .hand)
        }
        let references = labels.indices.map { i -> Data in
            let sample = badge(i)
            let image = StageLabelRasterizer.image(size: sample.size, draw: sample.draw)
            return image.dataProvider!.data! as Data
        }
        DispatchQueue.concurrentPerform(iterations: 8192) { index in
            autoreleasepool {
                let i = index % labels.count
                let sample = badge(i)
                let width = Int(sample.size.width)
                let height = Int(sample.size.height)
                var actual = Data(repeating: 0xA5, count: width * height * 4)
                actual.withUnsafeMutableBytes { (buffer: UnsafeMutableRawBufferPointer) in
                    let cg = StageLabelRasterizer.context(width: width, height: height, data: buffer.baseAddress)!
                    sample.draw(in: cg)
                }
                XCTAssertTrue(actual == references[i],
                              Self.describeMismatch(Array(references[i]), Array(actual), width: width,
                                                    name: "\(sample.kind) \(labels[i])"))
            }
        }
    }

    func testFingerAtlasCanRasterizeConcurrently() {
        let reference = WaterfallNotes3DNode.createFingerBadgeAtlasImage()
        let expected = Self.pixels(reference)
        XCTAssertEqual(reference.width, 640)
        XCTAssertEqual(reference.height, 512)
        XCTAssertEqual(expected[3], 0)
        DispatchQueue.concurrentPerform(iterations: 12) { _ in
            autoreleasepool {
                let atlas = WaterfallNotes3DNode.createFingerBadgeAtlasImage()
                XCTAssertTrue(Self.pixels(atlas) == expected, "Concurrent atlas pixels must remain identical")
                for row in 0..<4 {
                    for col in 0..<5 {
                        XCTAssertGreaterThan(expected[((row * 128 + 64) * 640 + col * 128 + 64) * 4 + 3], 200)
                    }
                }
            }
        }
    }
}
