import CryptoKit
import Foundation

public struct StoredPreviewNotePayload: Codable, Sendable {
    public let xNorm: Float
    public let widthNorm: Float
    public let midi: UInt8
    public let isRightHand: Bool
    public let isLead: Bool
    public let velocityTier: UInt8
}

public struct StoredSongPreviewPayload: Codable, Sendable {
    public let songId: String
    public let startSec: Float
    public let endSec: Float
    public let totalSec: Float
    public let beatsPerMeasure: Float
    public let startBeat: Float
    public let endBeat: Float
    public let pickupBeats: Float
    public let minMidi: UInt8
    public let maxMidi: UInt8
    public let notes: [StoredPreviewNotePayload]

    init(from preview: SongPreview) {
        songId = preview.songId
        startSec = preview.startSec
        endSec = preview.endSec
        totalSec = preview.totalSec
        beatsPerMeasure = preview.beatsPerMeasure
        startBeat = preview.startBeat
        endBeat = preview.endBeat
        pickupBeats = preview.pickupBeats
        minMidi = preview.minMidi
        maxMidi = preview.maxMidi
        notes = preview.notes.map {
            StoredPreviewNotePayload(
                xNorm: $0.xNorm,
                widthNorm: $0.widthNorm,
                midi: $0.midi,
                isRightHand: $0.isRightHand,
                isLead: $0.isLead,
                velocityTier: $0.velocityTier
            )
        }
    }

    func toSongPreview() -> SongPreview {
        SongPreview(
            songId: songId,
            startSec: startSec,
            endSec: endSec,
            totalSec: totalSec,
            beatsPerMeasure: beatsPerMeasure,
            startBeat: startBeat,
            endBeat: endBeat,
            pickupBeats: pickupBeats,
            minMidi: minMidi,
            maxMidi: maxMidi,
            notes: notes.map {
                PreviewNote(
                    xNorm: $0.xNorm,
                    widthNorm: $0.widthNorm,
                    midi: $0.midi,
                    isRightHand: $0.isRightHand,
                    isLead: $0.isLead,
                    velocityTier: $0.velocityTier
                )
            },
            chords: []
        )
    }
}

public final class ImportedSongStore: @unchecked Sendable {
    public static let shared = ImportedSongStore()
    public static let idPrefix = "local-midi-"

    private let lock = NSLock()
    private let directoryURL: URL
    private let indexURL: URL
    private var cachedEntries: [SongCatalogEntry] = []
    private var cachedPreviews: [String: SongPreview] = [:]
    private var didLoad = false

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        directoryURL = base.appendingPathComponent("ImportedMIDI", isDirectory: true)
        indexURL = directoryURL.appendingPathComponent("index.json")
        try? FileManager.default.createDirectory(at: directoryURL, withIntermediateDirectories: true)
    }

    public static func isImportedSongId(_ id: String) -> Bool {
        id.hasPrefix(idPrefix)
    }

    public func loadEntries() -> [SongCatalogEntry] {
        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        return cachedEntries
    }

    public func allSongIds() -> Set<String> {
        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        return Set(cachedEntries.map(\.id))
    }

    public func save(_ parsed: ParsedMidiImport) throws {
        try FileManager.default.createDirectory(at: directoryURL, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        let scoreData = try encoder.encode(parsed.score)
        try scoreData.write(to: scoreURL(for: parsed.entry.id), options: .atomic)

        let previewData = try encoder.encode(StoredSongPreviewPayload(from: parsed.preview))
        try previewData.write(to: previewURL(for: parsed.entry.id), options: .atomic)

        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        cachedEntries.removeAll { $0.id == parsed.entry.id }
        cachedEntries.insert(parsed.entry, at: 0)
        cachedPreviews[parsed.entry.id] = parsed.preview
        if let indexData = try? encoder.encode(cachedEntries) {
            try? indexData.write(to: indexURL, options: .atomic)
        }
    }

    public func exportPackage(id: String) -> CloudMidiPackage? {
        lock.lock()
        loadIfNeededLocked()
        let entry = cachedEntries.first(where: { $0.id == id })
        lock.unlock()
        guard let entry else { return nil }

        guard let scoreData = try? Data(contentsOf: scoreURL(for: id)),
              let score = try? JSONDecoder().decode(SongScore.self, from: scoreData),
              let previewData = try? Data(contentsOf: previewURL(for: id)),
              let preview = try? JSONDecoder().decode(StoredSongPreviewPayload.self, from: previewData) else {
            return nil
        }

        let attrs = try? FileManager.default.attributesOfItem(atPath: scoreURL(for: id).path)
        let mtime = (attrs?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? Date().timeIntervalSince1970
        let hash = SHA256.hash(data: scoreData).map { String(format: "%02x", $0) }.joined()

        return CloudMidiPackage(
            schemaVersion: 1,
            id: id,
            updatedAtMs: Int64((mtime * 1000.0).rounded()),
            contentHash: hash,
            entry: entry,
            score: score,
            preview: preview
        )
    }

    public func saveFromCloud(_ package: CloudMidiPackage) throws {
        try FileManager.default.createDirectory(at: directoryURL, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        let scoreData = try encoder.encode(package.score)
        try scoreData.write(to: scoreURL(for: package.id), options: .atomic)

        let previewData = try encoder.encode(package.preview)
        try previewData.write(to: previewURL(for: package.id), options: .atomic)

        let restoredDate = Date(timeIntervalSince1970: Double(package.updatedAtMs) / 1000.0)
        try? FileManager.default.setAttributes([.modificationDate: restoredDate], ofItemAtPath: scoreURL(for: package.id).path)

        let preview = package.preview.toSongPreview()
        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        cachedEntries.removeAll { $0.id == package.id }
        cachedEntries.insert(package.entry, at: 0)
        cachedPreviews[package.id] = preview
        if let indexData = try? encoder.encode(cachedEntries) {
            try? indexData.write(to: indexURL, options: .atomic)
        }
    }

    public func deleteFromCloud(id: String) {
        delete(id: id)
    }

    public func loadScore(id: String) throws -> SongScore {
        let data = try Data(contentsOf: scoreURL(for: id))
        return try JSONDecoder().decode(SongScore.self, from: data)
    }

    public func preview(for songId: String) -> SongPreview? {
        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        if let cached = cachedPreviews[songId] {
            return cached
        }
        guard let data = try? Data(contentsOf: previewURL(for: songId)),
              let stored = try? JSONDecoder().decode(StoredSongPreviewPayload.self, from: data) else {
            return nil
        }
        let preview = stored.toSongPreview()
        cachedPreviews[songId] = preview
        return preview
    }

    public func delete(id: String) {
        try? FileManager.default.removeItem(at: scoreURL(for: id))
        try? FileManager.default.removeItem(at: previewURL(for: id))

        lock.lock()
        defer { lock.unlock() }
        loadIfNeededLocked()
        cachedEntries.removeAll { $0.id == id }
        cachedPreviews.removeValue(forKey: id)
        if let indexData = try? JSONEncoder().encode(cachedEntries) {
            try? indexData.write(to: indexURL, options: .atomic)
        }
    }

    private func loadIfNeededLocked() {
        guard !didLoad else { return }
        didLoad = true
        guard let data = try? Data(contentsOf: indexURL),
              let entries = try? JSONDecoder().decode([SongCatalogEntry].self, from: data) else {
            cachedEntries = []
            return
        }
        cachedEntries = entries
    }

    private func scoreURL(for id: String) -> URL {
        directoryURL.appendingPathComponent("\(id).score.json")
    }

    private func previewURL(for id: String) -> URL {
        directoryURL.appendingPathComponent("\(id).preview.json")
    }
}
