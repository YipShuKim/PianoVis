import SwiftUI

struct PedalLyreView: View {
    @Environment(\.pianoTheme) private var theme

    let pedalActive: Bool
    let language: AppLanguage
    var compact: Bool = false
    let onManualPedalChange: (Bool) -> Void

    @State private var isPressed = false

    private var effectiveActive: Bool {
        pedalActive || isPressed
    }

    var body: some View {
        HStack(spacing: compact ? 3 : 4) {
            passivePedalSlot(label: language.text("native.pedal.unaCorda"))
            passivePedalSlot(label: language.text("native.pedal.sostenuto"))
            sustainPedalSlot
        }
        .padding(.horizontal, compact ? 5 : 6)
        .padding(.vertical, 2)
        .frame(height: compact ? 30 : 34)
        .background(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: theme.isDark
                            ? [Color(hex: 0x161410, opacity: 0.96), Color(hex: 0x09090B, opacity: 0.98)]
                            : [Color(hex: 0xF8F3E8, opacity: 0.96), Color(hex: 0xEDE5D5, opacity: 0.98)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 9, style: .continuous)
                .strokeBorder(
                    effectiveActive
                        ? (theme.isDark ? Color(hex: 0xF5C85B, opacity: 0.68) : Color(hex: 0xC69322, opacity: 0.72))
                        : (theme.isDark ? Color(hex: 0xD4AF5A, opacity: 0.28) : Color(hex: 0xB89B62, opacity: 0.36)),
                    lineWidth: effectiveActive ? 1.0 : 0.8
                )
        )
        .shadow(
            color: effectiveActive
                ? Color(hex: theme.isDark ? 0xF59E0B : 0xD4AF5A, opacity: 0.28)
                : Color.black.opacity(theme.isDark ? 0.32 : 0.08),
            radius: effectiveActive ? 8 : 3,
            x: 0,
            y: 1
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel(language.text("ui.pedalWidget.ariaLabel"))
    }

    private func passivePedalSlot(label: String) -> some View {
        VStack(spacing: 2) {
            brassLeverShape(depressed: false, glowing: false)
            Text(label)
                .font(.system(size: compact ? 8.5 : 9, weight: .semibold))
                .foregroundColor(
                    theme.isDark
                        ? Color(hex: 0xCABA8E, opacity: 0.68)
                        : Color(hex: 0x6B5A3E, opacity: 0.82)
                )
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .frame(minWidth: compact ? 24 : 28, minHeight: compact ? 24 : 28)
        .padding(.horizontal, 2)
        .opacity(theme.isDark ? 0.76 : 0.88)
        .accessibilityHidden(true)
    }

    private var sustainPedalSlot: some View {
        VStack(spacing: 2) {
            brassLeverShape(depressed: effectiveActive, glowing: effectiveActive)
            Text(language.text("native.pedal.sustain"))
                .font(.system(size: compact ? 8.5 : 9, weight: effectiveActive ? .bold : .semibold))
                .foregroundColor(
                    theme.isDark
                        ? (effectiveActive ? Color(hex: 0xFDE68A) : Color(hex: 0xEBD494, opacity: 0.92))
                        : (effectiveActive ? Color(hex: 0x8C5E08) : Color(hex: 0x564324))
                )
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
        }
        .frame(minWidth: compact ? 28 : 32, minHeight: compact ? 24 : 28)
        .padding(.horizontal, 3)
        .background(
            RoundedRectangle(cornerRadius: 6, style: .continuous)
                .fill(
                    effectiveActive
                        ? Color(hex: theme.isDark ? 0xF59E0B : 0xD4AF5A, opacity: 0.22)
                        : Color.clear
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 6, style: .continuous)
                .strokeBorder(
                    effectiveActive
                        ? Color(hex: theme.isDark ? 0xFBBF24 : 0xC69322, opacity: 0.68)
                        : Color.clear,
                    lineWidth: 0.8
                )
        )
        .contentShape(Rectangle().inset(by: -6))
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in
                    if !isPressed {
                        isPressed = true
                        HapticsManager.light()
                        onManualPedalChange(true)
                    }
                }
                .onEnded { _ in
                    if isPressed {
                        isPressed = false
                        onManualPedalChange(false)
                    }
                }
        )
        .onDisappear {
            if isPressed {
                isPressed = false
                onManualPedalChange(false)
            }
        }
        .accessibilityLabel(language.text("ui.common.sustainPedal"))
        .accessibilityAddTraits(.isButton)
    }

    private func brassLeverShape(depressed: Bool, glowing: Bool) -> some View {
        ZStack(alignment: .top) {
            // Subtle recessed felt socket lip
            RoundedRectangle(cornerRadius: 2, style: .continuous)
                .fill(glowing ? Color(hex: 0x9F2633, opacity: 0.9) : Color(hex: 0x6F1B24, opacity: 0.78))
                .frame(width: 11, height: 2.2)

            // Sculpted solid-brass spoon-tip pedal lever
            PedalSpoonShape()
                .fill(
                    LinearGradient(
                        colors: glowing
                            ? [Color(hex: 0xFFF3B0), Color(hex: 0xF5C242), Color(hex: 0x9A6B16)]
                            : [Color(hex: 0xE7C667), Color(hex: 0xC89D34), Color(hex: 0x7D5B18)],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
                .frame(width: 11, height: compact ? 10.5 : 11.5)
                .overlay(
                    PedalSpoonShape()
                        .stroke(
                            glowing ? Color(hex: 0xFFFBE6, opacity: 0.78) : Color(hex: 0x5A3E10, opacity: 0.85),
                            lineWidth: 0.65
                        )
                )
                .overlay(alignment: .top) {
                    Capsule()
                        .fill(Color(hex: 0xFFF8D2, opacity: glowing ? 0.85 : 0.55))
                        .frame(width: 6, height: 1.4)
                        .padding(.top, 1.4)
                }
                .scaleEffect(x: 1.0, y: depressed ? 0.86 : 1.0, anchor: .top)
                .offset(y: depressed ? 2.0 : 0.8)
                .shadow(
                    color: glowing
                        ? Color(hex: 0xFBBF24, opacity: theme.isDark ? 0.75 : 0.55)
                        : Color.black.opacity(theme.isDark ? 0.55 : 0.22),
                    radius: glowing ? 5 : 1.5,
                    x: 0,
                    y: 1
                )
                .animation(.spring(response: 0.12, dampingFraction: 0.78), value: depressed)
        }
        .frame(width: 13, height: compact ? 13 : 14)
    }
}

private struct PedalSpoonShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width
        let h = rect.height
        let neckInset = w * 0.16
        let spoonY = h * 0.52

        var path = Path()
        path.move(to: CGPoint(x: rect.minX + neckInset, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - neckInset, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - neckInset * 0.4, y: spoonY))
        path.addQuadCurve(
            to: CGPoint(x: rect.midX, y: rect.maxY),
            control: CGPoint(x: rect.maxX, y: rect.maxY)
        )
        path.addQuadCurve(
            to: CGPoint(x: rect.minX + neckInset * 0.4, y: spoonY),
            control: CGPoint(x: rect.minX, y: rect.maxY)
        )
        path.closeSubpath()
        return path
    }
}
