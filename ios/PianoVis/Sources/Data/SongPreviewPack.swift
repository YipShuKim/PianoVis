import Foundation

public enum SongPreviewPackError: Error, LocalizedError {
    case truncatedData
    case invalidHeader
    case invalidStringTable
    case invalidRecord(String)

    public var errorDescription: String? {
        switch self {
        case .truncatedData: return "PVSP preview pack data is truncated."
        case .invalidHeader: return "Unsupported PVSP preview pack magic or version."
        case .invalidStringTable: return "Invalid PVSP string table."
        case .invalidRecord(let songId): return "Invalid PVSP preview record for \(songId)."
        }
    }
}

private struct SongPreviewRecord: Sendable {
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
    let noteCount: Int
    let chordCount: Int
    let payloadOffset: Int
}

/// High-performance, lazy-decoding reader for PianoVis's PVSP v1 binary preview pack.
/// Index parsing takes ~2ms for all 1,355 songs; individual card note arrays decode on demand.
public final class SongPreviewPack: @unchecked Sendable {
    public static let magic: UInt32 = 0x50535650 // "PVSP" little-endian
    public static let version: UInt16 = 1
    public static let headerSize: Int = 12
    public static let recordSize: Int = 36
    public static let xMax: Float = 4095.0

    private let rawData: Data
    private let symbols: [String]
    private let recordsById: [String: SongPreviewRecord]
    private var decodedCache: [String: SongPreview] = [:]
    private let cacheLock = NSLock()

    public var count: Int {
        recordsById.count
    }

    public init(data: Data) throws {
        guard data.count >= Self.headerSize else {
            throw SongPreviewPackError.truncatedData
        }

        let parsedMagic = Self.readUInt32LE(data, at: 0)
        let parsedVersion = Self.readUInt16LE(data, at: 4)
        guard parsedMagic == Self.magic && parsedVersion == Self.version else {
            throw SongPreviewPackError.invalidHeader
        }

        let songCount = Int(Self.readUInt16LE(data, at: 6))
        let stringTableSize = Int(Self.readUInt32LE(data, at: 8))
        let recordsStart = Self.headerSize + stringTableSize
        let recordsEnd = recordsStart + songCount * Self.recordSize
        guard recordsEnd <= data.count else {
            throw SongPreviewPackError.truncatedData
        }

        let stringSlice = data.subdata(in: Self.headerSize..<recordsStart)
        guard let stringBlock = String(data: stringSlice, encoding: .utf8) else {
            throw SongPreviewPackError.invalidStringTable
        }
        let allStrings = stringBlock.split(separator: "\0", omittingEmptySubsequences: false).map(String.init)
        guard allStrings.count >= songCount else {
            throw SongPreviewPackError.invalidStringTable
        }

        let chordSymbols = Array(allStrings.dropFirst(songCount))
        var map: [String: SongPreviewRecord] = [:]
        map.reserveCapacity(songCount)

        for idx in 0..<songCount {
            let songId = allStrings[idx]
            guard !songId.isEmpty, map[songId] == nil else {
                throw SongPreviewPackError.invalidStringTable
            }

            let base = recordsStart + idx * Self.recordSize
            let startSec = Self.readFloat32LE(data, at: base)
            let endSec = Self.readFloat32LE(data, at: base + 4)
            let totalSec = Self.readFloat32LE(data, at: base + 8)
            let beatsPerMeasure = Self.readFloat32LE(data, at: base + 12)
            let startBeat = Self.readFloat32LE(data, at: base + 16)
            let endBeat = Self.readFloat32LE(data, at: base + 20)
            let pickupBeats = Self.readFloat32LE(data, at: base + 24)
            let minMidi = data[base + 28]
            let maxMidi = data[base + 29]
            let counts = Self.readUInt16LE(data, at: base + 30)
            let noteCount = Int(counts & 0x0FFF)
            let chordCount = Int(counts >> 12)
            let payloadOffset = Int(Self.readUInt32LE(data, at: base + 32))

            let payloadSize = noteCount * 4 + chordCount * 3
            guard noteCount > 0,
                  minMidi < maxMidi,
                  chordCount <= 8,
                  payloadOffset >= base + Self.recordSize,
                  payloadOffset + payloadSize <= data.count else {
                throw SongPreviewPackError.invalidRecord(songId)
            }

            map[songId] = SongPreviewRecord(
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
                noteCount: noteCount,
                chordCount: chordCount,
                payloadOffset: payloadOffset
            )
        }

        self.rawData = data
        self.symbols = chordSymbols
        self.recordsById = map
    }

    public convenience init(url: URL) throws {
        let data = try Data(contentsOf: url, options: .mappedIfSafe)
        try self.init(data: data)
    }

    public func preview(for songId: String) -> SongPreview? {
        cacheLock.lock()
        if let cached = decodedCache[songId] {
            cacheLock.unlock()
            return cached
        }
        cacheLock.unlock()

        guard let record = recordsById[songId] else {
            return nil
        }

        let decoded = decodeRecord(record)
        cacheLock.lock()
        if decodedCache.count > 256 {
            decodedCache.removeAll(keepingCapacity: true)
        }
        decodedCache[songId] = decoded
        cacheLock.unlock()
        return decoded
    }

    /// Decodes PianoVis's 4-column planar preview note buffer (4 bytes per note).
    public static func decodePlanarNotes(_ blob: Data, noteCount: Int) throws -> [PreviewNote] {
        guard noteCount >= 0 else {
            throw SongPreviewPackError.truncatedData
        }
        if noteCount == 0 {
            return []
        }
        guard blob.count >= noteCount * 4 else {
            throw SongPreviewPackError.truncatedData
        }

        var notes: [PreviewNote] = []
        notes.reserveCapacity(noteCount)

        var invalidNoteIndex: Int?
        var accumX: Int = 0
        blob.withUnsafeBytes { rawBuffer in
            guard let ptr = rawBuffer.baseAddress?.assumingMemoryBound(to: UInt8.self) else {
                return
            }
            let col0 = ptr
            let col1 = ptr.advanced(by: noteCount)
            let col2 = ptr.advanced(by: noteCount * 2)
            let col3 = ptr.advanced(by: noteCount * 3)

            for idx in 0..<noteCount {
                let deltaLow = Int(col0[idx])
                let flags = col1[idx]
                accumX += deltaLow + (Int(flags & 0x0F) << 8)
                let widthRoot = Float(col2[idx]) / 255.0
                let midi = col3[idx]
                if midi > 127 {
                    invalidNoteIndex = idx
                    return
                }
                notes.append(
                    PreviewNote(
                        xNorm: Float(accumX) / Self.xMax,
                        widthNorm: widthRoot * widthRoot,
                        midi: midi,
                        isRightHand: (flags & 16) != 0,
                        isLead: (flags & 32) != 0,
                        velocityTier: flags >> 6
                    )
                )
            }
        }

        if let invalidNoteIndex {
            throw SongPreviewPackError.invalidRecord("note-\(invalidNoteIndex)")
        }
        return notes
    }

    /// Decodes chord overlay JSON stored as `[[xByte, "Cmaj7"], ...]`.
    public static func decodeChordsJSON(_ jsonString: String) -> [(Float, String)] {
        let trimmed = jsonString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let data = trimmed.data(using: .utf8),
              let rawArray = try? JSONSerialization.jsonObject(with: data) as? [[Any]] else {
            return []
        }

        var chords: [(Float, String)] = []
        chords.reserveCapacity(rawArray.count)
        for pair in rawArray {
            guard pair.count >= 2,
                  let number = pair[0] as? NSNumber,
                  CFGetTypeID(number) != CFBooleanGetTypeID(),
                  let symbol = pair[1] as? String,
                  !symbol.isEmpty,
                  !symbol.contains("\0") else {
                continue
            }
            let xByte = number.doubleValue
            guard xByte.isFinite, xByte >= 0, xByte <= 255 else {
                continue
            }
            chords.append((Float(xByte) / 255.0, symbol))
        }
        return chords
    }

    private func decodeRecord(_ record: SongPreviewRecord) -> SongPreview {
        let noteCount = record.noteCount
        let offset = record.payloadOffset
        let notesSlice = rawData[offset..<(offset + noteCount * 4)]
        let notes = (try? Self.decodePlanarNotes(notesSlice, noteCount: noteCount)) ?? []

        var chords: [(Float, String)] = []
        if record.chordCount > 0 {
            chords.reserveCapacity(record.chordCount)
            var pos = offset + noteCount * 4
            for _ in 0..<record.chordCount {
                let xNorm = Float(rawData[pos]) / 255.0
                let symIdx = Int(Self.readUInt16LE(rawData, at: pos + 1))
                if symIdx < symbols.count, !symbols[symIdx].isEmpty {
                    chords.append((xNorm, symbols[symIdx]))
                }
                pos += 3
            }
        }

        return SongPreview(
            songId: record.songId,
            startSec: record.startSec,
            endSec: record.endSec,
            totalSec: record.totalSec,
            beatsPerMeasure: record.beatsPerMeasure,
            startBeat: record.startBeat,
            endBeat: record.endBeat,
            pickupBeats: record.pickupBeats,
            minMidi: record.minMidi,
            maxMidi: record.maxMidi,
            notes: notes,
            chords: chords
        )
    }

    private static func readUInt16LE(_ data: Data, at offset: Int) -> UInt16 {
        UInt16(data[offset]) | (UInt16(data[offset + 1]) << 8)
    }

    private static func readUInt32LE(_ data: Data, at offset: Int) -> UInt32 {
        UInt32(data[offset])
            | (UInt32(data[offset + 1]) << 8)
            | (UInt32(data[offset + 2]) << 16)
            | (UInt32(data[offset + 3]) << 24)
    }

    private static func readFloat32LE(_ data: Data, at offset: Int) -> Float {
        Float(bitPattern: readUInt32LE(data, at: offset))
    }
}
