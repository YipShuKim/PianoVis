import Foundation
import XCTest
@testable import PianoVis

final class ICloudSyncManagerTests: XCTestCase {
    private static let deviceIdDefaultsKey = "pianovis.icloud.deviceId"
    private static let syncExternalLibraryDefaultsKey = "pianovis.icloud.syncExternalLibrary"

    private var savedDeviceId: Any?
    private var savedSyncExternalLibrary: Any?

    override func setUp() {
        super.setUp()
        let defaults = UserDefaults.standard
        savedDeviceId = defaults.object(forKey: Self.deviceIdDefaultsKey)
        savedSyncExternalLibrary = defaults.object(forKey: Self.syncExternalLibraryDefaultsKey)
    }

    override func tearDown() {
        let defaults = UserDefaults.standard
        if let savedDeviceId {
            defaults.set(savedDeviceId, forKey: Self.deviceIdDefaultsKey)
        } else {
            defaults.removeObject(forKey: Self.deviceIdDefaultsKey)
        }
        if let savedSyncExternalLibrary {
            defaults.set(savedSyncExternalLibrary, forKey: Self.syncExternalLibraryDefaultsKey)
        } else {
            defaults.removeObject(forKey: Self.syncExternalLibraryDefaultsKey)
        }
        super.tearDown()
    }

    // MARK: - 1. Container Identifier

    func testContainerIdentifierMatchesAppEntitlement() {
        XCTAssertEqual(ICloudSyncManager.containerIdentifier, "iCloud.com.ypw.pianovis")
    }

    // MARK: - 2. iCloud Stub Filename Decoding

    func testICloudStubFilenameDecoding() {
        XCTAssertEqual(
            ICloudSyncManager.logicalFileNameFromICloudStub(".pianovis-full.sqlite.icloud"),
            "pianovis-full.sqlite"
        )
        XCTAssertEqual(
            ICloudSyncManager.logicalFileNameFromICloudStub(".my-library.pianodb.icloud"),
            "my-library.pianodb"
        )
        XCTAssertEqual(
            ICloudSyncManager.logicalFileNameFromICloudStub(".abc.pvmidi.json.icloud"),
            "abc.pvmidi.json"
        )
        XCTAssertEqual(
            ICloudSyncManager.logicalFileNameFromICloudStub("library-state.json.icloud"),
            "library-state.json"
        )

        // Non-stub or malformed names must return nil
        XCTAssertNil(ICloudSyncManager.logicalFileNameFromICloudStub("pianovis-full.sqlite"))
        XCTAssertNil(ICloudSyncManager.logicalFileNameFromICloudStub("my-song.mid"))
        XCTAssertNil(ICloudSyncManager.logicalFileNameFromICloudStub(".icloud"))
        XCTAssertNil(ICloudSyncManager.logicalFileNameFromICloudStub("..icloud"))
        XCTAssertNil(ICloudSyncManager.logicalFileNameFromICloudStub(""))
    }

    // MARK: - 3. Managed & System Filename Filtering

    func testManagedAndSystemFilenameFiltering() {
        // System and internal managed files must be skipped
        XCTAssertTrue(ICloudSyncManager.shouldSkipDroppedFileName("library-state.json"))
        XCTAssertTrue(ICloudSyncManager.shouldSkipDroppedFileName("pianovis-library-abc123.sqlite"))
        XCTAssertTrue(ICloudSyncManager.shouldSkipDroppedFileName(".DS_Store"))
        XCTAssertTrue(ICloudSyncManager.shouldSkipDroppedFileName(".tmp-xyz"))
        XCTAssertTrue(ICloudSyncManager.shouldSkipDroppedFileName(""))

        // User-dropped libraries and MIDI files must be accepted
        XCTAssertFalse(ICloudSyncManager.shouldSkipDroppedFileName("pianovis-full.sqlite"))
        XCTAssertFalse(ICloudSyncManager.shouldSkipDroppedFileName("my-song.mid"))
        XCTAssertFalse(ICloudSyncManager.shouldSkipDroppedFileName("chopin-nocturne.midi"))
        XCTAssertFalse(ICloudSyncManager.shouldSkipDroppedFileName("custom-pack.pianodb"))
        XCTAssertFalse(ICloudSyncManager.shouldSkipDroppedFileName("pianovis-library-v2026.12.25.8.pianodb"))
    }

    // MARK: - 4. CloudLibraryState JSON Codable Round-Trip

    func testCloudLibraryStateCodableRoundTrip() throws {
        let externalState = CloudLibraryState(
            schemaVersion: 1,
            mode: "external",
            revision: 7,
            updatedAtMs: 1_798_012_345_678,
            deviceId: "DEVICE-TEST-001",
            fileName: "pianovis-library-abcdef012345.sqlite",
            contentDigest: "abcdef0123456789abcdef0123456789",
            songCount: 1355,
            edition: "full",
            version: "v2026.12.23.0",
            sourceURL: "https://piano.example.org/library/pianovis-full.sqlite"
        )

        let encoder = JSONEncoder()
        let decoder = JSONDecoder()

        let externalData = try encoder.encode(externalState)
        let decodedExternal = try decoder.decode(CloudLibraryState.self, from: externalData)
        XCTAssertEqual(decodedExternal, externalState)

        let builtInState = CloudLibraryState(
            schemaVersion: 1,
            mode: "builtin",
            revision: 8,
            updatedAtMs: 1_798_012_999_000,
            deviceId: "DEVICE-TEST-002",
            fileName: nil,
            contentDigest: "1cc370ff01b3aa48",
            songCount: 986,
            edition: "public-domain",
            version: "v2026.12.23.21",
            sourceURL: nil
        )

        let builtInData = try encoder.encode(builtInState)
        let decodedBuiltIn = try decoder.decode(CloudLibraryState.self, from: builtInData)
        XCTAssertEqual(decodedBuiltIn, builtInState)
    }

    // MARK: - 5. CloudMidiPackage JSON Codable Round-Trip

    func testCloudMidiPackageCodableRoundTrip() throws {
        let entry = SongCatalogEntry(
            id: "local-midi-testpkg001",
            slug: "local-midi-testpkg001",
            titleZh: "云同步测试曲",
            titleEn: "Cloud Sync Test Piece",
            composer: "本地导入",
            composerEn: "Local MIDI",
            artistZh: "本地导入",
            category: .modern,
            difficulty: 4,
            difficultyLabel: "4 级",
            bpm: 112,
            tempoMarking: "Moderato",
            timeSignature: TimeSignature(numerator: 3, denominator: 4),
            timeSignatureChanges: nil,
            keySignature: KeySignature(tonic: "G", mode: "major", sharps: 1, labelZh: "G 大调 (1♯)", labelEn: "G Major (1♯)"),
            pickupBeats: 0,
            totalBeats: 12,
            noteCount: 3,
            description: "用于校验云端 MIDI 包序列化。",
            descriptionEn: "Verifies cloud MIDI package serialization.",
            techniqueFocus: ["本地 MIDI"],
            techniqueFocusEn: ["Local MIDI"],
            accentColor: "#60a5fa",
            scoreFile: "imported/local-midi-testpkg001.json",
            popularityRank: 0,
            popularityScore: 0,
            names: SongNames(popular: ["Cloud Sync Test Piece"], officialZh: "云同步测试曲", officialEn: "Cloud Sync Test Piece", original: "test.mid"),
            year: nil,
            eraOrStyle: "本地导入 MIDI",
            eraOrStyleEn: "Imported MIDI",
            detailedIntro: "云同步测试曲谱。",
            detailedIntroEn: "Cloud sync test piece.",
            practiceTips: nil,
            practiceTipsEn: nil
        )
        let score = SongScore(
            notes: [
                NoteEvent(id: "m1", midi: 67, startBeat: 0, durationBeats: 1, velocity: 0.72, hand: .right, finger: 2),
                NoteEvent(id: "m2", midi: 71, startBeat: 1, durationBeats: 1, velocity: 0.80, hand: .right, finger: 4),
                NoteEvent(id: "m3", midi: 55, startBeat: 0, durationBeats: 3, velocity: 0.62, hand: .left, finger: 5),
            ],
            pedalEvents: [PedalEvent(startBeat: 0, endBeat: 3)],
            dynamics: [DynamicEvent(beat: 0, marking: .mf)],
            totalBeats: 12,
            pickupBeats: 0,
            timeSignatureChanges: nil
        )
        let preview = SongPreview(
            songId: entry.id,
            startSec: 0,
            endSec: 6.4,
            totalSec: 6.4,
            beatsPerMeasure: 3,
            startBeat: 0,
            endBeat: 12,
            pickupBeats: 0,
            minMidi: 55,
            maxMidi: 71,
            notes: [
                PreviewNote(xNorm: 0.0, widthNorm: 0.08, midi: 67, isRightHand: true, isLead: true, velocityTier: 2),
                PreviewNote(xNorm: 0.08, widthNorm: 0.08, midi: 71, isRightHand: true, isLead: true, velocityTier: 3),
                PreviewNote(xNorm: 0.0, widthNorm: 0.25, midi: 55, isRightHand: false, isLead: false, velocityTier: 2),
            ],
            chords: []
        )

        let original = CloudMidiPackage(
            schemaVersion: 1,
            id: entry.id,
            updatedAtMs: 1_798_020_000_000,
            contentHash: "0123456789abcdef0123456789abcdef",
            entry: entry,
            score: score,
            preview: StoredSongPreviewPayload(from: preview)
        )

        let data = try JSONEncoder().encode(original)
        let decoded = try JSONDecoder().decode(CloudMidiPackage.self, from: data)

        XCTAssertEqual(decoded.schemaVersion, original.schemaVersion)
        XCTAssertEqual(decoded.id, original.id)
        XCTAssertEqual(decoded.updatedAtMs, original.updatedAtMs)
        XCTAssertEqual(decoded.contentHash, original.contentHash)
        XCTAssertEqual(decoded.entry, original.entry)
        XCTAssertEqual(decoded.score.notes, original.score.notes)
        XCTAssertEqual(decoded.score.pedalEvents, original.score.pedalEvents)
        XCTAssertEqual(decoded.score.totalBeats, original.score.totalBeats)
        XCTAssertEqual(decoded.preview.songId, original.preview.songId)
        XCTAssertEqual(decoded.preview.notes.count, 3)

        let restoredPreview = decoded.preview.toSongPreview()
        XCTAssertEqual(restoredPreview.songId, entry.id)
        XCTAssertEqual(restoredPreview.minMidi, 55)
        XCTAssertEqual(restoredPreview.maxMidi, 71)
        XCTAssertEqual(restoredPreview.notes.count, 3)
    }

    // MARK: - 6. CloudPreferencesSnapshot, ICloudSyncCallbacks & State Equality

    func testCloudPreferencesSnapshotAndCallbacksInitialization() {
        var customSettings = VisualizerSettings.defaultSettings
        customSettings.tempoScale = 0.85
        customSettings.metronomeEnabled = true
        customSettings.cameraPreset = .performer

        let snapshot = CloudPreferencesSnapshot(
            settings: customSettings,
            settingsUpdatedAtMs: 1001,
            language: .english,
            langUpdatedAtMs: 1002,
            isDarkTheme: false,
            themeUpdatedAtMs: 1003,
            playCounts: ["twinkle-variations": 5, "la-campanella": 2]
        )

        XCTAssertEqual(snapshot.settings, customSettings)
        XCTAssertEqual(snapshot.settingsUpdatedAtMs, 1001)
        XCTAssertEqual(snapshot.language, .english)
        XCTAssertEqual(snapshot.langUpdatedAtMs, 1002)
        XCTAssertEqual(snapshot.isDarkTheme, false)
        XCTAssertEqual(snapshot.themeUpdatedAtMs, 1003)
        XCTAssertEqual(snapshot.playCounts["twinkle-variations"], 5)
        XCTAssertEqual(snapshot.playCounts["la-campanella"], 2)

        final class FlagBox: @unchecked Sendable {
            var stateCount = 0
            var externalCount = 0
            var builtInCount = 0
            var midiCount = 0
            var prefsCount = 0
            var manualCount = 0
            var demoLogs: [String] = []
        }
        let box = FlagBox()

        let callbacks = ICloudSyncCallbacks(
            onStateChanged: { _, _, _ in box.stateCount += 1 },
            onExternalLibrarySynced: { _ in box.externalCount += 1 },
            onBuiltInLibrarySynced: { box.builtInCount += 1 },
            onImportedMidiChanged: { box.midiCount += 1 },
            onPreferencesMerged: { _ in box.prefsCount += 1 },
            onManualSyncCompleted: { _, _ in box.manualCount += 1 },
            onDemoLog: { line in box.demoLogs.append(line) }
        )

        let now = Date()
        callbacks.onStateChanged(.synced(now), true, now)
        callbacks.onExternalLibrarySynced(
            LibraryImportResult(
                appliedMode: .replace,
                packNameZh: "测试曲库",
                packNameEn: "Test Library",
                addedCount: 10,
                updatedCount: 0,
                skippedDuplicateCount: 0,
                totalSongCount: 10
            )
        )
        callbacks.onBuiltInLibrarySynced()
        callbacks.onImportedMidiChanged()
        callbacks.onPreferencesMerged(snapshot)
        callbacks.onManualSyncCompleted(LocalizedMessage("state.cloud.current", ["time": "12:00:00"]), false)
        callbacks.onDemoLog("action=test status=ok")

        XCTAssertEqual(box.stateCount, 1)
        XCTAssertEqual(box.externalCount, 1)
        XCTAssertEqual(box.builtInCount, 1)
        XCTAssertEqual(box.midiCount, 1)
        XCTAssertEqual(box.prefsCount, 1)
        XCTAssertEqual(box.manualCount, 1)
        XCTAssertEqual(box.demoLogs, ["action=test status=ok"])

        // Verify default trailing closures compile and run without crashing
        let minimalCallbacks = ICloudSyncCallbacks(
            onStateChanged: { _, _, _ in },
            onExternalLibrarySynced: { _ in },
            onBuiltInLibrarySynced: {},
            onImportedMidiChanged: {},
            onPreferencesMerged: { _ in }
        )
        minimalCallbacks.onManualSyncCompleted(LocalizedMessage("state.cloud.current", ["time": "12:00:00"]), false)
        minimalCallbacks.onDemoLog("ignored")

        // Verify ICloudSyncState Equatable behavior
        XCTAssertEqual(ICloudSyncState.unavailable, ICloudSyncState.unavailable)
        XCTAssertEqual(ICloudSyncState.idle, ICloudSyncState.idle)
        XCTAssertEqual(ICloudSyncState.synced(now), ICloudSyncState.synced(now))
        XCTAssertEqual(ICloudSyncState.error(LocalizedMessage("state.cloud.failed")), ICloudSyncState.error(LocalizedMessage("state.cloud.failed")))
        XCTAssertNotEqual(ICloudSyncState.idle, ICloudSyncState.unavailable)
    }

    func testAllLanguagePreferencesRoundTripUsingStandardCodes() throws {
        for language in AppLanguage.allCases {
            let preference = CloudLanguagePreference(language: language, updatedAtMs: 1234)
            let data = try JSONEncoder().encode(preference)
            let json = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
            XCTAssertEqual(json["value"] as? String, language.rawValue)
            XCTAssertEqual(try JSONDecoder().decode(CloudLanguagePreference.self, from: data), preference)
            let secondDevice = ICloudSyncManager.mergeLanguagePreference(localLanguage: "en", localUpdatedAtMs: 100,
                                                                        remoteData: data)
            XCTAssertEqual(secondDevice.language, language)
            XCTAssertEqual(secondDevice.updatedAtMs, 1234)
            let returnData = try JSONEncoder().encode(secondDevice)
            let firstDevice = ICloudSyncManager.mergeLanguagePreference(localLanguage: language.rawValue,
                                                                       localUpdatedAtMs: 1200, remoteData: returnData)
            XCTAssertEqual(firstDevice, preference)
        }
    }

    func testLegacyLanguageEnvelopesAreMigratedWithoutChangingTimestamps() throws {
        for (raw, expected) in [("false", AppLanguage.simplifiedChinese), ("true", .english),
                                ("\"zh\"", .simplifiedChinese), ("\"zh-Hant\"", .traditionalChinese)] {
            let data = Data("{\"value\":\(raw),\"updatedAtMs\":3456}".utf8)
            let preference = try JSONDecoder().decode(CloudLanguagePreference.self, from: data)
            XCTAssertEqual(preference.language, expected)
            XCTAssertEqual(preference.updatedAtMs, 3456)
            let encoded = try JSONEncoder().encode(preference)
            let json = try XCTUnwrap(JSONSerialization.jsonObject(with: encoded) as? [String: Any])
            XCTAssertEqual(json["value"] as? String, expected.rawValue)
            XCTAssertEqual(json["updatedAtMs"] as? Int, 3456)
        }
    }

    func testNewerLocalLanguageWinsAndInvalidCloudLanguageDoesNotResetPreference() throws {
        let remote = CloudLanguagePreference(language: .english, updatedAtMs: 200)
        let merged = ICloudSyncManager.mergeLanguagePreference(localLanguage: "ja", localUpdatedAtMs: 300,
                                                              remoteData: try JSONEncoder().encode(remote))
        XCTAssertEqual(merged, CloudLanguagePreference(language: .japanese, updatedAtMs: 300))
        let invalid = Data("{\"value\":\"unknown\",\"updatedAtMs\":999}".utf8)
        XCTAssertEqual(ICloudSyncManager.mergeLanguagePreference(localLanguage: "zh", localUpdatedAtMs: 300,
                                                                 remoteData: invalid).language, .simplifiedChinese)
        XCTAssertThrowsError(try JSONDecoder().decode(CloudLanguagePreference.self, from: invalid))
    }

    @MainActor
    func testAppViewModelMigratesLegacyDefaultsAndPersistsAllLanguages() throws {
        let suite = "pianovis.tests.language.\(UUID())"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        defaults.set("zh", forKey: "pianovis.lang.v1")
        let model = AppViewModel(defaults: defaults)
        XCTAssertEqual(model.language, .simplifiedChinese)
        XCTAssertEqual(defaults.string(forKey: "pianovis.lang.v1"), "zh-Hans")
        for language in AppLanguage.allCases {
            model.setLanguage(language)
            XCTAssertEqual(model.language, language)
            XCTAssertEqual(defaults.string(forKey: "pianovis.lang.v1"), language.rawValue)
        }
        model.closeVisualizer()
    }

    @MainActor
    func testFirstLaunchDetectsSystemLanguagesAndStatusRefreshesImmediately() throws {
        let suite = "pianovis.tests.first-language.\(UUID())"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let model = AppViewModel(defaults: defaults)
        XCTAssertEqual(model.language, AppLanguage.detect(preferredLanguages: Locale.preferredLanguages))
        let error = LocalizedMessage("state.error.importMidi")
        model.reportError(error)
        for language in AppLanguage.allCases {
            model.setLanguage(language)
            XCTAssertEqual(model.loadError, error.text(language: language))
        }
        model.loadError = nil
        model.setLanguage(.english)
        XCTAssertNil(model.loadError)
        model.closeVisualizer()
    }

    @MainActor
    func testDelayedCloudSnapshotCannotUndoANewerLanguageChoice() throws {
        let suite = "pianovis.tests.language-conflict.\(UUID())"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        defaults.set("fr", forKey: "pianovis.lang.v1")
        defaults.set(500, forKey: "pianovis.lang.updatedAtMs.v1")
        let model = AppViewModel(defaults: defaults)
        model.applyCloudLanguage(.japanese, updatedAtMs: 400)
        XCTAssertEqual(model.language, .french)
        XCTAssertEqual(defaults.string(forKey: "pianovis.lang.v1"), "fr")
        model.applyCloudLanguage(.traditionalChinese, updatedAtMs: 600)
        XCTAssertEqual(model.language, .traditionalChinese)
        XCTAssertEqual(defaults.string(forKey: "pianovis.lang.v1"), "zh-Hant")
        XCTAssertEqual(defaults.integer(forKey: "pianovis.lang.updatedAtMs.v1"), 600)
        model.closeVisualizer()
    }

    func testStatusMessageArgumentsAreLocalizedWhenRendered() {
        let message = LocalizedMessage("state.error.loadScore", localizedArguments: [
            "title": [.japanese: "月の光", .english: "Clair de lune", .simplifiedChinese: "月光"]
        ])
        XCTAssertEqual(message.text(language: .japanese), "楽譜を読み込めませんでした：月の光")
        XCTAssertTrue(message.text(language: .french).contains("Clair de lune"))
        XCTAssertFalse(message.text(language: .french).contains("月光"))
    }

    // MARK: - 7. Device ID & Sync Preference Default

    func testCurrentDeviceIdIsStableAndSyncExternalDefaultsTrue() {
        let defaults = UserDefaults.standard
        defaults.removeObject(forKey: Self.deviceIdDefaultsKey)
        defaults.removeObject(forKey: Self.syncExternalLibraryDefaultsKey)

        let firstId = ICloudSyncManager.shared.currentDeviceId()
        let secondId = ICloudSyncManager.shared.currentDeviceId()
        XCTAssertFalse(firstId.isEmpty)
        XCTAssertEqual(firstId, secondId)
        XCTAssertNotNil(UUID(uuidString: firstId))

        XCTAssertTrue(ICloudSyncManager.shared.isSyncExternalLibraryEnabled)
    }
}
