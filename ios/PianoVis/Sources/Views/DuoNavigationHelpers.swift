import SwiftUI
import UIKit

extension View {
    @ViewBuilder
    func applyHiddenNavigationBarBackground() -> some View {
        if #available(iOS 18.0, *) {
            toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        } else {
            toolbarBackground(.hidden, for: .navigationBar)
        }
    }

    @ViewBuilder
    func applyNativeVerticalToolbarBehavior() -> some View {
        if #available(iOS 27.1, *) {
            toolbarVerticalBehavior(.automatic)
        } else {
            self
        }
    }

    @ViewBuilder
    func applyClearNavigationContainer() -> some View {
        if #available(iOS 18.0, *) {
            containerBackground(.clear, for: .navigation)
        } else {
            self
        }
    }
}

extension ToolbarContent {
    @ToolbarContentBuilder
    func applyVerticalPreferredAxis() -> some ToolbarContent {
        if #available(iOS 27.1, *) {
            axisBehavior(.verticalPreferred)
        } else {
            self
        }
    }

    @ToolbarContentBuilder
    func applyHorizontalOnlyAxis() -> some ToolbarContent {
        if #available(iOS 27.1, *) {
            axisBehavior(.horizontalOnly)
        } else {
            self
        }
    }
}

struct TransparentNavigationBacking: UIViewRepresentable {
    var barTintColor: UIColor? = nil

    func makeUIView(context: Context) -> BackingView {
        let view = BackingView()
        view.barTintColor = barTintColor
        return view
    }

    func updateUIView(_ uiView: BackingView, context: Context) {
        uiView.barTintColor = barTintColor
        uiView.clearAncestors()
    }

    final class BackingView: UIView {
        var barTintColor: UIColor?

        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            backgroundColor = .clear
            isOpaque = false
        }

        required init?(coder: NSCoder) {
            fatalError("不支持从归档创建导航背景视图")
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            clearAncestors()
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            clearAncestors()
        }

        func clearAncestors() {
            var navigationView: UIView?
            var hostViews: [UIView] = []
            var responder: UIResponder? = self
            while let current = responder {
                if let controller = current as? UIViewController {
                    hostViews.append(controller.view)
                    if let navigation = controller as? UINavigationController ?? controller.navigationController {
                        navigationView = navigation.view
                        if let tint = barTintColor, navigation.navigationBar.tintColor != tint {
                            navigation.navigationBar.tintColor = tint
                        }
                        break
                    }
                }
                responder = current.next
            }

            // 只清理当前导航容器内的背景，保留演奏舞台与弹窗外层的背景。
            guard let navigationView, isDescendant(of: navigationView) else { return }
            hostViews.forEach(clearBackground)
            clearBackground(navigationView)
            var ancestor = superview
            while let view = ancestor {
                clearBackground(view)
                if view === navigationView { break }
                ancestor = view.superview
            }
        }

        private func clearBackground(_ view: UIView) {
            if view.backgroundColor != .clear { view.backgroundColor = .clear }
            if view.isOpaque { view.isOpaque = false }
        }
    }
}

struct DuoNativeToolbarIconButton: View {
    @Environment(\.pianoTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    let systemImage: String
    let accessibilityLabel: String
    var isDisabled: Bool = false
    var activeColor: Color? = nil
    let action: () -> Void

    var body: some View {
        let color = activeColor ?? theme.gold
        Button(action: action) {
            Image(systemName: systemImage)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(isDisabled || !isEnabled ? theme.textMuted.opacity(0.45) : color)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(Rectangle())
        }
        .tint(color)
        .disabled(isDisabled)
        .accessibilityLabel(accessibilityLabel)
    }
}

struct DuoNativeToolbarBackButton: View {
    let accessibilityLabel: String
    var isDisabled: Bool = false
    let action: () -> Void

    var body: some View {
        DuoNativeToolbarIconButton(
            systemImage: "chevron.left",
            accessibilityLabel: accessibilityLabel,
            isDisabled: isDisabled,
            action: action
        )
    }
}
