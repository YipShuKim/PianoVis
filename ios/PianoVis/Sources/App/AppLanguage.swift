import Foundation

/// Region-neutral language identifiers shared by the app and the web catalog.
public enum AppLanguage: String, Codable, CaseIterable, Identifiable, Sendable {
    case simplifiedChinese = "zh-Hans"
    case traditionalChinese = "zh-Hant"
    case english = "en"
    case japanese = "ja"
    case korean = "ko"
    case french = "fr"
    case german = "de"
    case spanish = "es"

    public var id: String { rawValue }
    public var locale: Locale { Locale(identifier: rawValue) }
    public var isChinese: Bool { self == .simplifiedChinese || self == .traditionalChinese }

    public var nativeName: String {
        switch self {
        case .simplifiedChinese: return "简体中文"
        case .traditionalChinese: return "繁體中文"
        case .english: return "English"
        case .japanese: return "日本語"
        case .korean: return "한국어"
        case .french: return "Français"
        case .german: return "Deutsch"
        case .spanish: return "Español"
        }
    }

    public static func normalize(_ raw: String?) -> AppLanguage? {
        guard let raw else { return nil }
        let subtags = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased().replacingOccurrences(of: "_", with: "-")
            .split(separator: "-")
        guard let primary = subtags.first else { return nil }
        if primary == "zh" {
            return subtags.dropFirst().contains { ["hant", "tw", "hk", "mo"].contains($0) }
                ? .traditionalChinese : .simplifiedChinese
        }
        return AppLanguage(rawValue: String(primary))
    }

    public static func detect(preferredLanguages: [String] = Locale.preferredLanguages) -> AppLanguage {
        preferredLanguages.compactMap(normalize).first ?? .english
    }

    public func text(_ key: String, _ arguments: [String: String] = [:]) -> String {
        let lookupKey = key == "ui.home.playCountBadge" && arguments["count"] == "1" ? key + ".one" : key
        guard let translations = Self.translations(for: lookupKey), let template = translations[self] else {
            assertionFailure("Missing translation: \(rawValue) / \(lookupKey)")
            return Self.translations(for: lookupKey)?[.english] ?? lookupKey
        }
        return arguments.reduce(template) { result, item in
            result.replacingOccurrences(of: "{\(item.key)}", with: item.value)
        }
    }

    static var textKeys: Set<String> {
        Set(WebStrings.values.keys).union(NativeStrings.values.keys)
            .union(StateStrings.values.keys).union(MusicStrings.values.keys)
    }

    static func translations(for key: String) -> [AppLanguage: String]? {
        WebStrings.values[key] ?? NativeStrings.values[key] ?? StateStrings.values[key] ?? MusicStrings.values[key]
    }
}
