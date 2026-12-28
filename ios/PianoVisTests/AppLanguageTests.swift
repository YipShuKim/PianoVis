import Foundation
import XCTest
@testable import PianoVis

final class AppLanguageTests: XCTestCase {
    func testLanguageCodesAndNativeNamesMatchWeb() throws {
        XCTAssertEqual(AppLanguage.allCases.map(\.rawValue), ["zh-Hans", "zh-Hant", "en", "ja", "ko", "fr", "de", "es"])
        XCTAssertEqual(AppLanguage.allCases.map(\.nativeName), ["简体中文", "繁體中文", "English", "日本語", "한국어", "Français", "Deutsch", "Español"])
        for language in AppLanguage.allCases {
            XCTAssertEqual(AppLanguage.normalize(language.rawValue), language)
            XCTAssertEqual(language.locale.identifier, language.rawValue)
            XCTAssertEqual(try JSONDecoder().decode(AppLanguage.self, from: JSONEncoder().encode(language)), language)
        }
    }

    func testLegacyAndRegionalPreferencesNormalizeToNeutralCodes() {
        let cases: [(String, AppLanguage)] = [
            ("zh", .simplifiedChinese), ("zh-Hans", .simplifiedChinese),
            ("zh-CN", .simplifiedChinese), ("zh-SG", .simplifiedChinese),
            ("zh-Hant", .traditionalChinese), ("zh-TW", .traditionalChinese),
            ("zh-HK", .traditionalChinese), ("zh-MO", .traditionalChinese),
            ("zh-Hant-US", .traditionalChinese), (" ZH_hant_HK ", .traditionalChinese),
            ("en", .english), ("en-GB", .english), ("JA_jp", .japanese),
            ("ko-KR", .korean), ("fr-CA", .french), ("de-AT", .german), ("es-MX", .spanish)
        ]
        for (input, expected) in cases {
            XCTAssertEqual(AppLanguage.normalize(input), expected, input)
        }
        for input in [nil, "", "  ", "ru", "pt-BR", "english", "zhong"] as [String?] {
            XCTAssertNil(AppLanguage.normalize(input), input ?? "nil")
        }
    }

    func testSystemLanguageDetectionHonorsPreferenceOrder() {
        XCTAssertEqual(AppLanguage.detect(preferredLanguages: ["pt-BR", "ja-JP", "en-US"]), .japanese)
        XCTAssertEqual(AppLanguage.detect(preferredLanguages: ["zh-TW", "en"]), .traditionalChinese)
        XCTAssertEqual(AppLanguage.detect(preferredLanguages: ["fr-CA", "de"]), .french)
        XCTAssertEqual(AppLanguage.detect(preferredLanguages: ["ru-RU"]), .english)
        XCTAssertEqual(AppLanguage.detect(preferredLanguages: []), .english)
        XCTAssertEqual(AppLanguage.detect(), AppLanguage.detect(preferredLanguages: Locale.preferredLanguages))
        for language in AppLanguage.allCases {
            XCTAssertEqual(AppLanguage.detect(preferredLanguages: [language.rawValue]), language)
        }
    }

    func testBundleDeclaresAllEightLocalizations() {
        let bundle = Bundle(for: AppViewModel.self)
        XCTAssertEqual(bundle.object(forInfoDictionaryKey: "CFBundleLocalizations") as? [String],
                       AppLanguage.allCases.map(\.rawValue))
    }

    func testEveryUIKeyHasEightNonemptyTranslationsWithCleanScripts() throws {
        XCTAssertGreaterThan(AppLanguage.textKeys.count, 200)
        let han = try NSRegularExpression(pattern: "[\\u4e00-\\u9fff]")
        let flags = try NSRegularExpression(pattern: "[\\x{1f1e6}-\\x{1f1ff}]{2}")
        let traditionalForbidden = Set("钢谱练节选设隐简键响声击扫转换关乐启复随单库")
        let japaneseForbidden = Set("钢谱练节选设隐简键响击扫转换关乐启复单库")
        let forbiddenLabels = ["中国台湾", "中國台灣", "台灣地區", "中国香港", "中國香港", "中国澳门", "中國澳門", "zh-CN", "zh-TW", "zh-HK", "zh-MO"]
        for key in AppLanguage.textKeys.sorted() {
            let translations = try XCTUnwrap(AppLanguage.translations(for: key), key)
            XCTAssertEqual(Set(translations.keys), Set(AppLanguage.allCases), key)
            for language in AppLanguage.allCases {
                let value = try XCTUnwrap(translations[language], "\(language.rawValue): \(key)")
                let message = "\(language.rawValue): \(key) = \(value)"
                XCTAssertFalse(value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, message)
                let range = NSRange(value.startIndex..., in: value)
                XCTAssertNil(flags.firstMatch(in: value, range: range), message)
                for label in forbiddenLabels { XCTAssertFalse(value.contains(label), message) }
                switch language {
                case .traditionalChinese:
                    XCTAssertTrue(Set(value).isDisjoint(with: traditionalForbidden), message)
                case .japanese:
                    XCTAssertTrue(Set(value).isDisjoint(with: japaneseForbidden), message)
                case .english, .korean, .french, .german, .spanish:
                    XCTAssertNil(han.firstMatch(in: value, range: range), message)
                case .simplifiedChinese: break
                }
            }
        }
    }

    func testSharedTerminologyAndFormattersMatchWeb() {
        XCTAssertEqual(AppLanguage.japanese.text("ui.visualizer.modeWaterfall"), "ノーツ落下")
        XCTAssertEqual(AppLanguage.japanese.text("ui.common.sustainPedal"), "ダンパーペダル")
        XCTAssertEqual(AppLanguage.korean.text("ui.visualizer.velocityLabel"), "타건 세기")
        XCTAssertEqual(AppLanguage.french.text("ui.common.sustainPedal"), "Pédale forte")
        XCTAssertEqual(AppLanguage.german.text("ui.visualizer.modeWaterfall"), "Notenfall")
        XCTAssertEqual(AppLanguage.spanish.text("ui.common.sustainPedal"), "Pedal de resonancia")
        XCTAssertEqual(AppLanguage.traditionalChinese.text("ui.visualizer.clefShort"), "譜號")
        XCTAssertEqual(AppLanguage.english.text("ui.home.gradeLabel", ["grade": "5"]), "Grade 5")
        XCTAssertEqual(AppLanguage.simplifiedChinese.text("ui.home.gradeLabel", ["grade": "5"]), "5 级")
        for language in AppLanguage.allCases {
            let text = language.text("ui.visualizer.measureBeat", ["measure": "4", "beat": "2"])
            XCTAssertTrue(text.contains("4"))
            XCTAssertTrue(text.contains("2"))
            XCTAssertFalse(text.contains("{"))
        }
    }

    func testFormatParametersMatchAcrossLanguagesAndAreReplaced() throws {
        let placeholders = try NSRegularExpression(pattern: "\\{([A-Za-z][A-Za-z0-9_]*)\\}")
        func names(in text: String) -> Set<String> {
            Set(placeholders.matches(in: text, range: NSRange(text.startIndex..., in: text)).compactMap {
                Range($0.range(at: 1), in: text).map { String(text[$0]) }
            })
        }
        for key in AppLanguage.textKeys {
            let translations = try XCTUnwrap(AppLanguage.translations(for: key))
            let expected = names(in: try XCTUnwrap(translations[.english]))
            let arguments = Dictionary(uniqueKeysWithValues: expected.map { ($0, "2") })
            for language in AppLanguage.allCases {
                XCTAssertEqual(names(in: try XCTUnwrap(translations[language])), expected, "\(language.rawValue): \(key)")
                XCTAssertTrue(names(in: language.text(key, arguments)).isEmpty, "\(language.rawValue): \(key)")
            }
        }
    }
}
