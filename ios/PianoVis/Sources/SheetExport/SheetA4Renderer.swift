import CoreGraphics
import CoreText
import Foundation
import UIKit

enum SheetA4Renderer {
    /// ISO 216 A4 portrait dimensions in PDF points (72 pt/in).
    static let pdfPageRect = CGRect(x: 0, y: 0, width: 595.28, height: 841.89)

    // MARK: - Shared Vector Paths (Arpeggio, Ties & SMuFL Quarter Rest Sampler)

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
        BravuraSmuflGlyphs.path(for: .restQuarter).applyWithBlock { elemPtr in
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

    static let pedalFont = CTFontCreateWithName("Georgia-BoldItalic" as CFString, 11.5, nil)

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

    @discardableResult
    private static func drawText(
        _ text: String,
        x: CGFloat,
        baselineY: CGFloat,
        font: CTFont,
        color: CGColor,
        align: TextAlign = .left,
        in cg: CGContext
    ) -> CGFloat {
        guard !text.isEmpty else { return 0 }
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
        return width
    }

    private static func drawAccidental(_ symbol: String, x: CGFloat, y: CGFloat, in cg: CGContext) {
        BravuraSmuflGlyphs.drawAccidental(symbol, at: CGPoint(x: x, y: y), scale: 0.82, color: ink11, in: cg)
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
            let metaFont = makeFont(size: 10.5, serif: false, weight: .semibold)
            var metaX = A4PageMetrics.marginX
            var text = ""
            for ch in tb.metaLine {
                guard ch == "♩" || ch == "♪" else { text.append(ch); continue }
                metaX += drawText(text, x: metaX, baselineY: metaY, font: metaFont, color: ink3A, in: cg)
                text = ""
                let note: SmuflGlyph = ch == "♩" ? .metNoteQuarterUp : .metNote8thUp
                BravuraSmuflGlyphs.draw(note, at: CGPoint(x: metaX, y: metaY - 1.5),
                                        scaleX: 0.3, scaleY: 0.3, color: ink3A, in: cg)
                metaX += BravuraSmuflGlyphs.metrics(for: note).adv * 0.3
            }
            drawText(text, x: metaX, baselineY: metaY, font: metaFont, color: ink3A, in: cg)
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
        let badgeLineGap: CGFloat = doc.noteBadgeMode == .jianpu ? 9.8 : (doc.noteBadgeMode == .finger ? A4PageMetrics.fingerLineGap : 9.0)
        let badgeFont = doc.noteBadgeMode == .finger
            ? A4PageMetrics.fingerFont
            : makeFont(size: badgeFontSize, serif: false, weight: .bold)

        // Grand brace (Bravura SMuFL) + left barline
        BravuraSmuflGlyphs.drawGrandBrace(rightX: -3.5, topY: sys.trebleTopY, bottomY: sys.bassBottomY, color: ink11, in: cg)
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

        // Treble & Bass clefs (Bravura SMuFL anchored directly on G4 / F3 lines)
        BravuraSmuflGlyphs.draw(.gClef, at: CGPoint(x: sys.clefX + 3, y: sys.trebleTopY + 30), color: ink11, in: cg)
        BravuraSmuflGlyphs.draw(.fClef, at: CGPoint(x: sys.clefX + 3, y: sys.bassTopY + 10), color: ink11, in: cg)

        // Key signature (Bravura SMuFL)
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

        // Initial time signature (Bravura SMuFL digits)
        if sys.showInitialTimeSig {
            let tx = sys.initialTimeSigX
            BravuraSmuflGlyphs.drawTimeSignature(sys.initialTimeSig.numerator, centerX: tx, centerY: sys.trebleTopY + BravuraSmuflGlyphs.timeSigNumOffsetY, scale: BravuraSmuflGlyphs.timeSigInitialScale, color: ink11, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(sys.initialTimeSig.denominator, centerX: tx, centerY: sys.trebleTopY + BravuraSmuflGlyphs.timeSigDenOffsetY, scale: BravuraSmuflGlyphs.timeSigInitialScale, color: ink11, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(sys.initialTimeSig.numerator, centerX: tx, centerY: sys.bassTopY + BravuraSmuflGlyphs.timeSigNumOffsetY, scale: BravuraSmuflGlyphs.timeSigInitialScale, color: ink11, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(sys.initialTimeSig.denominator, centerX: tx, centerY: sys.bassTopY + BravuraSmuflGlyphs.timeSigDenOffsetY, scale: BravuraSmuflGlyphs.timeSigInitialScale, color: ink11, in: cg)
        }

        // Barlines, italic editorial measure numbers, inline time signatures
        let barNumFont = makeFont(size: 10.5, serif: true, weight: .semibold, italic: true)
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
                BravuraSmuflGlyphs.drawTimeSignature(ts.numerator, centerX: sx, centerY: sys.trebleTopY + BravuraSmuflGlyphs.timeSigNumOffsetY, scale: BravuraSmuflGlyphs.timeSigInlineScale, color: ink11, in: cg)
                BravuraSmuflGlyphs.drawTimeSignature(ts.denominator, centerX: sx, centerY: sys.trebleTopY + BravuraSmuflGlyphs.timeSigDenOffsetY, scale: BravuraSmuflGlyphs.timeSigInlineScale, color: ink11, in: cg)
                BravuraSmuflGlyphs.drawTimeSignature(ts.numerator, centerX: sx, centerY: sys.bassTopY + BravuraSmuflGlyphs.timeSigNumOffsetY, scale: BravuraSmuflGlyphs.timeSigInlineScale, color: ink11, in: cg)
                BravuraSmuflGlyphs.drawTimeSignature(ts.denominator, centerX: sx, centerY: sys.bassTopY + BravuraSmuflGlyphs.timeSigDenOffsetY, scale: BravuraSmuflGlyphs.timeSigInlineScale, color: ink11, in: cg)
            }
        }

        // Chord symbols (pure borderless editorial text with ♯/♭)
        for s in sys.chordSymbols {
            drawText(ChordSymbolDetector.formatDisplay(s.symbol), x: s.x, baselineY: s.y + s.fontSize * 0.35, font: makeFont(size: s.fontSize, serif: false, weight: .bold), color: ink11, align: .center, in: cg)
        }

        // Dynamics (Bravura SMuFL) with crisp white knockout halo
        for d in sys.dynamics {
            if let text = d.displayText {
                drawText(text, x: d.x, baselineY: d.y, font: makeFont(size: 13.5, serif: true, weight: .bold, italic: true),
                         color: ink11, align: .center, in: cg)
                continue
            }
            BravuraSmuflGlyphs.draw(BravuraSmuflGlyphs.dynamicGlyph(d.marking), at: CGPoint(x: d.x, y: d.y),
                                    scaleX: 0.62, scaleY: 0.62, centerX: true, color: ink11,
                                    haloColor: whiteColor, haloWidth: 4.8, in: cg)
        }

        // Sustain pedals (italic bold serif Ped.)
        if !sys.pedals.isEmpty {
            cg.setStrokeColor(ink22)
            cg.setLineWidth(1.05)
            cg.setLineJoin(.miter)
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
                    drawText("Ped.", x: p.x1 + 1, baselineY: p.y + 1.5, font: pedalFont, color: ink22, align: .left, in: cg)
                }
                if p.x2 > lineStart + 1 {
                    let bracket = CGMutablePath()
                    BravuraSmuflGlyphs.addPedalBracket(to: bracket, start: lineStart, end: p.x2,
                                                       baseline: p.y + 2, hookHeight: p.hasReleaseHook ? 7 : 0)
                    cg.addPath(bracket)
                    cg.strokePath()
                } else if p.hasReleaseHook {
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

        // Rests (Bravura SMuFL)
        for r in sys.rests {
            switch r.kind {
            case .whole:
                BravuraSmuflGlyphs.draw(.restWhole, at: CGPoint(x: r.x, y: r.y - 10), centerX: true, color: ink11, in: cg)
            case .half:
                BravuraSmuflGlyphs.draw(.restHalf, at: CGPoint(x: r.x, y: r.y), centerX: true, color: ink11, in: cg)
            case .quarter:
                BravuraSmuflGlyphs.draw(.restQuarter, at: CGPoint(x: r.x, y: r.y), centerX: true, color: ink11, in: cg)
            case .eighth:
                BravuraSmuflGlyphs.draw(.rest8th, at: CGPoint(x: r.x, y: r.y), centerX: true, color: ink11, in: cg)
            case .sixteenth:
                BravuraSmuflGlyphs.draw(.rest16th, at: CGPoint(x: r.x, y: r.y), centerX: true, color: ink11, in: cg)
            }
            if r.hasDot {
                BravuraSmuflGlyphs.draw(.augmentationDot, at: CGPoint(x: r.x + 9.2, y: r.y - 4.5), scaleX: 0.95, scaleY: 0.95, centerX: true, color: ink11, in: cg)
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

        // Beams (vertical-edged parallelograms matching stem width) + tuplet '3' labels (Bravura SMuFL)
        cg.setFillColor(ink11)
        func fillBeam(_ seg: A4BeamSegment, thickness: CGFloat) {
            cg.addPath(BravuraSmuflGlyphs.beamPolygonPath(
                x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2,
                thickness: thickness, halfStem: 0.625, stub: seg.stub
            ))
            cg.fillPath()
        }
        for b in sys.beams {
            fillBeam(b.primary, thickness: PianoBeam.primary)
            for sec in b.secondary { fillBeam(sec, thickness: PianoBeam.secondary) }
            for tert in b.tertiary { fillBeam(tert, thickness: PianoBeam.tertiary) }
            if let lbl = b.tupletLabel {
                BravuraSmuflGlyphs.draw(.tuplet3, at: CGPoint(x: lbl.x, y: lbl.y), scaleX: 0.68, scaleY: 0.68,
                                        centerX: true, color: ink11, in: cg)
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
                let isUp = c.stemDir == -1
                let flagGlyph: SmuflGlyph
                if c.flags >= 3 {
                    flagGlyph = isUp ? .flag32ndUp : .flag32ndDown
                } else if c.flags == 2 {
                    flagGlyph = isUp ? .flag16thUp : .flag16thDown
                } else {
                    flagGlyph = isUp ? .flag8thUp : .flag8thDown
                }
                BravuraSmuflGlyphs.draw(flagGlyph, at: CGPoint(x: c.stemX - 0.6, y: c.stemTipY), color: ink11, in: cg)
            }
            if c.isRolled, let arpX = c.arpeggioX, c.segments.count >= 2 {
                let ys = c.segments.map(\.y)
                BravuraSmuflGlyphs.drawArpeggio(x: arpX, top: ys.min() ?? 0, bottom: ys.max() ?? 0, color: ink11, in: cg)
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
                let headGlyph: SmuflGlyph = c.isHollow ? (c.hasStem ? .noteheadHalf : .noteheadWhole) : .noteheadBlack
                let headScale: CGFloat = headGlyph == .noteheadWhole ? 0.92 : 1.0
                BravuraSmuflGlyphs.draw(headGlyph, at: CGPoint(x: nx, y: ny), scaleX: headScale, scaleY: headScale, centerX: true, color: ink11, in: cg)
            }
            if !c.dots.isEmpty {
                for dot in c.dots {
                    BravuraSmuflGlyphs.draw(.augmentationDot, at: CGPoint(x: dot.x, y: dot.y), scaleX: 0.95, scaleY: 0.95, centerX: true, color: ink11, in: cg)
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
                let baseY = c.hand == .right
                    ? c.badgeAnchorY - CGFloat(c.badgeLines.count - 1) * badgeLineGap
                    : c.badgeAnchorY
                if isShiftFinger {
                    let digitCenterOffset = CTFontGetCapHeight(badgeFont) * 0.5
                    let topCenterY = baseY - digitCenterOffset
                    let botCenterY = baseY + CGFloat(c.badgeLines.count - 1) * badgeLineGap - digitCenterOffset
                    cg.setFillColor(shiftFill)
                    cg.setStrokeColor(shiftStroke)
                    cg.setLineWidth(1.15)
                    if c.badgeLines.count == 1 && c.badgeLines[0].count <= 1 {
                        let circle = CGRect(x: c.x - 7.2, y: topCenterY - 7.2, width: 14.4, height: 14.4)
                        cg.fillEllipse(in: circle)
                        cg.strokeEllipse(in: circle)
                    } else {
                        let capR: CGFloat = 6.6
                        let capH = (botCenterY - topCenterY) + capR * 2
                        let rect = CGRect(x: c.x - capR, y: topCenterY - capR, width: capR * 2, height: capH)
                        let pill = CGPath(roundedRect: rect, cornerWidth: capR, cornerHeight: capR, transform: nil)
                        cg.addPath(pill)
                        cg.drawPath(using: .fillStroke)
                    }
                }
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
