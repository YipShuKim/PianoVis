import SwiftUI
import UIKit
import XCTest
@testable import PianoVis

@MainActor
final class VisualRegressionAuditTests: XCTestCase {
    func testCompositedSheet() async throws {
        // 宿主进程从启动时即由 XCTest 隔离音频。单独运行本用例时也明确标记静音。
        let key = "PIANOVIS_UI_TEST"
        let previous = ProcessInfo.processInfo.environment[key]
        guard setenv(key, "1", 1) == 0 else {
            XCTFail("无法设置静音环境，停止测试")
            return
        }
        defer {
            if let previous { setenv(key, previous, 1) } else { unsetenv(key) }
        }
        guard PianoAudioEngine.usesOfflineAudio else {
            XCTFail("未能启用离线音频，停止测试")
            return
        }
        let catalog = CatalogStore.shared
        catalog.loadIfNeeded()
        for fast in [false, true] {
            let id = fast ? "moonlight-sonata-3rd" : "twinkle-variations"
            let entry = try XCTUnwrap(catalog.entry(for: id) ?? catalog.entries.first {
                ($0.bpm >= 150) == fast && $0.totalBeats > 64
            }, "内置曲库缺少相应速度的曲目")
            let song = try await ScoreLoader.shared.loadSong(for: entry)
            XCTAssertEqual(song.meta.bpm >= 150, fast)
            let engine = PlaybackEngine()
            engine.loadSong(song)
            defer { engine.stop() }
            let devices: [(CGSize, CGFloat)] = [
                (CGSize(width: 393, height: 852), 700), (CGSize(width: 852, height: 393), 330),
                (CGSize(width: 466, height: 678), 560), (CGSize(width: 951, height: 669), 560)
            ]
            for (screen, stageHeight) in devices {
                let metrics = AdaptiveLayoutMetrics(size: screen, interfaceIdiom: .phone)
                let size = CGSize(width: screen.width - (metrics.isCompactWidth ? 16 : 28),
                                  height: metrics.sheetPaneHeight(forStageHeight: stageHeight)
                                    - (metrics.isCompactHeight ? 8 : 14))
                for style: UIUserInterfaceStyle in [.dark, .light] {
                    let traits = UITraitCollection(userInterfaceStyle: style)
                    let label = "\(song.id) \(screen) \(style == .dark ? "深色" : "浅色")"
                    traits.performAsCurrent {
                        do {
                            try checkSheet(song, engine: engine, size: size, style: style, label: label)
                        } catch {
                            XCTFail("\(label) 无法检查谱面：\(error)")
                        }
                    }
                }
            }
        }
    }

    private func checkSheet(_ song: SongDefinition, engine: PlaybackEngine, size: CGSize,
                            style: UIUserInterfaceStyle, label: String) throws {
        engine.seek(toBeat: 4)
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.frame = CGRect(origin: .zero, size: size)
        window.overrideUserInterfaceStyle = style
        let controller = UIHostingController(rootView: SheetMusicView(
            song: song, engine: engine, settings: VisualizerSettings(mode: .sheet),
            language: .simplifiedChinese, onSeekBeat: { engine.seek(toBeat: $0) }
        ))
        controller.overrideUserInterfaceStyle = style
        if #available(iOS 16.4, *) { controller.safeAreaRegions = [] }
        window.rootViewController = controller
        window.isHidden = false
        defer {
            window.isHidden = true
            window.rootViewController = nil
        }
        let root = try XCTUnwrap(controller.view)
        root.frame = CGRect(origin: .zero, size: size)
        root.setNeedsLayout()
        root.layoutIfNeeded()
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.08))
        root.layoutIfNeeded()

        func findHost(_ view: UIView) -> UIView? {
            if String(describing: type(of: view)) == "SheetMusicHostView" { return view }
            for child in view.subviews {
                if let match = findHost(child) { return match }
            }
            return nil
        }
        XCTAssertEqual(root.traitCollection.userInterfaceStyle, style, "\(label) 测试容器未应用指定外观")
        let host = try XCTUnwrap(findHost(root), "\(label) 未找到实际绘制谱面的宿主视图")
        XCTAssertGreaterThan(host.bounds.width, size.width * 0.9, label)
        XCTAssertGreaterThan(host.bounds.height, size.height * 0.9, label)
        let color = host.backgroundColor?.resolvedColor(with: host.traitCollection)
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0
        var alpha: CGFloat = 0
        XCTAssertTrue(color?.getRed(&red, green: &green, blue: &blue, alpha: &alpha) == true
                      && max(red, green, blue) > 0.05 && alpha > 0.95,
                      "\(label) 宿主缺少不透明底色或底色为黑，图层重建时可能露出黑底")
        XCTAssertEqual(host.traitCollection.userInterfaceStyle, .light,
                       "\(label) 谱面宿主未锁定明色外观，深色主题可能改变纸底")

        let format = UIGraphicsImageRendererFormat()
        format.scale = 2
        format.preferredRange = .standard
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        var previous: [UInt8]?
        for beat in song.meta.bpm >= 150 ? [4.0, song.totalBeats * 0.4] : [4.0] {
            if previous != nil {
                engine.seek(toBeat: beat)
                controller.rootView = SheetMusicView(song: song, engine: engine, settings: VisualizerSettings(mode: .sheet),
                                                     language: .simplifiedChinese, onSeekBeat: { engine.seek(toBeat: $0) })
                root.setNeedsLayout()
                root.layoutIfNeeded()
                RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.05))
                root.layoutIfNeeded()
            }
            let image = renderer.image { root.layer.render(in: $0.cgContext) }
            let bytes = try checkPixels(try XCTUnwrap(image.cgImage), label: label)
            if let previous {
                XCTAssertFalse(previous == bytes, "\(label) 快曲跳转后谱面没有变化")
            }
            previous = bytes
        }
    }

    private func checkPixels(_ image: CGImage, label: String) throws -> [UInt8] {
        let width = image.width, height = image.height
        let rgb = try XCTUnwrap(CGColorSpace(name: CGColorSpace.sRGB))
        let info = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let context = try XCTUnwrap(CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                                             bytesPerRow: 4 * width, space: rgb, bitmapInfo: info))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        defer { withExtendedLifetime(context) {} }
        let data = try XCTUnwrap(context.data).assumingMemoryBound(to: UInt8.self)
        let linear = (0...255).map { i -> Double in
            let c = Double(i) / 255
            return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4)
        }
        var histogram = [Int](repeating: 0, count: 1001)
        var ink = 0, total = 0, transparent = 0
        // 去掉圆角边框。透明像素单独统计，不能算作墨迹。
        for y in 10..<(height - 10) {
            for x in 10..<(width - 10) {
                let i = (y * width + x) * 4
                let l = 0.2126 * linear[Int(data[i])] + 0.7152 * linear[Int(data[i + 1])]
                    + 0.0722 * linear[Int(data[i + 2])]
                if data[i + 3] < 250 {
                    transparent += 1
                } else {
                    histogram[Int((l * 1000).rounded())] += 1
                    if l < 0.12 { ink += 1 }
                }
                total += 1
            }
        }
        func quantile(_ rank: Int) -> Double {
            var n = 0
            for (i, count) in histogram.enumerated() {
                n += count
                if n > rank { return Double(i) / 1000 }
            }
            return 1
        }
        XCTAssertLessThan(Double(transparent) / Double(total), 0.01, "\(label) 纸底出现透明区域")
        let paper = quantile((total - transparent) / 2)
        let text = quantile(ink / 2)
        XCTAssertGreaterThan(paper, 0.70, "\(label) 羊皮纸过暗，亮度 \(paper)")
        XCTAssertGreaterThan(Double(ink) / Double(total), 0.005, "\(label) 谱面缺少墨迹")
        XCTAssertGreaterThanOrEqual((paper + 0.05) / (text + 0.05), 7, "\(label) 墨迹与纸底对比度不足")
        return Array(UnsafeBufferPointer(start: data, count: width * height * 4))
    }
}
