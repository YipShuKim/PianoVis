import CoreGraphics
import CoreText
import Foundation

/// 即使位图彼此独立，并发绘制多色半透明路径也可能串色。舞台和谱面共用
/// 同一把锁，只保护路径填充和描边，文字绘制与纹理上传仍可并行。
enum BitmapPathRenderer {
    private static let lock = NSLock()

    static func draw(_ body: () -> Void) {
        lock.withLock(body)
    }
}

/// 每次绘制独享位图和文字对象；像素按纹理所需的左上原点 RGBA8 排列。
enum StageLabelRasterizer {
    static let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue

    static func context(width: Int, height: Int, data: UnsafeMutableRawPointer? = nil) -> CGContext? {
        guard let cg = CGContext(data: data, width: width, height: height, bitsPerComponent: 8,
                                 bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
                                 bitmapInfo: bitmapInfo) else { return nil }
        cg.translateBy(x: 0, y: CGFloat(height))
        cg.scaleBy(x: 1, y: -1)
        return cg
    }

    static func image(size: CGSize, scale: CGFloat = 1, draw: (CGContext) -> Void) -> CGImage {
        guard let cg = context(width: Int(ceil(size.width * scale)), height: Int(ceil(size.height * scale))) else {
            preconditionFailure("Unable to allocate stage texture")
        }
        cg.scaleBy(x: scale, y: scale)
        draw(cg)
        guard let image = cg.makeImage() else { preconditionFailure("Unable to create stage texture") }
        return image
    }

    static func color(_ red: CGFloat, _ green: CGFloat, _ blue: CGFloat, _ alpha: CGFloat = 1) -> CGColor {
        CGColor(red: red, green: green, blue: blue, alpha: alpha)
    }

    static func drawPill(in cg: CGContext, rect: CGRect, fill: CGColor, stroke: CGColor,
                         lineWidth: CGFloat, shadow: CGColor? = nil, innerStroke: CGColor? = nil) {
        let radius = rect.height * 0.5
        let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
        BitmapPathRenderer.draw {
            cg.saveGState()
            if let shadow {
                cg.setShadow(offset: .zero, blur: 10, color: shadow)
            }
            cg.setFillColor(fill)
            cg.addPath(path)
            cg.fillPath()
            cg.restoreGState()
            cg.setStrokeColor(stroke)
            cg.setLineWidth(lineWidth)
            cg.addPath(path)
            cg.strokePath()
            if let innerStroke {
                cg.setStrokeColor(innerStroke)
                cg.setLineWidth(3.5)
                cg.strokeEllipse(in: rect.insetBy(dx: 11, dy: 11))
            }
        }
    }

    struct Label {
        let line: CTLine
        let size: CGSize
        let ascent: CGFloat

        init(text: String, fontSize: CGFloat, color: CGColor) {
            let base = CTFontCreateUIFontForLanguage(.system, fontSize, nil)!
            let descriptor = CTFontDescriptorCreateCopyWithAttributes(CTFontCopyFontDescriptor(base), [
                kCTFontTraitsAttribute: [kCTFontWeightTrait: 0.56],
            ] as CFDictionary)
            let font = CTFontCreateWithFontDescriptor(descriptor, fontSize, nil)
            line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [
                NSAttributedString.Key(kCTFontAttributeName as String): font,
                NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
            ]))
            var ascent: CGFloat = 0
            var descent: CGFloat = 0
            var leading: CGFloat = 0
            let width = CTLineGetTypographicBounds(line, &ascent, &descent, &leading)
            self.ascent = ascent
            size = CGSize(width: ceil(width), height: ceil(ascent + descent + leading))
        }

        func drawCentered(in rect: CGRect, context cg: CGContext) {
            cg.saveGState()
            // 位图已翻转到左上原点；只反转字形坐标，使基线之上的笔画仍然朝上。
            cg.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
            cg.textPosition = CGPoint(x: rect.midX - size.width * 0.5,
                                      y: rect.midY - size.height * 0.5 + 1 + ascent)
            CTLineDraw(line, cg)
            cg.restoreGState()
        }
    }

    struct Badge {
        enum Kind { case waterfall, hand }
        let kind: Kind
        let isRight: Bool
        let label: Label
        let size: CGSize

        init(hand: Hand, text: String, kind: Kind) {
            self.kind = kind
            isRight = hand == .right
            let isWaterfall = kind == .waterfall
            let fontSize: CGFloat = isWaterfall
                ? (text.count <= 1 ? 44 : (text.count <= 2 ? 36 : 30))
                : (text.count <= 1 ? 52 : (text.count <= 2 ? 44 : 36))
            let textColor = isWaterfall
                ? (isRight ? StageLabelRasterizer.color(0.996, 0.953, 0.780) : StageLabelRasterizer.color(0.878, 0.949, 0.996))
                : (isRight ? StageLabelRasterizer.color(31 / 255, 18 / 255, 2 / 255) : StageLabelRasterizer.color(6 / 255, 26 / 255, 38 / 255))
            label = Label(text: text, fontSize: fontSize, color: textColor)
            let height: CGFloat = isWaterfall ? 80 : 128
            size = CGSize(width: max(height, min(isWaterfall ? 280 : 320,
                                                 ceil(label.size.width + (isWaterfall ? 32 : 52)))),
                          height: height)
        }

        func draw(in cg: CGContext) {
            let rect = CGRect(origin: .zero, size: size)
            cg.clear(rect)
            let isWaterfall = kind == .waterfall
            let inset: CGFloat = isWaterfall ? 5 : 12
            let pillRect = rect.insetBy(dx: inset, dy: inset)
            let shadow = isWaterfall ? nil : (isRight
                ? StageLabelRasterizer.color(245 / 255, 158 / 255, 11 / 255, 0.75)
                : StageLabelRasterizer.color(56 / 255, 189 / 255, 248 / 255, 0.75))
            let fill = isWaterfall
                ? (isRight ? StageLabelRasterizer.color(28 / 255, 17 / 255, 3 / 255, 0.88) : StageLabelRasterizer.color(4 / 255, 22 / 255, 34 / 255, 0.88))
                : (isRight ? StageLabelRasterizer.color(245 / 255, 158 / 255, 11 / 255, 0.95) : StageLabelRasterizer.color(56 / 255, 189 / 255, 248 / 255, 0.95))
            let stroke = isWaterfall
                ? (isRight ? StageLabelRasterizer.color(253 / 255, 224 / 255, 71 / 255, 0.94) : StageLabelRasterizer.color(125 / 255, 211 / 255, 252 / 255, 0.94))
                : (isRight ? StageLabelRasterizer.color(253 / 255, 230 / 255, 138 / 255, 0.98) : StageLabelRasterizer.color(186 / 255, 230 / 255, 253 / 255, 0.98))
            StageLabelRasterizer.drawPill(in: cg, rect: pillRect, fill: fill, stroke: stroke,
                                          lineWidth: 4, shadow: shadow)
            label.drawCentered(in: rect, context: cg)
        }
    }
}
