import Foundation

private struct StoredPreviewNote: Codable {
    let xNorm: Float
    let widthNorm: Float
    let midi: UInt8
    let isRightHand: Bool
    let isLead: Bool
    let velocityTier: UInt8
}

private struct StoredSongPreview: Codable {
    let songId: String
    let startSec: Float
    let endSec: Float
    let totalSec: Float
    let beatsPerMeasure: Float
    let startBeat: Float
    let endBeat: Float
    let pickupBeats: Float
    let minMidi: UInt8
    let maxMidi: UInt8
    let notes: [StoredPreviewNote]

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
            StoredPreviewNote(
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

    public func save(_ parsed: ParsedMidiImport) throws {
        try FileManager.default.createDirectory(at: directoryURL, withIntermediateDirectories: true)
        let encoder = JSONEncoder()
        let scoreData = try encoder.encode(parsed.score)
        try scoreData.write(to: scoreURL(for: parsed.entry.id), options: .atomic)

        let previewData = try encoder.encode(StoredSongPreview(from: parsed.preview))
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
              let stored = try? JSONDecoder().decode(StoredSongPreview.self, from: data) else {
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
