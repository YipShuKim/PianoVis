import CoreGraphics
import CoreText
import Foundation
import UIKit

enum SheetA4Renderer {
    /// ISO 216 A4 portrait dimensions in PDF points (72 pt/in).
    static let pdfPageRect = CGRect(x: 0, y: 0, width: 595.28, height: 841.89)
    private static let noteheadRotationRad = CGFloat(-18.0 * .pi / 180.0)

    // MARK: - Shared Vector Paths (1:1 parity with Web sheetA4Svg / sheetEngraving)

    static let sharpPath: CGPath = {
        let p = CGMutablePath()
        p.addRect(CGRect(x: -2.25, y: -7.6, width: 1.1, height: 16.4))
        p.addRect(CGRect(x: 1.15, y: -8.8, width: 1.1, height: 16.4))
        p.move(to: CGPoint(x: -4.1, y: -2.1))
        p.addLine(to: CGPoint(x: 4.1, y: -4.4))
        p.addLine(to: CGPoint(x: 4.1, y: -2.1))
        p.addLine(to: CGPoint(x: -4.1, y: 0.2))
        p.closeSubpath()
        p.move(to: CGPoint(x: -4.1, y: 2.1))
        p.addLine(to: CGPoint(x: 4.1, y: -0.2))
        p.addLine(to: CGPoint(x: 4.1, y: 2.1))
        p.addLine(to: CGPoint(x: -4.1, y: 4.4))
        p.closeSubpath()
        return p
    }()

    static let flatPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: -3.4, y: -13.2))
        p.addLine(to: CGPoint(x: -2.1, y: -13.2))
        p.addLine(to: CGPoint(x: -2.1, y: -1.8))
        p.addCurve(to: CGPoint(x: 3.7, y: -2.4), control1: CGPoint(x: -0.4, y: -4.1), control2: CGPoint(x: 2.6, y: -4.5))
        p.addCurve(to: CGPoint(x: -3.4, y: 4.8), control1: CGPoint(x: 4.7, y: -0.5), control2: CGPoint(x: 3.6, y: 2.8))
        p.closeSubpath()
        // Counter hole rendered with even-odd rule.
        p.move(to: CGPoint(x: -2.1, y: -0.3))
        p.addCurve(to: CGPoint(x: 1.8, y: -0.8), control1: CGPoint(x: -0.6, y: -2.3), control2: CGPoint(x: 1.4, y: -2.3))
        p.addCurve(to: CGPoint(x: -2.1, y: 3.4), control1: CGPoint(x: 2.1, y: 0.5), control2: CGPoint(x: 1.1, y: 2.2))
        p.closeSubpath()
        return p
    }()

    static let naturalPath: CGPath = {
        let p = CGMutablePath()
        p.addRect(CGRect(x: -2.95, y: -10.5, width: 1.2, height: 15.7))
        p.addRect(CGRect(x: 1.75, y: -5.2, width: 1.2, height: 15.7))
        p.move(to: CGPoint(x: -2.95, y: -2.6))
        p.addLine(to: CGPoint(x: 2.95, y: -5.2))
        p.addLine(to: CGPoint(x: 2.95, y: -2.9))
        p.addLine(to: CGPoint(x: -2.95, y: -0.3))
        p.closeSubpath()
        p.move(to: CGPoint(x: -2.95, y: 2.9))
        p.addLine(to: CGPoint(x: 2.95, y: 0.3))
        p.addLine(to: CGPoint(x: 2.95, y: 2.6))
        p.addLine(to: CGPoint(x: -2.95, y: 5.2))
        p.closeSubpath()
        return p
    }()

    /// Strictly non-self-intersecting closed quarter-rest silhouette.
    static let quarterRestPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: -2.0, y: -13.2))
        p.addLine(to: CGPoint(x: 4.2, y: -5.8))
        p.addLine(to: CGPoint(x: -0.4, y: 0.2))
        p.addLine(to: CGPoint(x: 4.2, y: 6.2))
        p.addCurve(to: CGPoint(x: -2.6, y: 8.2), control1: CGPoint(x: 1.2, y: 4.6), control2: CGPoint(x: -2.0, y: 5.6))
        p.addCurve(to: CGPoint(x: 0.3, y: 14.0), control1: CGPoint(x: -3.0, y: 10.4), control2: CGPoint(x: -1.8, y: 12.6))
        p.addLine(to: CGPoint(x: -0.8, y: 14.8))
        p.addCurve(to: CGPoint(x: -3.6, y: 4.8), control1: CGPoint(x: -4.4, y: 12.8), control2: CGPoint(x: -5.6, y: 8.4))
        p.addCurve(to: CGPoint(x: 0.8, y: 4.0), control1: CGPoint(x: -2.6, y: 3.2), control2: CGPoint(x: -0.6, y: 3.0))
        p.addLine(to: CGPoint(x: -4.2, y: -1.4))
        p.addLine(to: CGPoint(x: 0.6, y: -7.0))
        p.addLine(to: CGPoint(x: -2.8, y: -12.5))
        p.closeSubpath()
        return p
    }()

    static let eighthRestPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: -3.5, y: -3.6))
        p.addCurve(to: CGPoint(x: 0.0, y: -5.1), control1: CGPoint(x: -3.5, y: -5.8), control2: CGPoint(x: -1.2, y: -6.5))
        p.addCurve(to: CGPoint(x: -0.7, y: -2.4), control1: CGPoint(x: 0.7, y: -4.2), control2: CGPoint(x: 0.3, y: -2.9))
        p.addCurve(to: CGPoint(x: 4.1, y: -5.2), control1: CGPoint(x: 1.2, y: -2.2), control2: CGPoint(x: 2.8, y: -3.1))
        p.addLine(to: CGPoint(x: 4.8, y: -5.0))
        p.addLine(to: CGPoint(x: -0.3, y: 9.2))
        p.addLine(to: CGPoint(x: -2.3, y: 9.2))
        p.addLine(to: CGPoint(x: 2.2, y: -2.6))
        p.addCurve(to: CGPoint(x: -3.5, y: -3.6), control1: CGPoint(x: 0.5, y: -1.4), control2: CGPoint(x: -3.5, y: -1.0))
        p.closeSubpath()
        return p
    }()

    static let sixteenthRestPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: -1.8, y: -8.0))
        p.addCurve(to: CGPoint(x: 1.5, y: -9.3), control1: CGPoint(x: -1.8, y: -9.9), control2: CGPoint(x: 0.4, y: -10.5))
        p.addCurve(to: CGPoint(x: 0.9, y: -6.8), control1: CGPoint(x: 2.1, y: -8.6), control2: CGPoint(x: 1.8, y: -7.3))
        p.addCurve(to: CGPoint(x: 5.0, y: -9.0), control1: CGPoint(x: 2.5, y: -6.5), control2: CGPoint(x: 3.9, y: -7.2))
        p.addLine(to: CGPoint(x: 5.8, y: -8.8))
        p.addLine(to: CGPoint(x: 0.5, y: 12.2))
        p.addLine(to: CGPoint(x: -1.5, y: 12.2))
        p.addLine(to: CGPoint(x: 1.1, y: 2.0))
        p.addCurve(to: CGPoint(x: -4.6, y: 1.4), control1: CGPoint(x: -0.4, y: 3.4), control2: CGPoint(x: -4.6, y: 3.8))
        p.addCurve(to: CGPoint(x: -1.3, y: 0.1), control1: CGPoint(x: -4.6, y: -0.5), control2: CGPoint(x: -2.4, y: -1.1))
        p.addCurve(to: CGPoint(x: -1.9, y: 2.4), control1: CGPoint(x: -0.7, y: 0.8), control2: CGPoint(x: -1.0, y: 2.0))
        p.addCurve(to: CGPoint(x: 1.6, y: 0.4), control1: CGPoint(x: -0.2, y: 2.4), control2: CGPoint(x: 0.8, y: 1.7))
        p.addLine(to: CGPoint(x: 3.3, y: -5.6))
        p.addCurve(to: CGPoint(x: -1.8, y: -8.0), control1: CGPoint(x: 1.6, y: -4.0), control2: CGPoint(x: -1.8, y: -5.4))
        p.closeSubpath()
        return p
    }()

    static let trebleSpiralPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: 21, y: 56))
        p.addCurve(to: CGPoint(x: 9, y: 41), control1: CGPoint(x: 13, y: 56), control2: CGPoint(x: 8, y: 49))
        p.addCurve(to: CGPoint(x: 27, y: 25), control1: CGPoint(x: 10, y: 32), control2: CGPoint(x: 19, y: 25))
        p.addCurve(to: CGPoint(x: 38, y: 36), control1: CGPoint(x: 34, y: 25), control2: CGPoint(x: 38, y: 30))
        p.addCurve(to: CGPoint(x: 25, y: 48), control1: CGPoint(x: 38, y: 43), control2: CGPoint(x: 32, y: 48))
        p.addCurve(to: CGPoint(x: 16, y: 39), control1: CGPoint(x: 19, y: 48), control2: CGPoint(x: 16, y: 44))
        p.addCurve(to: CGPoint(x: 23, y: 32), control1: CGPoint(x: 16, y: 35), control2: CGPoint(x: 19, y: 32))
        p.addCurve(to: CGPoint(x: 28, y: 37), control1: CGPoint(x: 26, y: 32), control2: CGPoint(x: 28, y: 34))
        return p
    }()

    static let trebleSpinePath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: 25, y: 63))
        p.addCurve(to: CGPoint(x: 23, y: 7), control1: CGPoint(x: 25, y: 63), control2: CGPoint(x: 23, y: 14))
        p.addCurve(to: CGPoint(x: 33, y: -5), control1: CGPoint(x: 23, y: -2), control2: CGPoint(x: 29, y: -7))
        p.addCurve(to: CGPoint(x: 25, y: 18), control1: CGPoint(x: 37, y: -2), control2: CGPoint(x: 35, y: 9))
        p.addCurve(to: CGPoint(x: 9, y: 43), control1: CGPoint(x: 16, y: 26), control2: CGPoint(x: 9, y: 33))
        p.addCurve(to: CGPoint(x: 24, y: 57), control1: CGPoint(x: 9, y: 52), control2: CGPoint(x: 16, y: 58))
        p.addCurve(to: CGPoint(x: 38, y: 39), control1: CGPoint(x: 32, y: 56), control2: CGPoint(x: 38, y: 48))
        return p
    }()

    static let trebleTailPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: 25, y: 57))
        p.addLine(to: CGPoint(x: 25, y: 68))
        p.addCurve(to: CGPoint(x: 16, y: 75), control1: CGPoint(x: 25, y: 73), control2: CGPoint(x: 21, y: 76))
        p.addCurve(to: CGPoint(x: 13, y: 68), control1: CGPoint(x: 12, y: 74), control2: CGPoint(x: 11, y: 70))
        return p
    }()

    static let bassClefPath: CGPath = {
        let p = CGMutablePath()
        p.move(to: CGPoint(x: 9, y: 9))
        p.addCurve(to: CGPoint(x: 26, y: 8), control1: CGPoint(x: 11, y: 2), control2: CGPoint(x: 22, y: 0))
        p.addCurve(to: CGPoint(x: 10, y: 35), control1: CGPoint(x: 30, y: 16), control2: CGPoint(x: 24, y: 29))
        return p
    }()

    static func grandBracePath(x: CGFloat, topY: CGFloat, bottomY: CGFloat) -> CGPath {
        let mid = (topY + bottomY) * 0.5
        let p = CGMutablePath()
        p.move(to: CGPoint(x: x + 12, y: topY))
        p.addCurve(to: CGPoint(x: x + 6, y: mid - 18), control1: CGPoint(x: x + 2, y: topY + 4), control2: CGPoint(x: x + 2, y: topY + 26))
        p.addCurve(to: CGPoint(x: x, y: mid), control1: CGPoint(x: x + 8, y: mid - 8), control2: CGPoint(x: x + 3, y: mid - 2))
        p.addCurve(to: CGPoint(x: x + 6, y: mid + 18), control1: CGPoint(x: x + 3, y: mid + 2), control2: CGPoint(x: x + 8, y: mid + 8))
        p.addCurve(to: CGPoint(x: x + 12, y: bottomY), control1: CGPoint(x: x + 2, y: bottomY - 26), control2: CGPoint(x: x + 2, y: bottomY - 4))
        p.addCurve(to: CGPoint(x: x + 10, y: mid + 18), control1: CGPoint(x: x + 6, y: bottomY - 6), control2: CGPoint(x: x + 7, y: bottomY - 26))
        p.addCurve(to: CGPoint(x: x + 3, y: mid), control1: CGPoint(x: x + 12, y: mid + 6), control2: CGPoint(x: x + 7, y: mid + 1))
        p.addCurve(to: CGPoint(x: x + 10, y: mid - 18), control1: CGPoint(x: x + 7, y: mid - 1), control2: CGPoint(x: x + 12, y: mid - 6))
        p.addCurve(to: CGPoint(x: x + 12, y: topY), control1: CGPoint(x: x + 7, y: topY + 26), control2: CGPoint(x: x + 6, y: topY + 6))
        p.closeSubpath()
        return p
    }

    static func pianoFlagPath(stemX: CGFloat, stemTipY: CGFloat, stemDir: Int, flagIndex: Int) -> CGPath {
        let y = stemTipY - CGFloat(stemDir) * (flagIndex == 1 ? 0 : 7)
        let d = CGFloat(-stemDir)
        let p = CGMutablePath()
        p.move(to: CGPoint(x: stemX - 0.6, y: y))
        p.addLine(to: CGPoint(x: stemX + 0.6, y: y))
        p.addCurve(
            to: CGPoint(x: stemX + 7.6, y: y + 21 * d),
            control1: CGPoint(x: stemX + 1.6, y: y + 7 * d),
            control2: CGPoint(x: stemX + 13.6, y: y + 8 * d)
        )
        p.addCurve(
            to: CGPoint(x: stemX - 0.6, y: y + 6 * d),
            control1: CGPoint(x: stemX + 9.6, y: y + 10 * d),
            control2: CGPoint(x: stemX + 3.6, y: y + 10 * d)
        )
        p.closeSubpath()
        return p
    }

    static func arpeggioPath(x: CGFloat, topY: CGFloat, bottomY: CGFloat) -> CGPath {
        let yStart = topY - 4
        let yEnd = bottomY + 4
        let span = max(16.5, yEnd - yStart)
        let halfWaves = max(3, Int((span / 5.5).rounded()))
        let stepY = span / CGFloat(halfWaves)
        let amp: CGFloat = 2.1
        let p = CGMutablePath()
        p.move(to: CGPoint(x: x, y: yStart))
        for i in 0..<halfWaves {
            let dir: CGFloat = i.isMultiple(of: 2) ? -1 : 1
            let cy = yStart + (CGFloat(i) + 0.5) * stepY
            let ny = yStart + CGFloat(i + 1) * stepY
            p.addQuadCurve(to: CGPoint(x: x, y: ny), control: CGPoint(x: x + dir * amp, y: cy))
        }
        return p
    }

    static func tiePath(x1: CGFloat, y1: CGFloat, x2: CGFloat, y2: CGFloat, curveDir: Int) -> CGPath {
        let dir = CGFloat(curveDir)
        let startY = y1 + dir * 3.8
        let endY = y2 + dir * 3.8
        let span = max(1, abs(x2 - x1))
        let bulge = min(18, max(7.5, 5.5 + span * 0.032))
        let cx1 = x1 + (x2 - x1) * 0.25
        let cx2 = x1 + (x2 - x1) * 0.75
        let p = CGMutablePath()
        p.move(to: CGPoint(x: x1, y: startY))
        p.addCurve(to: CGPoint(x: x2, y: endY), control1: CGPoint(x: cx1, y: startY + dir * bulge), control2: CGPoint(x: cx2, y: endY + dir * bulge))
        return p
    }

    static func sampledQuarterRestVertices() -> [CGPoint] {
        var pts: [CGPoint] = []
        var cur = CGPoint.zero
        quarterRestPath.applyWithBlock { elemPtr in
            let el = elemPtr.pointee
            switch el.type {
            case .moveToPoint:
                cur = el.points[0]
                pts.append(cur)
            case .addLineToPoint:
                cur = el.points[0]
                pts.append(cur)
            case .addCurveToPoint:
                let c1 = el.points[0], c2 = el.points[1], end = el.points[2]
                for k in 1...12 {
                    let t = CGFloat(k) / 12
                    let mt = 1 - t
                    let x = mt*mt*mt*cur.x + 3*mt*mt*t*c1.x + 3*mt*t*t*c2.x + t*t*t*end.x
                    let y = mt*mt*mt*cur.y + 3*mt*mt*t*c1.y + 3*mt*t*t*c2.y + t*t*t*end.y
                    pts.append(CGPoint(x: x, y: y))
                }
                cur = end
            case .addQuadCurveToPoint, .closeSubpath:
                break
            @unknown default:
                break
            }
        }
        return pts
    }

    // MARK: - CoreText Helpers (Thread-Safe, Exact Alphabetic Baseline)

    private enum TextAlign { case left, center, right }

    private static func makeFont(size: CGFloat, serif: Bool, weight: UIFont.Weight, italic: Bool = false) -> CTFont {
        var desc: UIFontDescriptor
        if serif, let serifDesc = UIFont.systemFont(ofSize: size, weight: weight).fontDescriptor.withDesign(.serif) {
            desc = serifDesc
        } else {
            desc = UIFont.systemFont(ofSize: size, weight: weight).fontDescriptor
        }
        if italic, let italicDesc = desc.withSymbolicTraits(desc.symbolicTraits.union(.traitItalic)) {
            desc = italicDesc
        }
        return CTFontCreateWithFontDescriptor(desc, size, nil)
    }

    private static func drawText(
        _ text: String,
        x: CGFloat,
        baselineY: CGFloat,
        font: CTFont,
        color: CGColor,
        align: TextAlign = .left,
        knockoutWhite: Bool = false,
        in cg: CGContext
    ) {
        guard !text.isEmpty else { return }
        if knockoutWhite {
            let strokeAttrs: [NSAttributedString.Key: Any] = [
                NSAttributedString.Key(kCTFontAttributeName as String): font,
                NSAttributedString.Key(kCTStrokeColorAttributeName as String): UIColor.white.cgColor,
                NSAttributedString.Key(kCTStrokeWidthAttributeName as String): NSNumber(value: 22.0),
            ]
            let strokeLine = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: strokeAttrs))
            let width = CGFloat(CTLineGetTypographicBounds(strokeLine, nil, nil, nil))
            let drawX: CGFloat = align == .center ? x - width * 0.5 : (align == .right ? x - width : x)
            cg.saveGState()
            cg.setLineJoin(.round)
            cg.setLineCap(.round)
            cg.textMatrix = .identity
            cg.translateBy(x: drawX, y: baselineY)
            cg.scaleBy(x: 1, y: -1)
            CTLineDraw(strokeLine, cg)
            cg.restoreGState()
        }

        let attrs: [NSAttributedString.Key: Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
        ]
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attrs))
        let width = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
        let drawX: CGFloat = align == .center ? x - width * 0.5 : (align == .right ? x - width : x)
        cg.saveGState()
        cg.textMatrix = .identity
        cg.translateBy(x: drawX, y: baselineY)
        cg.scaleBy(x: 1, y: -1)
        CTLineDraw(line, cg)
        cg.restoreGState()
    }

    private static func drawAccidental(_ symbol: String, x: CGFloat, y: CGFloat, in cg: CGContext) {
        cg.saveGState()
        cg.translateBy(x: x, y: y)
        cg.setFillColor(ink11)
        switch symbol {
        case "♯":
            cg.addPath(sharpPath)
            cg.fillPath()
        case "♭":
            cg.addPath(flatPath)
            cg.fillPath(using: .evenOdd)
        default:
            cg.addPath(naturalPath)
            cg.fillPath()
        }
        cg.restoreGState()
    }

    private static let rgbSpace = CGColorSpaceCreateDeviceRGB()
    private static func rgba(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
        CGColor(
            colorSpace: rgbSpace,
            components: [
                CGFloat((hex >> 16) & 0xFF) / 255,
                CGFloat((hex >> 8) & 0xFF) / 255,
                CGFloat(hex & 0xFF) / 255,
                alpha,
            ]
        )!
    }

    private static let ink11 = rgba(0x111111)
    private static let ink1C = rgba(0x1C1C1C)
    private static let ink1E = rgba(0x1E1E1E)
    private static let ink1F = rgba(0x1F1F1F)
    private static let ink22 = rgba(0x222222)
    private static let ink26 = rgba(0x262626)
    private static let ink2F = rgba(0x2F2F2F)
    private static let ink3A = rgba(0x3A3A3A)
    private static let ink44 = rgba(0x444444)
    private static let ink4B = rgba(0x4B4B4B)
    private static let ink5B = rgba(0x5B5B5B)
    private static let ink6B = rgba(0x6B6B6B)
    private static let ruleD4 = rgba(0xD4D4D4)
    private static let ruleE5 = rgba(0xE5E5E5)
    private static let ruleEB = rgba(0xEBEBEB)
    private static let chordFill = rgba(0xFAF6EE)
    private static let chordStroke = rgba(0x9B7B44)
    private static let chordText = rgba(0x4F2C07)
    private static let crossStroke = rgba(0x6D28D9, 0.78)
    private static let crossFill = rgba(0xF5F3FF)
    private static let crossText = rgba(0x5B21B6)
    private static let shiftFill = rgba(0xF0FDFA)
    private static let shiftStroke = rgba(0x0F766E)
    private static let shiftText = rgba(0x115E59)
    private static let whiteColor = rgba(0xFFFFFF)

    // MARK: - Page Drawing

    static func drawPage(_ page: A4PageLayout, in doc: A4ScoreDocument, context cg: CGContext, targetRect: CGRect) {
        cg.saveGState()
        cg.setFillColor(whiteColor)
        cg.fill(targetRect)

        let scaleX = targetRect.width / A4PageMetrics.pageWidth
        let scaleY = targetRect.height / A4PageMetrics.pageHeight
        cg.translateBy(x: targetRect.origin.x, y: targetRect.origin.y)
        cg.scaleBy(x: scaleX, y: scaleY)

        // Page 1 concert title block
        if let tb = page.titleBlock {
            let centerX = A4PageMetrics.pageWidth * 0.5
            drawText(tb.title, x: centerX, baselineY: tb.topY + 24, font: makeFont(size: 25, serif: true, weight: .bold), color: ink11, align: .center, in: cg)
            var subOffset: CGFloat = 0
            if let subtitle = tb.subtitle, !subtitle.isEmpty {
                drawText(subtitle, x: centerX, baselineY: tb.topY + 45, font: makeFont(size: 12, serif: true, weight: .regular, italic: true), color: ink4B, align: .center, in: cg)
                subOffset = 18
            }
            let metaY = tb.topY + 48 + subOffset
            drawText(tb.metaLine, x: A4PageMetrics.marginX, baselineY: metaY, font: makeFont(size: 10.5, serif: false, weight: .semibold), color: ink3A, align: .left, in: cg)
            drawText(tb.composer, x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, baselineY: metaY, font: makeFont(size: 12.5, serif: true, weight: .semibold), color: ink11, align: .right, in: cg)
            cg.setStrokeColor(ruleD4)
            cg.setLineWidth(0.9)
            cg.move(to: CGPoint(x: A4PageMetrics.marginX, y: tb.ruleY))
            cg.addLine(to: CGPoint(x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, y: tb.ruleY))
            cg.strokePath()
        }

        // Pages 2+ running header
        if let rh = page.runningHeader {
            drawText(rh.title, x: A4PageMetrics.marginX, baselineY: rh.y, font: makeFont(size: 10.5, serif: true, weight: .semibold), color: ink4B, align: .left, in: cg)
            drawText(rh.pageLabel, x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, baselineY: rh.y, font: makeFont(size: 10, serif: false, weight: .regular), color: ink5B, align: .right, in: cg)
            cg.setStrokeColor(ruleE5)
            cg.setLineWidth(0.7)
            cg.move(to: CGPoint(x: A4PageMetrics.marginX, y: rh.y + 6))
            cg.addLine(to: CGPoint(x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, y: rh.y + 6))
            cg.strokePath()
        }

        for sys in page.systems {
            drawSystem(sys, doc: doc, in: cg)
        }

        // Footer
        cg.setStrokeColor(ruleEB)
        cg.setLineWidth(0.7)
        cg.move(to: CGPoint(x: A4PageMetrics.marginX, y: page.footer.y - 12))
        cg.addLine(to: CGPoint(x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, y: page.footer.y - 12))
        cg.strokePath()
        drawText(page.footer.left, x: A4PageMetrics.marginX, baselineY: page.footer.y, font: makeFont(size: 9, serif: false, weight: .regular), color: ink6B, align: .left, in: cg)
        drawText(page.footer.right, x: A4PageMetrics.pageWidth - A4PageMetrics.marginX, baselineY: page.footer.y, font: makeFont(size: 9, serif: false, weight: .regular), color: ink4B, align: .right, in: cg)

        cg.restoreGState()
    }

    private static func drawSystem(_ sys: A4SystemLayout, doc: A4ScoreDocument, in cg: CGContext) {
        cg.saveGState()
        cg.translateBy(x: sys.pageX, y: sys.pageY)
        cg.scaleBy(x: sys.scale, y: sys.scale)
        cg.translateBy(x: 0, y: sys.topPad)

        let lineEnd = sys.localWidth
        let sharps = doc.keySignature.sharps
        let badgeFontSize: CGFloat = doc.noteBadgeMode == .finger ? 9.8 : (doc.noteBadgeMode == .jianpu ? 9.0 : 8.2)
        let badgeLineGap: CGFloat = doc.noteBadgeMode == .jianpu ? 9.8 : 9.0
        let badgeFont = makeFont(size: badgeFontSize, serif: doc.noteBadgeMode == .finger, weight: .bold)

        // Grand brace + left barline
        cg.setFillColor(ink11)
        cg.addPath(grandBracePath(x: -14, topY: sys.trebleTopY, bottomY: sys.bassBottomY))
        cg.fillPath()
        cg.setStrokeColor(ink11)
        cg.setLineWidth(1.3)
        cg.move(to: CGPoint(x: 0, y: sys.trebleTopY))
        cg.addLine(to: CGPoint(x: 0, y: sys.bassBottomY))
        cg.strokePath()

        // Staff lines
        cg.setStrokeColor(ink26)
        cg.setLineWidth(0.95)
        for i in 0..<5 {
            let ty = sys.trebleTopY + CGFloat(i * 10)
            let by = sys.bassTopY + CGFloat(i * 10)
            cg.move(to: CGPoint(x: 0, y: ty))
            cg.addLine(to: CGPoint(x: lineEnd, y: ty))
            cg.move(to: CGPoint(x: 0, y: by))
            cg.addLine(to: CGPoint(x: lineEnd, y: by))
        }
        cg.strokePath()

        // Treble clef
        cg.saveGState()
        cg.translateBy(x: sys.clefX - 4, y: sys.trebleTopY - 7)
        cg.scaleBy(x: 0.92, y: 0.92)
        cg.setStrokeColor(ink11)
        cg.setFillColor(ink11)
        cg.setLineCap(.round)
        cg.setLineJoin(.round)
        cg.setLineWidth(3.1)
        cg.addPath(trebleSpiralPath)
        cg.strokePath()
        cg.setLineWidth(2.8)
        cg.addPath(trebleSpinePath)
        cg.strokePath()
        cg.setLineWidth(2.6)
        cg.addPath(trebleTailPath)
        cg.strokePath()
        cg.fillEllipse(in: CGRect(x: 13.5 - 3.4, y: 69 - 3.4, width: 6.8, height: 6.8))
        cg.restoreGState()

        // Bass clef
        cg.saveGState()
        cg.translateBy(x: sys.clefX - 2, y: sys.bassTopY - 1)
        cg.setFillColor(ink11)
        cg.setStrokeColor(ink11)
        cg.setLineCap(.round)
        cg.setLineWidth(3.2)
        cg.fillEllipse(in: CGRect(x: 10 - 4.5, y: 11 - 4.5, width: 9.0, height: 9.0))
        cg.addPath(bassClefPath)
        cg.strokePath()
        cg.fillEllipse(in: CGRect(x: 33.5 - 2.2, y: 6.2 - 2.2, width: 4.4, height: 4.4))
        cg.fillEllipse(in: CGRect(x: 33.5 - 2.2, y: 15.8 - 2.2, width: 4.4, height: 4.4))
        cg.restoreGState()

        // Key signature (vector paths)
        if sharps != 0 {
            let isSharp = sharps > 0
            let count = min(7, abs(sharps))
            let glyph = isSharp ? "♯" : "♭"
            let tSteps = isSharp ? A4EngravingHelpers.trebleSharpSteps : A4EngravingHelpers.trebleFlatSteps
            let bSteps = isSharp ? A4EngravingHelpers.bassSharpSteps : A4EngravingHelpers.bassFlatSteps
            for i in 0..<count {
                let kx = sys.keySigX + CGFloat(i) * 10.5
                drawAccidental(glyph, x: kx, y: A4EngravingHelpers.staffStepToY(diatonicStep: tSteps[i], staffTopY: sys.trebleTopY, isTreble: true), in: cg)
                drawAccidental(glyph, x: kx, y: A4EngravingHelpers.staffStepToY(diatonicStep: bSteps[i], staffTopY: sys.bassTopY, isTreble: false), in: cg)
            }
        }

        // Initial time signature
        if sys.showInitialTimeSig {
            let tx = sys.initialTimeSigX
            let num = String(sys.initialTimeSig.numerator)
            let den = String(sys.initialTimeSig.denominator)
            let font = makeFont(size: 24, serif: true, weight: .bold)
            drawText(num, x: tx, baselineY: sys.trebleTopY + 18, font: font, color: ink11, align: .center, in: cg)
            drawText(den, x: tx, baselineY: sys.trebleTopY + 38, font: font, color: ink11, align: .center, in: cg)
            drawText(num, x: tx, baselineY: sys.bassTopY + 18, font: font, color: ink11, align: .center, in: cg)
            drawText(den, x: tx, baselineY: sys.bassTopY + 38, font: font, color: ink11, align: .center, in: cg)
        }

        // Barlines, italic editorial measure numbers, inline time signatures
        let barNumFont = makeFont(size: 10.5, serif: true, weight: .semibold, italic: true)
        let inlineTsFont = makeFont(size: 22, serif: true, weight: .bold)
        for m in sys.measures {
            if m.showMeasureNumber {
                drawText(String(m.measureNumber), x: m.measureNumberX, baselineY: sys.measureNumberY, font: barNumFont, color: ink44, align: .left, in: cg)
            }
            if m.isFinalMeasure {
                cg.setStrokeColor(ink11)
                cg.setLineWidth(1.2)
                cg.move(to: CGPoint(x: m.endX - 5, y: sys.trebleTopY))
                cg.addLine(to: CGPoint(x: m.endX - 5, y: sys.bassBottomY))
                cg.strokePath()
                cg.setLineWidth(3.4)
                cg.move(to: CGPoint(x: m.endX - 1.5, y: sys.trebleTopY))
                cg.addLine(to: CGPoint(x: m.endX - 1.5, y: sys.bassBottomY))
                cg.strokePath()
            } else {
                cg.setStrokeColor(ink1E)
                cg.setLineWidth(1.15)
                cg.move(to: CGPoint(x: m.endX, y: sys.trebleTopY))
                cg.addLine(to: CGPoint(x: m.endX, y: sys.bassBottomY))
                cg.strokePath()
            }
            if let ts = m.timeSignatureChange, let sx = m.inlineSigX {
                let hw: CGFloat = max(ts.numerator, ts.denominator) >= 10 ? 14 : 9.5
                cg.setFillColor(whiteColor)
                cg.fill(CGRect(x: sx - hw, y: sys.trebleTopY - 1, width: hw * 2, height: A4PageMetrics.staffHeight + 2))
                cg.fill(CGRect(x: sx - hw, y: sys.bassTopY - 1, width: hw * 2, height: A4PageMetrics.staffHeight + 2))
                drawText(String(ts.numerator), x: sx, baselineY: sys.trebleTopY + 17, font: inlineTsFont, color: ink11, align: .center, in: cg)
                drawText(String(ts.denominator), x: sx, baselineY: sys.trebleTopY + 37, font: inlineTsFont, color: ink11, align: .center, in: cg)
                drawText(String(ts.numerator), x: sx, baselineY: sys.bassTopY + 17, font: inlineTsFont, color: ink11, align: .center, in: cg)
                drawText(String(ts.denominator), x: sx, baselineY: sys.bassTopY + 37, font: inlineTsFont, color: ink11, align: .center, in: cg)
            }
        }

        // Chord symbols
        for s in sys.chordSymbols {
            let h = s.fontSize + 5
            let rect = CGRect(x: s.x - s.width * 0.5, y: s.y - h * 0.5, width: s.width, height: h)
            let pill = CGPath(roundedRect: rect, cornerWidth: 4, cornerHeight: 4, transform: nil)
            cg.setFillColor(chordFill)
            cg.addPath(pill)
            cg.fillPath()
            cg.setStrokeColor(chordStroke)
            cg.setLineWidth(0.9)
            cg.addPath(pill)
            cg.strokePath()
            drawText(s.symbol, x: s.x, baselineY: s.y + s.fontSize * 0.35, font: makeFont(size: s.fontSize, serif: false, weight: .bold), color: chordText, align: .center, in: cg)
        }

        // Dynamics with crisp white knockout halo
        let dynFont = makeFont(size: 13.5, serif: true, weight: .bold, italic: true)
        for d in sys.dynamics {
            drawText(d.marking, x: d.x, baselineY: d.y, font: dynFont, color: ink11, align: .center, knockoutWhite: true, in: cg)
        }

        // Sustain pedals
        if !sys.pedals.isEmpty {
            let pedFont = makeFont(size: 11.2, serif: true, weight: .bold, italic: true)
            cg.setStrokeColor(ink22)
            cg.setLineWidth(1.05)
            for p in sys.pedals {
                if p.isCompactBracket {
                    cg.move(to: CGPoint(x: p.x1, y: p.y - 5))
                    cg.addLine(to: CGPoint(x: p.x1, y: p.y + 2))
                    cg.addLine(to: CGPoint(x: p.x2, y: p.y + 2))
                    if p.hasReleaseHook { cg.addLine(to: CGPoint(x: p.x2, y: p.y - 5)) }
                    cg.strokePath()
                    continue
                }
                let lineStart = p.showLabel ? p.x1 + A4PageMetrics.pedalLabelWidth : p.x1
                if p.showLabel {
                    drawText("Ped.", x: p.x1, baselineY: p.y + 4, font: pedFont, color: ink22, align: .left, in: cg)
                }
                if p.x2 > lineStart + 1 {
                    cg.move(to: CGPoint(x: lineStart, y: p.y + 2))
                    cg.addLine(to: CGPoint(x: p.x2, y: p.y + 2))
                    cg.strokePath()
                }
                if p.hasReleaseHook {
                    cg.move(to: CGPoint(x: p.x2, y: p.y + 2))
                    cg.addLine(to: CGPoint(x: p.x2, y: p.y - 5))
                    cg.strokePath()
                }
            }
        }

        // Crossover curves
        if !sys.crossovers.isEmpty {
            cg.saveGState()
            cg.setStrokeColor(crossStroke)
            cg.setLineWidth(1.2)
            cg.setLineDash(phase: 0, lengths: [3, 3])
            for cx in sys.crossovers {
                let midX = (cx.x1 + cx.x2) * 0.5
                let midY = (cx.y1 + cx.y2) * 0.5
                cg.move(to: CGPoint(x: cx.x1, y: cx.y1))
                cg.addQuadCurve(to: CGPoint(x: cx.x2, y: cx.y2), control: CGPoint(x: midX + 10, y: midY))
            }
            cg.strokePath()
            cg.restoreGState()
        }

        // Rests
        cg.setFillColor(ink11)
        for r in sys.rests {
            switch r.kind {
            case .whole:
                cg.fill(CGRect(x: r.x - 6.5, y: r.y - 10, width: 13, height: 5))
            case .half:
                cg.fill(CGRect(x: r.x - 6.5, y: r.y - 5, width: 13, height: 5))
            case .quarter, .eighth, .sixteenth:
                cg.saveGState()
                cg.translateBy(x: r.x, y: r.y)
                cg.addPath(r.kind == .quarter ? quarterRestPath : (r.kind == .eighth ? eighthRestPath : sixteenthRestPath))
                cg.fillPath()
                cg.restoreGState()
            }
            if r.hasDot {
                cg.fillEllipse(in: CGRect(x: r.x + 9.2 - 1.9, y: r.y - 4.5 - 1.9, width: 3.8, height: 3.8))
            }
        }

        // Ties
        if !sys.ties.isEmpty {
            cg.setStrokeColor(ink11)
            cg.setLineWidth(1.25)
            for tie in sys.ties {
                cg.addPath(tiePath(x1: tie.x1, y1: tie.y1, x2: tie.x2, y2: tie.y2, curveDir: tie.curveDir))
            }
            cg.strokePath()
        }

        // Beams + tuplet '3' labels
        let tupletFont = makeFont(size: 10.5, serif: true, weight: .bold, italic: true)
        cg.setStrokeColor(ink11)
        cg.setLineCap(.butt)
        for b in sys.beams {
            cg.setLineWidth(3.6)
            cg.move(to: CGPoint(x: b.primary.x1, y: b.primary.y1))
            cg.addLine(to: CGPoint(x: b.primary.x2, y: b.primary.y2))
            cg.strokePath()
            if !b.secondary.isEmpty {
                cg.setLineWidth(2.9)
                for sec in b.secondary {
                    cg.move(to: CGPoint(x: sec.x1, y: sec.y1))
                    cg.addLine(to: CGPoint(x: sec.x2, y: sec.y2))
                }
                cg.strokePath()
            }
            if !b.tertiary.isEmpty {
                cg.setLineWidth(2.5)
                for tert in b.tertiary {
                    cg.move(to: CGPoint(x: tert.x1, y: tert.y1))
                    cg.addLine(to: CGPoint(x: tert.x2, y: tert.y2))
                }
                cg.strokePath()
            }
            if let lbl = b.tupletLabel {
                drawText(lbl.text, x: lbl.x, baselineY: lbl.y, font: tupletFont, color: ink11, align: .center, in: cg)
            }
        }

        // Chords, stems, flags, arpeggios, merged ledgers, accidentals, noteheads, dots, badges
        let crossTagFont = makeFont(size: 7.3, serif: false, weight: .bold)
        for c in sys.chords {
            if c.hasStem {
                cg.setStrokeColor(ink11)
                cg.setLineWidth(1.25)
                cg.move(to: CGPoint(x: c.stemX, y: c.stemBaseY))
                cg.addLine(to: CGPoint(x: c.stemX, y: c.stemTipY))
                cg.strokePath()
            }
            if !c.isBeamed && c.flags >= 1 {
                cg.setFillColor(ink11)
                cg.addPath(pianoFlagPath(stemX: c.stemX, stemTipY: c.stemTipY, stemDir: c.stemDir, flagIndex: 1))
                if c.flags >= 2 {
                    cg.addPath(pianoFlagPath(stemX: c.stemX, stemTipY: c.stemTipY, stemDir: c.stemDir, flagIndex: 2))
                }
                if c.flags >= 3 {
                    let yOff = CGFloat(-c.stemDir * 14)
                    cg.addPath(pianoFlagPath(stemX: c.stemX, stemTipY: c.stemTipY + yOff, stemDir: c.stemDir, flagIndex: 1))
                }
                cg.fillPath()
            }
            if c.isRolled, let arpX = c.arpeggioX, c.segments.count >= 2 {
                let ys = c.segments.map(\.y)
                cg.saveGState()
                cg.setStrokeColor(ink11)
                cg.setLineWidth(1.4)
                cg.setLineCap(.round)
                cg.addPath(arpeggioPath(x: arpX, topY: ys.min() ?? 0, bottomY: ys.max() ?? 0))
                cg.strokePath()
                cg.restoreGState()
            }
            if !c.mergedLedgers.isEmpty {
                cg.setStrokeColor(ink1C)
                cg.setLineWidth(1.1)
                for led in c.mergedLedgers {
                    cg.move(to: CGPoint(x: led.x1, y: led.y))
                    cg.addLine(to: CGPoint(x: led.x2, y: led.y))
                }
                cg.strokePath()
            }
            for seg in c.segments {
                let nx = c.x + seg.headOffsetX
                let ny = seg.y
                if let sym = seg.accidentalSymbol {
                    drawAccidental(sym, x: nx + seg.accidentalOffsetX, y: ny, in: cg)
                }
                cg.saveGState()
                cg.translateBy(x: nx, y: ny)
                cg.rotate(by: noteheadRotationRad)
                let rect = CGRect(x: -5.6, y: -4.0, width: 11.2, height: 8.0)
                cg.setFillColor(c.isHollow ? whiteColor : ink11)
                cg.fillEllipse(in: rect)
                cg.setStrokeColor(ink11)
                cg.setLineWidth(c.isHollow ? 1.8 : 0.9)
                cg.strokeEllipse(in: rect)
                cg.restoreGState()
            }
            if !c.dots.isEmpty {
                cg.setFillColor(ink11)
                for dot in c.dots {
                    cg.fillEllipse(in: CGRect(x: dot.x - 1.85, y: dot.y - 1.85, width: 3.7, height: 3.7))
                }
            }
            if c.hasCrossover {
                let rect = CGRect(x: c.x - 11.5, y: c.crossoverY - 6.2, width: 23, height: 11.6)
                let pill = CGPath(roundedRect: rect, cornerWidth: 5.8, cornerHeight: 5.8, transform: nil)
                cg.setFillColor(crossFill)
                cg.addPath(pill)
                cg.fillPath()
                cg.setStrokeColor(crossStroke)
                cg.setLineWidth(0.9)
                cg.addPath(pill)
                cg.strokePath()
                drawText(doc.crossoverTag, x: c.x, baselineY: c.crossoverY + 2.2, font: crossTagFont, color: crossText, align: .center, in: cg)
            }
            if doc.noteBadgeMode != .none && !c.badgeLines.isEmpty {
                let isShiftFinger = doc.noteBadgeMode == .finger && c.hasShift
                if isShiftFinger {
                    let label = c.badgeLines[0]
                    let ringY = c.badgeAnchorY - badgeFontSize * 0.34
                    cg.setFillColor(shiftFill)
                    cg.setStrokeColor(shiftStroke)
                    cg.setLineWidth(1.15)
                    if label.count <= 1 {
                        let circle = CGRect(x: c.x - 7.2, y: ringY - 7.2, width: 14.4, height: 14.4)
                        cg.fillEllipse(in: circle)
                        cg.strokeEllipse(in: circle)
                    } else {
                        let pillW = max(15.0, CGFloat(label.count) * 5.8 + 7.2)
                        let rect = CGRect(x: c.x - pillW * 0.5, y: ringY - 6.9, width: pillW, height: 13.8)
                        let pill = CGPath(roundedRect: rect, cornerWidth: 6.9, cornerHeight: 6.9, transform: nil)
                        cg.addPath(pill)
                        cg.drawPath(using: .fillStroke)
                    }
                }
                let baseY = c.hand == .right
                    ? c.badgeAnchorY - CGFloat(c.badgeLines.count - 1) * badgeLineGap
                    : c.badgeAnchorY
                let color = isShiftFinger ? shiftText : ink2F
                for (li, lineText) in c.badgeLines.enumerated() {
                    drawText(lineText, x: c.x, baselineY: baseY + CGFloat(li) * badgeLineGap, font: badgeFont, color: color, align: .center, in: cg)
                }
            }
        }

        cg.restoreGState()
    }

    // MARK: - PDF, Preview Bitmap, and Temp File APIs

    static func renderPDFData(doc: A4ScoreDocument) -> Data {
        let format = UIGraphicsPDFRendererFormat()
        format.documentInfo = [
            kCGPDFContextTitle as String: doc.options.title,
            kCGPDFContextAuthor as String: doc.options.composer,
            kCGPDFContextCreator as String: "PianoVis",
        ]
        let renderer = UIGraphicsPDFRenderer(bounds: pdfPageRect, format: format)
        return renderer.pdfData { ctx in
            for page in doc.pages {
                ctx.beginPage()
                drawPage(page, in: doc, context: ctx.cgContext, targetRect: pdfPageRect)
            }
        }
    }

    /// Thread-safe pure CoreGraphics bitmap renderer for SwiftUI page previews.
    static func renderPreviewImage(doc: A4ScoreDocument, pageIndex: Int, targetWidth: CGFloat, scale: CGFloat) -> CGImage? {
        guard pageIndex >= 0 && pageIndex < doc.pages.count else { return nil }
        let safeScale = max(1, min(3, scale))
        let targetHeight = targetWidth * (A4PageMetrics.pageHeight / A4PageMetrics.pageWidth)
        let wPx = max(1, Int((targetWidth * safeScale).rounded()))
        let hPx = max(1, Int((targetHeight * safeScale).rounded()))
        let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        guard let cg = CGContext(
            data: nil, width: wPx, height: hPx, bitsPerComponent: 8, bytesPerRow: wPx * 4,
            space: rgbSpace, bitmapInfo: bitmapInfo
        ) else { return nil }
        cg.translateBy(x: 0, y: CGFloat(hPx))
        cg.scaleBy(x: CGFloat(wPx) / targetWidth, y: -CGFloat(hPx) / targetHeight)
        drawPage(doc.pages[pageIndex], in: doc, context: cg, targetRect: CGRect(x: 0, y: 0, width: targetWidth, height: targetHeight))
        return cg.makeImage()
    }

    static func buildSafeExportFilename(title: String, suffix: String, ext: String = "pdf") -> String {
        let forbidden = CharacterSet(charactersIn: "\\/:*?\"<>|").union(.controlCharacters)
        let cleanedTitle = title
            .components(separatedBy: forbidden)
            .joined(separator: " ")
            .split(whereSeparator: { $0.isWhitespace })
            .joined(separator: " ")
        let finalTitle = String(cleanedTitle.prefix(64)).isEmpty ? "PianoVis" : String(cleanedTitle.prefix(64))
        let cleanedSuffix = suffix
            .components(separatedBy: forbidden)
            .joined(separator: "-")
            .split(whereSeparator: { $0.isWhitespace })
            .joined(separator: "-")
        let base = cleanedSuffix.isEmpty ? finalTitle : "\(finalTitle)-\(cleanedSuffix)"
        let cleanExt = ext.trimmingCharacters(in: CharacterSet(charactersIn: "."))
        return "\(base).\(cleanExt)"
    }

    static func writeTemporaryPDF(doc: A4ScoreDocument, title: String, suffix: String) throws -> URL {
        let data = renderPDFData(doc: doc)
        let filename = buildSafeExportFilename(title: title, suffix: suffix, ext: "pdf")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
        try data.write(to: url, options: .atomic)
        return url
    }
}
