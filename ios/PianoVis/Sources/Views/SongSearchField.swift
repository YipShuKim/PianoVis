import SwiftUI
import UIKit

/// Keep unconfirmed input and the insertion point in UIKit, even when the list redraws.
@MainActor
final class SongSearchInput: NSObject, ObservableObject, UITextFieldDelegate {
    @Published private(set) var hasText = false
    @Published private(set) var isEditing = false
    private weak var field: UITextField?
    private var confirmedText = ""
    private var pendingSearch: Task<Void, Never>?
    var query: Binding<String> = .constant("")

    func attach(to field: UITextField) {
        self.field = field
        confirmedText = field.text ?? ""
        field.delegate = self
        field.addTarget(self, action: #selector(edited), for: .editingChanged)
    }

    @objc private func edited(_ field: UITextField) {
        pendingSearch?.cancel()
        if hasText != field.hasText { hasText = field.hasText }
        guard field.markedTextRange == nil else { return }
        confirmedText = field.text ?? ""
        if !field.hasText {
            commit()
            return
        }
        pendingSearch = Task { [weak self] in
            do { try await Task.sleep(nanoseconds: 150_000_000) } catch { return }
            self?.commit()
        }
    }

    private func commit() {
        guard let field, field.markedTextRange == nil else { return }
        let text = field.text ?? ""
        if text != query.wrappedValue { query.wrappedValue = text }
    }

    func syncQuery(_ text: String) {
        pendingSearch?.cancel()
        guard let field else { return }
        confirmedText = text
        if field.text != text {
            field.unmarkText()
            field.text = text
        }
        if hasText != field.hasText { hasText = field.hasText }
    }

    func clear() {
        syncQuery("")
        commit()
    }

    func endEditing() {
        guard let field, field.isFirstResponder else { return }
        field.resignFirstResponder()
    }

    func textFieldDidBeginEditing(_ textField: UITextField) {
        isEditing = true
    }

    func textFieldShouldEndEditing(_ textField: UITextField) -> Bool {
        // Both scrolling and selecting a result must discard unfinished pinyin.
        if textField.markedTextRange != nil { syncQuery(confirmedText) }
        return true
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        guard textField.markedTextRange == nil else { return false }
        endEditing()
        return true
    }

    func textFieldDidEndEditing(_ textField: UITextField) {
        isEditing = false
        pendingSearch?.cancel()
        commit()
    }
}

struct SongSearchField: UIViewRepresentable {
    @Environment(\.pianoTheme) private var theme
    let input: SongSearchInput
    @Binding var query: String
    let placeholder: String
    let fontSize: CGFloat

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField()
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.returnKeyType = .search
        field.font = .systemFont(ofSize: fontSize)
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        field.text = query
        input.attach(to: field)
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        input.query = $query
        field.tintColor = UIColor(theme.goldBright)
        field.textColor = UIColor(theme.textPrimary)
        field.attributedPlaceholder = NSAttributedString(
            string: placeholder,
            attributes: [.foregroundColor: UIColor(theme.textMuted)]
        )
    }

    static func dismantleUIView(_ field: UITextField, coordinator: ()) {
        field.delegate = nil
        field.removeTarget(nil, action: nil, for: .allEvents)
    }
}
