import SwiftUI

struct PianoTheme {
    let isDark: Bool

    // Backgrounds
    let background: Color
    let backgroundElevated: Color
    let surface: Color
    let surfaceStrong: Color
    let surfaceHover: Color
    let cardBackground: Color

    // Borders
    let borderHairline: Color
    let borderSubtle: Color
    let borderGold: Color

    // Text
    let textPrimary: Color
    let textSecondary: Color
    let textMuted: Color

    // Accents
    let gold: Color
    let goldBright: Color
    let goldSoft: Color
    let rightHand: Color
    let rightHandBright: Color
    let rightHandSoft: Color
    let leftHand: Color
    let leftHandBright: Color
    let leftHandSoft: Color
    let emerald: Color
    let rose: Color

    // Sheet music paper
    let paperBackground: Color
    let paperEdge: Color
    let ink: Color
    let inkMuted: Color

    // Gradients
    var pageGradient: LinearGradient {
        if isDark {
            return LinearGradient(
                colors: [
                    Color(hex: 0x090C13),
                    Color(hex: 0x080A0F),
                    Color(hex: 0x07090D),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
        } else {
            return LinearGradient(
                colors: [
                    Color(hex: 0xFBF8F1),
                    Color(hex: 0xF4EFE4),
                    Color(hex: 0xECE5D6),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
        }
    }

    var colorScheme: ColorScheme {
        isDark ? .dark : .light
    }

    // 实色按钮上始终使用深色文字，浅色主题也保留亮金底。
    static var selectionGradient: LinearGradient {
        LinearGradient(colors: [dark.goldBright, dark.gold], startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    static let dark = PianoTheme(
        isDark: true,
        background: Color(hex: 0x080A0F),
        backgroundElevated: Color(hex: 0x121621),
        surface: Color(red: 13 / 255, green: 16 / 255, blue: 24 / 255, opacity: 0.78),
        surfaceStrong: Color(red: 11 / 255, green: 14 / 255, blue: 21 / 255, opacity: 0.94),
        surfaceHover: Color(white: 1.0, opacity: 0.08),
        cardBackground: Color(hex: 0x10141F),
        borderHairline: Color(white: 1.0, opacity: 0.10),
        borderSubtle: Color(white: 1.0, opacity: 0.06),
        borderGold: Color(hex: 0xD4AF5A, opacity: 0.40),
        textPrimary: Color(hex: 0xF6F2E9),
        textSecondary: Color(hex: 0xD5CFC3),
        textMuted: Color(hex: 0x8F98A8),
        gold: Color(hex: 0xD4AF5A),
        goldBright: Color(hex: 0xF5C85B),
        goldSoft: Color(hex: 0xD4AF5A, opacity: 0.15),
        rightHand: Color(hex: 0xF59E0B),
        rightHandBright: Color(hex: 0xFCD34D),
        rightHandSoft: Color(hex: 0xF59E0B, opacity: 0.16),
        leftHand: Color(hex: 0x38BDF8),
        leftHandBright: Color(hex: 0x7DD3FC),
        leftHandSoft: Color(hex: 0x38BDF8, opacity: 0.16),
        emerald: Color(hex: 0x34D399),
        rose: Color(hex: 0xFB7185),
        paperBackground: Color(hex: 0xF8F4EB),
        paperEdge: Color(hex: 0xE9E1CF),
        ink: Color(hex: 0x1C1D22),
        inkMuted: Color(hex: 0x5A5D68)
    )

    static let light = PianoTheme(
        isDark: false,
        background: Color(hex: 0xF6F1E7),
        backgroundElevated: Color(hex: 0xFFFFFF),
        surface: Color(red: 252 / 255, green: 249 / 255, blue: 242 / 255, opacity: 0.86),
        surfaceStrong: Color(red: 255 / 255, green: 252 / 255, blue: 246 / 255, opacity: 0.96),
        surfaceHover: Color(hex: 0x1C1A16, opacity: 0.06),
        cardBackground: Color(hex: 0xFFFDF8),
        borderHairline: Color(hex: 0x2A2318, opacity: 0.11),
        borderSubtle: Color(hex: 0x2A2318, opacity: 0.06),
        borderGold: Color(hex: 0xB88E2F, opacity: 0.44),
        textPrimary: Color(hex: 0x1B1813),
        textSecondary: Color(hex: 0x4A4338),
        textMuted: Color(hex: 0x665D50),
        gold: Color(hex: 0x805813),
        goldBright: Color(hex: 0x714905),
        goldSoft: Color(hex: 0xB08629, opacity: 0.13),
        rightHand: Color(hex: 0xD97706),
        rightHandBright: Color(hex: 0x893D04),
        rightHandSoft: Color(hex: 0xD97706, opacity: 0.14),
        leftHand: Color(hex: 0x0284C7),
        leftHandBright: Color(hex: 0x005682),
        leftHandSoft: Color(hex: 0x0284C7, opacity: 0.14),
        emerald: Color(hex: 0x006447),
        rose: Color(hex: 0xB9133B),
        paperBackground: Color(hex: 0xFBF8F1),
        paperEdge: Color(hex: 0xE4DBC8),
        ink: Color(hex: 0x1C1D22),
        inkMuted: Color(hex: 0x5A5D68)
    )

    static func forDarkMode(_ isDark: Bool) -> PianoTheme {
        isDark ? .dark : .light
    }
}

private struct PianoThemeKey: EnvironmentKey {
    static let defaultValue: PianoTheme = .dark
}

extension EnvironmentValues {
    var pianoTheme: PianoTheme {
        get { self[PianoThemeKey.self] }
        set { self[PianoThemeKey.self] = newValue }
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1.0) {
        let r = Double((hex >> 16) & 0xFF) / 255.0
        let g = Double((hex >> 8) & 0xFF) / 255.0
        let b = Double(hex & 0xFF) / 255.0
        self.init(red: r, green: g, blue: b, opacity: opacity)
    }

    init(hexString: String, fallback: Color = Color(hex: 0xD4AF5A)) {
        let trimmed = hexString.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var value: UInt64 = 0
        guard Scanner(string: trimmed).scanHexInt64(&value) else {
            self = fallback
            return
        }
        switch trimmed.count {
        case 6:
            self.init(hex: UInt32(value))
        case 8:
            let r = Double((value >> 24) & 0xFF) / 255.0
            let g = Double((value >> 16) & 0xFF) / 255.0
            let b = Double((value >> 8) & 0xFF) / 255.0
            let a = Double(value & 0xFF) / 255.0
            self.init(red: r, green: g, blue: b, opacity: a)
        default:
            self = fallback
        }
    }
}

enum PianoFont {
    static func display(_ size: CGFloat, weight: Font.Weight = .bold) -> Font {
        .system(size: size, weight: weight, design: .serif)
    }

    static func body(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        .system(size: size, weight: weight, design: .default)
    }

    static func mono(_ size: CGFloat, weight: Font.Weight = .medium) -> Font {
        .system(size: size, weight: weight, design: .monospaced)
    }
}

struct GlassCardModifier: ViewModifier {
    let theme: PianoTheme
    var cornerRadius: CGFloat = 16
    var goldBorder: Bool = false

    func body(content: Content) -> some View {
        content
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(.ultraThinMaterial)
                    .overlay(
                        RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                            .fill(theme.surface)
                    )
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .strokeBorder(goldBorder ? theme.borderGold : theme.borderHairline, lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(theme.isDark ? 0.36 : 0.08), radius: 14, x: 0, y: 6)
    }
}

struct GlassCapsuleModifier: ViewModifier {
    let theme: PianoTheme
    var active: Bool = false

    func body(content: Content) -> some View {
        content
            .background(
                Capsule()
                    .fill(.ultraThinMaterial)
                    .overlay(
                        Capsule()
                            .fill(active ? theme.goldSoft : theme.surface)
                    )
            )
            .overlay(
                Capsule()
                    .strokeBorder(active ? theme.borderGold : theme.borderHairline, lineWidth: 1)
            )
    }
}

extension View {
    func glassCard(theme: PianoTheme, cornerRadius: CGFloat = 16, goldBorder: Bool = false) -> some View {
        modifier(GlassCardModifier(theme: theme, cornerRadius: cornerRadius, goldBorder: goldBorder))
    }

    func glassCapsule(theme: PianoTheme, active: Bool = false) -> some View {
        modifier(GlassCapsuleModifier(theme: theme, active: active))
    }
}
