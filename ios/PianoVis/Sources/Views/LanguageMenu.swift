import SwiftUI

/// A fixed-size trigger keeps every supported language within compact toolbars.
struct LanguageMenu: View {
    @Environment(\.pianoTheme) private var theme
    @ObservedObject var appVM: AppViewModel
    var size: CGFloat = 30

    var body: some View {
        Menu {
            ForEach(AppLanguage.allCases) { choice in
                Button {
                    appVM.setLanguage(choice)
                } label: {
                    if choice == appVM.language {
                        Label(choice.nativeName, systemImage: "checkmark")
                    } else {
                        Text(choice.nativeName)
                    }
                }
                .accessibilityIdentifier("languageOption.\(choice.rawValue)")
            }
        } label: {
            Image(systemName: "globe")
                .font(.system(size: size >= 34 ? 15 : 13, weight: .semibold))
                .foregroundColor(theme.textSecondary)
                .frame(width: size, height: size)
                .background(
                    RoundedRectangle(cornerRadius: size >= 34 ? 9 : 8, style: .continuous)
                        .fill(theme.surfaceHover.opacity(0.75))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: size >= 34 ? 9 : 8, style: .continuous)
                        .strokeBorder(theme.borderHairline, lineWidth: 0.8)
                )
        }
        .buttonStyle(.plain)
        .frame(width: size, height: size)
        .accessibilityLabel(appVM.language.text("ui.common.languageMenuAria"))
        .accessibilityValue(appVM.language.nativeName)
        .accessibilityIdentifier("languageMenu")
    }
}
