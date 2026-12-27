import Foundation

public enum MidiParseError: Error, LocalizedError {
    case invalidHeader
    case unsupportedFormat(Int)
    case smpteNotSupported
    case truncatedData
    case noPlayableNotes

    public var errorDescription: String? {
        switch self {
        case .invalidHeader:
            return "Invalid MIDI header (missing MThd)."
        case .unsupportedFormat(let format):
            return "Unsupported MIDI format: \(format)."
        case .smpteNotSupported:
            return "SMPTE timecode MIDI files are not supported."
        case .truncatedData:
            return "MIDI file data is truncated or corrupted."
        case .noPlayableNotes:
            return "No playable piano notes found in this MIDI file."
        }
    }
}

public struct ParsedMidiImport: Sendable {
    public let entry: SongCatalogEntry
    public let score: SongScore
    public let preview: SongPreview
}

public enum MidiFileParser {
    private struct TempoEvent {
        let tick: Int
        let usPerQuarter: Int
    }

    private struct TimeSigEvent {
        let tick: Int
        let numerator: Int
        let denominator: Int
    }

    private struct KeySigEvent {
        let tick: Int
        let sharps: Int
        let isMinor: Bool
    }

    private struct RawNote {
        let trackIndex: Int
        let channel: Int
        let midi: Int
        let startTick: Int
        let endTick: Int
        let velocity: Int
    }

    private static func pianoPitch(_ pitch: Int) -> Int {
        var midi = pitch
        while midi < 21 { midi += 12 }
        while midi > 108 { midi -= 12 }
        return midi
    }

    private struct ActiveNoteStart {
        let startTick: Int
        let velocity: Int
    }

    private struct RawPedalSegment {
        let startTick: Int
        let endTick: Int
    }

    private struct KeyLabelInfo {
        let tonic: String
        let zh: String
        let en: String
    }

    private static let majorKeys: [Int: KeyLabelInfo] = [
        -7: KeyLabelInfo(tonic: "Cb", zh: "C♭ 大调 (7♭)", en: "C♭ Major (7♭)"),
        -6: KeyLabelInfo(tonic: "Gb", zh: "G♭ 大调 (6♭)", en: "G♭ Major (6♭)"),
        -5: KeyLabelInfo(tonic: "Db", zh: "D♭ 大调 (5♭)", en: "D♭ Major (5♭)"),
        -4: KeyLabelInfo(tonic: "Ab", zh: "A♭ 大调 (4♭)", en: "A♭ Major (4♭)"),
        -3: KeyLabelInfo(tonic: "Eb", zh: "E♭ 大调 (3♭)", en: "E♭ Major (3♭)"),
        -2: KeyLabelInfo(tonic: "Bb", zh: "B♭ 大调 (2♭)", en: "B♭ Major (2♭)"),
        -1: KeyLabelInfo(tonic: "F", zh: "F 大调 (1♭)", en: "F Major (1♭)"),
        0: KeyLabelInfo(tonic: "C", zh: "C 大调", en: "C Major"),
        1: KeyLabelInfo(tonic: "G", zh: "G 大调 (1♯)", en: "G Major (1♯)"),
        2: KeyLabelInfo(tonic: "D", zh: "D 大调 (2♯)", en: "D Major (2♯)"),
        3: KeyLabelInfo(tonic: "A", zh: "A 大调 (3♯)", en: "A Major (3♯)"),
        4: KeyLabelInfo(tonic: "E", zh: "E 大调 (4♯)", en: "E Major (4♯)"),
        5: KeyLabelInfo(tonic: "B", zh: "B 大调 (5♯)", en: "B Major (5♯)"),
        6: KeyLabelInfo(tonic: "F#", zh: "F♯ 大调 (6♯)", en: "F♯ Major (6♯)"),
        7: KeyLabelInfo(tonic: "C#", zh: "C♯ 大调 (7♯)", en: "C♯ Major (7♯)")
    ]

    private static let minorKeys: [Int: KeyLabelInfo] = [
        -7: KeyLabelInfo(tonic: "Ab", zh: "a♭ 小调 (7♭)", en: "A♭ Minor (7♭)"),
        -6: KeyLabelInfo(tonic: "Eb", zh: "e♭ 小调 (6♭)", en: "E♭ Minor (6♭)"),
        -5: KeyLabelInfo(tonic: "Bb", zh: "b♭ 小调 (5♭)", en: "B♭ Minor (5♭)"),
        -4: KeyLabelInfo(tonic: "F", zh: "f 小调 (4♭)", en: "F Minor (4♭)"),
        -3: KeyLabelInfo(tonic: "C", zh: "c 小调 (3♭)", en: "C Minor (3♭)"),
        -2: KeyLabelInfo(tonic: "G", zh: "g 小调 (2♭)", en: "G Minor (2♭)"),
        -1: KeyLabelInfo(tonic: "D", zh: "d 小调 (1♭)", en: "D Minor (1♭)"),
        0: KeyLabelInfo(tonic: "A", zh: "a 小调", en: "A Minor"),
        1: KeyLabelInfo(tonic: "E", zh: "e 小调 (1♯)", en: "E Minor (1♯)"),
        2: KeyLabelInfo(tonic: "B", zh: "b 小调 (2♯)", en: "B Minor (2♯)"),
        3: KeyLabelInfo(tonic: "F#", zh: "f♯ 小调 (3♯)", en: "F♯ Minor (3♯)"),
        4: KeyLabelInfo(tonic: "C#", zh: "c♯ 小调 (4♯)", en: "C♯ Minor (4♯)"),
        5: KeyLabelInfo(tonic: "G#", zh: "g♯ 小调 (5♯)", en: "G♯ Minor (5♯)"),
        6: KeyLabelInfo(tonic: "D#", zh: "d♯ 小调 (6♯)", en: "D♯ Minor (6♯)"),
        7: KeyLabelInfo(tonic: "A#", zh: "a♯ 小调 (7♯)", en: "A♯ Minor (7♯)")
    ]

    private static let ksMajorProfile: [Double] = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
    private static let ksMinorProfile: [Double] = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
    private static let pitchClassToSharpsMajor: [Int] = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5]
    private static let pitchClassToSharpsMinor: [Int] = [-3, 4, -1, -6, 1, -4, 3, -2, 5, 0, -5, 2]
    private static let accentPalette: [String] = ["#f5c85b", "#60a5fa", "#a78bfa", "#34d399", "#fb7185", "#f59e0b"]

    public static func parse(data: Data, fileName: String) throws -> ParsedMidiImport {
        let bytes = [UInt8](data)
        guard bytes.count >= 14 else {
            throw MidiParseError.invalidHeader
        }
        guard bytes[0] == 0x4D, bytes[1] == 0x54, bytes[2] == 0x68, bytes[3] == 0x64 else {
            throw MidiParseError.invalidHeader
        }

        let headerLen = Int(readUInt32BE(bytes, at: 4))
        let format = Int(readUInt16BE(bytes, at: 8))
        let trackCount = Int(readUInt16BE(bytes, at: 10))
        let division = readUInt16BE(bytes, at: 12)

        guard format == 0 || format == 1 || format == 2 else {
            throw MidiParseError.unsupportedFormat(format)
        }
        if (division & 0x8000) != 0 {
            throw MidiParseError.smpteNotSupported
        }
        let ppq = max(1, Int(division & 0x7FFF))

        var tempoEvents: [TempoEvent] = []
        var timeSigEvents: [TimeSigEvent] = []
        var keySigEvents: [KeySigEvent] = []
        var rawNotes: [RawNote] = []
        var pedalSegments: [RawPedalSegment] = []

        var offset = 8 + headerLen
        for trackIndex in 0..<trackCount {
            guard offset + 8 <= bytes.count else { break }
            let isMTrk = bytes[offset] == 0x4D && bytes[offset + 1] == 0x54 && bytes[offset + 2] == 0x72 && bytes[offset + 3] == 0x6B
            let chunkLen = Int(readUInt32BE(bytes, at: offset + 4))
            offset += 8
            let chunkEnd = min(bytes.count, offset + chunkLen)
            if !isMTrk {
                offset = chunkEnd
                continue
            }

            var pos = offset
            var absTick = 0
            var runningStatus: UInt8 = 0
            var activeNotes: [Int: [ActiveNoteStart]] = [:]
            var pedalStartByChannel: [Int: Int] = [:]

            while pos < chunkEnd {
                guard let delta = readVLQ(bytes, from: pos, end: chunkEnd) else { break }
                absTick += delta.value
                pos = delta.next
                if pos >= chunkEnd { break }

                var status = bytes[pos]
                if status < 0x80 {
                    if runningStatus == 0 { break }
                    status = runningStatus
                } else {
                    pos += 1
                    if status < 0xF0 {
                        runningStatus = status
                    }
                }

                if status == 0xFF {
                    guard pos < chunkEnd else { break }
                    let metaType = bytes[pos]
                    pos += 1
                    guard let lenInfo = readVLQ(bytes, from: pos, end: chunkEnd) else { break }
                    let dataStart = lenInfo.next
                    let dataEnd = min(chunkEnd, dataStart + lenInfo.value)
                    if metaType == 0x51 && dataEnd - dataStart >= 3 {
                        let us = (Int(bytes[dataStart]) << 16) | (Int(bytes[dataStart + 1]) << 8) | Int(bytes[dataStart + 2])
                        if us > 0 {
                            tempoEvents.append(TempoEvent(tick: absTick, usPerQuarter: us))
                        }
                    } else if metaType == 0x58 && dataEnd - dataStart >= 2 {
                        let numerator = max(1, Int(bytes[dataStart]))
                        let denPow = min(5, Int(bytes[dataStart + 1]))
                        timeSigEvents.append(TimeSigEvent(tick: absTick, numerator: numerator, denominator: 1 << denPow))
                    } else if metaType == 0x59 && dataEnd - dataStart >= 2 {
                        let rawSf = Int(bytes[dataStart])
                        let sf = rawSf > 127 ? rawSf - 256 : rawSf
                        let isMinor = bytes[dataStart + 1] == 1
                        keySigEvents.append(KeySigEvent(tick: absTick, sharps: max(-7, min(7, sf)), isMinor: isMinor))
                    } else if metaType == 0x2F {
                        pos = dataEnd
                        break
                    }
                    pos = dataEnd
                    continue
                }

                if status == 0xF0 || status == 0xF7 {
                    guard let lenInfo = readVLQ(bytes, from: pos, end: chunkEnd) else { break }
                    pos = min(chunkEnd, lenInfo.next + lenInfo.value)
                    continue
                }

                let command = status & 0xF0
                let channel = Int(status & 0x0F)

                if command == 0x80 || command == 0x90 {
                    guard pos + 1 < chunkEnd else { break }
                    let midi = Int(bytes[pos])
                    let velocity = Int(bytes[pos + 1])
                    pos += 2
                    if channel == 9 { continue }

                    let key = (channel << 8) | midi
                    if command == 0x90 && velocity > 0 {
                        activeNotes[key, default: []].append(ActiveNoteStart(startTick: absTick, velocity: velocity))
                    } else if var stack = activeNotes[key], !stack.isEmpty {
                        let started = stack.removeFirst()
                        activeNotes[key] = stack
                        if absTick > started.startTick {
                            rawNotes.append(
                                RawNote(
                                    trackIndex: trackIndex,
                                    channel: channel,
                                    midi: pianoPitch(midi),
                                    startTick: started.startTick,
                                    endTick: absTick,
                                    velocity: started.velocity
                                )
                            )
                        }
                    }
                } else if command == 0xB0 {
                    guard pos + 1 < chunkEnd else { break }
                    let controller = Int(bytes[pos])
                    let value = Int(bytes[pos + 1])
                    pos += 2
                    if controller == 64 {
                        if value >= 64 {
                            if pedalStartByChannel[channel] == nil {
                                pedalStartByChannel[channel] = absTick
                            }
                        } else if let start = pedalStartByChannel.removeValue(forKey: channel), absTick > start {
                            pedalSegments.append(RawPedalSegment(startTick: start, endTick: absTick))
                        }
                    }
                } else if command == 0xC0 || command == 0xD0 {
                    pos = min(chunkEnd, pos + 1)
                } else if command == 0xA0 || command == 0xE0 {
                    pos = min(chunkEnd, pos + 2)
                } else {
                    pos = min(chunkEnd, pos + 1)
                }
            }

            for start in pedalStartByChannel.values where absTick > start {
                pedalSegments.append(RawPedalSegment(startTick: start, endTick: absTick))
            }
            // Only a complete track can supply an implicit note end.
            guard offset + chunkLen <= bytes.count else { break }
            for (key, stack) in activeNotes {
                let midi = key & 0xFF
                let ch = (key >> 8) & 0x0F
                for started in stack {
                    rawNotes.append(
                        RawNote(
                            trackIndex: trackIndex,
                            channel: ch,
                            midi: pianoPitch(midi),
                            startTick: started.startTick,
                            endTick: max(absTick, started.startTick + (ppq + 1) / 2),
                            velocity: started.velocity
                        )
                    )
                }
            }

            offset = chunkEnd
        }

        guard !rawNotes.isEmpty else {
            throw MidiParseError.noPlayableNotes
        }

        tempoEvents.sort { $0.tick < $1.tick }
        timeSigEvents.sort { $0.tick < $1.tick }
        keySigEvents.sort { $0.tick < $1.tick }

        let initialUsPerQuarter = tempoEvents.first?.usPerQuarter ?? 500_000
        let bpm = max(30.0, min(260.0, (60_000_000.0 / Double(initialUsPerQuarter)).rounded()))
        let firstTs = timeSigEvents.first
        let timeSignature = TimeSignature(
            numerator: firstTs?.numerator ?? 4,
            denominator: firstTs?.denominator ?? 4
        )
        let beatsPerMeasure = Double(timeSignature.numerator) * (4.0 / Double(timeSignature.denominator))

        let minStartTick = rawNotes.map(\.startTick).min() ?? 0
        let minStartBeat = Double(minStartTick) / Double(ppq)
        let trimMeasures = floor(max(0.0, minStartBeat) / beatsPerMeasure)
        let trimTicks = Int((trimMeasures * beatsPerMeasure * Double(ppq)).rounded())

        let tracks = Dictionary(grouping: rawNotes, by: \.trackIndex)
        var trackHands: [Int: Hand] = [:]
        if format == 1 && tracks.count == 2 {
            let ids = tracks.keys.sorted()
            let means = ids.map { id -> Double in
                let items = tracks[id]!
                return Double(items.reduce(0) { $0 + $1.midi }) / Double(items.count)
            }
            if abs(means[0] - means[1]) >= 2 {
                trackHands[ids[0]] = means[0] > means[1] ? .right : .left
                trackHands[ids[1]] = means[1] > means[0] ? .right : .left
            }
        }

        // Match the web importer: keep the louder duplicate, shorten a
        // previous note on reattack, then restore chronological order.
        struct TimedNote {
            let raw: RawNote
            let beat: Double
            var duration: Double
            let velocity: Double
        }
        func roundedBeat(_ beat: Double) -> Double { (beat * 10_000).rounded() / 10_000 }
        let timed = rawNotes.map { item in
            TimedNote(raw: item,
                      beat: roundedBeat(max(0, Double(item.startTick) / Double(ppq) - trimMeasures * beatsPerMeasure)),
                      duration: roundedBeat(max(0.03125, Double(item.endTick - item.startTick) / Double(ppq))),
                      velocity: max(0.15, min(1, Double(item.velocity) / 127)))
        }.sorted { a, b in
            a.beat != b.beat ? a.beat < b.beat : a.velocity > b.velocity
        }
        var kept: [TimedNote] = []
        var lastIndex: [Int: Int] = [:]
        for item in timed {
            let midi = item.raw.midi
            if let index = lastIndex[midi] {
                let prev = kept[index]
                let delta = item.beat - prev.beat
                if delta < 0.015 {
                    if item.velocity > prev.velocity { kept[index] = item }
                    continue
                }
                if prev.beat + prev.duration > item.beat {
                    let trimmed = delta - 0.005
                    kept[index].duration = trimmed >= 0.03125 ? roundedBeat(trimmed) : max(0.03125, roundedBeat(delta))
                }
            }
            lastIndex[midi] = kept.count
            kept.append(item)
        }
        kept.sort { a, b in a.beat != b.beat ? a.beat < b.beat : a.raw.midi < b.raw.midi }
        let notes = kept.enumerated().map { index, item in
            let midi = item.raw.midi
            let hand = trackHands[item.raw.trackIndex] ?? (midi >= 60 ? .right : .left)
            return NoteEvent(id: "m\(index + 1)", midi: midi, startBeat: item.beat, durationBeats: item.duration,
                             velocity: item.velocity, hand: hand, finger: defaultFinger(midi: midi, hand: hand))
        }

        let assignedNotes = HandReach.assignRolledVoices(notes)
        let pedalEvents = buildPedalEvents(segments: pedalSegments, trimTicks: trimTicks, ppq: ppq)
        let dynamics = buildDynamics(notes: assignedNotes)
        let tsChanges = buildTimeSignatureChanges(events: timeSigEvents, trimTicks: trimTicks, ppq: ppq)
        let maxEndBeat = assignedNotes.reduce(0.0) { max($0, $1.startBeat + $1.durationBeats) }
        let totalBeats = max(beatsPerMeasure, ceil(maxEndBeat / beatsPerMeasure) * beatsPerMeasure)

        let keySig: KeySignature
        if let ks = keySigEvents.first {
            keySig = makeKeySignature(sharps: ks.sharps, isMinor: ks.isMinor)
        } else {
            let inferred = inferKeySignature(notes: rawNotes)
            keySig = makeKeySignature(sharps: inferred.sharps, isMinor: inferred.isMinor)
        }

        let cleanTitle = cleanTitleFromFileName(fileName)
        let hashHex = stableShortHash(data: data, fileName: fileName)
        let id = "local-midi-\(hashHex)"
        let accent = accentPalette[abs(hashHex.hashValue) % accentPalette.count]
        let difficulty = PianoDifficultyEstimator.estimate(notes: assignedNotes, totalBeats: totalBeats, bpm: bpm, keySignature: keySig)
        let difficultyLabel = "\(difficulty) 级"
        let tempoMarking = tempoLabelForBpm(bpm)

        let entry = SongCatalogEntry(
            id: id,
            slug: id,
            titleZh: cleanTitle,
            titleEn: cleanTitle,
            composer: "本地导入",
            composerEn: "Local MIDI",
            artistZh: "本地导入",
            category: .modern,
            difficulty: difficulty,
            difficultyLabel: difficultyLabel,
            bpm: bpm,
            tempoMarking: tempoMarking,
            timeSignature: timeSignature,
            timeSignatureChanges: tsChanges.isEmpty ? nil : tsChanges,
            keySignature: keySig,
            pickupBeats: 0,
            totalBeats: totalBeats,
            noteCount: assignedNotes.count,
            description: "从本地 MIDI 文件导入：\(fileName)",
            descriptionEn: "Imported from local MIDI file: \(fileName)",
            techniqueFocus: ["本地 MIDI"],
            techniqueFocusEn: ["Local MIDI"],
            accentColor: accent,
            scoreFile: "imported/\(id).json",
            popularityRank: 0,
            popularityScore: 0,
            names: SongNames(popular: [cleanTitle], officialZh: cleanTitle, officialEn: cleanTitle, original: fileName),
            year: nil,
            eraOrStyle: "本地导入 MIDI",
            eraOrStyleEn: "Imported MIDI",
            detailedIntro: "从本地文件《\(fileName)》解析导入，仅保存在当前设备。",
            detailedIntroEn: "Parsed from local file \"\(fileName)\" and stored strictly on this device.",
            practiceTips: nil,
            practiceTipsEn: nil
        )

        let score = SongScore(
            notes: assignedNotes,
            pedalEvents: pedalEvents,
            dynamics: dynamics,
            totalBeats: totalBeats,
            pickupBeats: 0,
            timeSignatureChanges: tsChanges.isEmpty ? nil : tsChanges
        )

        let preview = buildPreview(songId: id, notes: assignedNotes, bpm: bpm, totalBeats: totalBeats, beatsPerMeasure: beatsPerMeasure)
        return ParsedMidiImport(entry: entry, score: score, preview: preview)
    }

    private static func readUInt16BE(_ bytes: [UInt8], at offset: Int) -> UInt16 {
        (UInt16(bytes[offset]) << 8) | UInt16(bytes[offset + 1])
    }

    private static func readUInt32BE(_ bytes: [UInt8], at offset: Int) -> UInt32 {
        (UInt32(bytes[offset]) << 24) | (UInt32(bytes[offset + 1]) << 16) | (UInt32(bytes[offset + 2]) << 8) | UInt32(bytes[offset + 3])
    }

    private static func readVLQ(_ bytes: [UInt8], from start: Int, end: Int) -> (value: Int, next: Int)? {
        var value = 0
        var pos = start
        var count = 0
        while pos < end && count < 4 {
            let byte = bytes[pos]
            pos += 1
            count += 1
            value = (value << 7) | Int(byte & 0x7F)
            if (byte & 0x80) == 0 {
                return (value, pos)
            }
        }
        return nil
    }

    private static func roundBeat(_ value: Double) -> Double {
        (value * 1000.0).rounded() / 1000.0
    }

    private static func defaultFinger(midi: Int, hand: Hand) -> Int {
        let mod = ((midi % 12) + 12) % 12
        if hand == .right {
            switch mod {
            case 0, 5: return 1
            case 2, 7: return 2
            case 4, 9: return 3
            case 11: return 4
            default: return 3
            }
        } else {
            switch mod {
            case 0, 5: return 5
            case 2, 7: return 4
            case 4, 9: return 3
            case 11: return 2
            default: return 3
            }
        }
    }

    private static func buildPedalEvents(segments: [RawPedalSegment], trimTicks: Int, ppq: Int) -> [PedalEvent] {
        // 保留原始时值，避免把短促换踏误当作连续踩踏。
        PlaybackEngine.separatePedalChanges(segments.map { segment in
            PedalEvent(
                startBeat: Double(max(0, segment.startTick - trimTicks)) / Double(ppq),
                endBeat: Double(max(0, segment.endTick - trimTicks)) / Double(ppq)
            )
        })
    }

    private static func buildDynamics(notes: [NoteEvent]) -> [DynamicEvent] {
        guard !notes.isEmpty else { return [] }
        var result: [DynamicEvent] = []
        var lastMarking: DynamicMarking?
        var bucketBeat = -1.0
        var sumVel = 0.0
        var count = 0

        func flush() {
            guard count > 0 else { return }
            let avg = sumVel / Double(count)
            let marking: DynamicMarking
            if avg < 0.28 { marking = .pp }
            else if avg < 0.42 { marking = .p }
            else if avg < 0.56 { marking = .mp }
            else if avg < 0.72 { marking = .mf }
            else if avg < 0.86 { marking = .f }
            else { marking = .ff }
            if marking != lastMarking {
                result.append(DynamicEvent(beat: max(0.0, bucketBeat), marking: marking))
                lastMarking = marking
            }
        }

        for note in notes {
            let b = floor(note.startBeat / 4.0) * 4.0
            if b != bucketBeat {
                flush()
                bucketBeat = b
                sumVel = note.velocity
                count = 1
            } else {
                sumVel += note.velocity
                count += 1
            }
        }
        flush()
        return result
    }

    private static func buildTimeSignatureChanges(events: [TimeSigEvent], trimTicks: Int, ppq: Int) -> [TimeSignatureChange] {
        guard events.count > 1 else { return [] }
        var out: [TimeSignatureChange] = []
        var prev = events[0]
        for ev in events.dropFirst() {
            if ev.numerator == prev.numerator && ev.denominator == prev.denominator { continue }
            let beat = roundBeat(max(0.0, Double(ev.tick - trimTicks) / Double(ppq)))
            out.append(TimeSignatureChange(beat: beat, numerator: ev.numerator, denominator: ev.denominator))
            prev = ev
        }
        return out
    }

    private static func makeKeySignature(sharps: Int, isMinor: Bool) -> KeySignature {
        let clamped = max(-7, min(7, sharps))
        let table = isMinor ? minorKeys : majorKeys
        let info = table[clamped] ?? KeyLabelInfo(tonic: "C", zh: "C 大调", en: "C Major")
        return KeySignature(
            tonic: info.tonic,
            mode: isMinor ? "minor" : "major",
            sharps: clamped,
            labelZh: info.zh,
            labelEn: info.en
        )
    }

    private static func inferKeySignature(notes: [RawNote]) -> (sharps: Int, isMinor: Bool) {
        var hist = [Double](repeating: 0.0, count: 12)
        for note in notes {
            hist[((note.midi % 12) + 12) % 12] += Double(max(1, note.endTick - note.startTick))
        }
        let mean = hist.reduce(0, +) / 12
        func correlation(_ profile: [Double], _ shift: Int) -> Double {
            let average = profile.reduce(0, +) / 12
            var product = 0.0, energy = 0.0, profileEnergy = 0.0
            for i in 0..<12 {
                let h = hist[(i + shift) % 12] - mean
                let p = profile[i] - average
                product += h * p
                energy += h * h
                profileEnergy += p * p
            }
            let denominator = sqrt(energy * profileEnergy)
            return denominator > 1e-6 ? product / denominator : 0
        }
        var bestScore = -Double.infinity
        var bestSharps = 0
        var bestMinor = false
        for tonic in 0..<12 {
            let maj = correlation(ksMajorProfile, tonic)
            let min = correlation(ksMinorProfile, tonic)
            if maj > bestScore {
                bestScore = maj
                bestSharps = pitchClassToSharpsMajor[tonic]
                bestMinor = false
            }
            if min > bestScore {
                bestScore = min
                bestSharps = pitchClassToSharpsMinor[tonic]
                bestMinor = true
            }
        }
        return (bestSharps, bestMinor)
    }

    private static func cleanTitleFromFileName(_ fileName: String) -> String {
        let stripped = fileName.replacingOccurrences(of: "\\.(mid|midi)$", with: "", options: [.regularExpression, .caseInsensitive])
            .replacingOccurrences(of: "_", with: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return stripped.isEmpty ? "Imported MIDI" : stripped
    }

    private static func stableShortHash(data: Data, fileName: String) -> String {
        var hash: UInt64 = 14695981039346656037
        for byte in fileName.utf8 {
            hash ^= UInt64(byte)
            hash &*= 1099511628211
        }
        let sampleCount = min(data.count, 4096)
        for byte in data.prefix(sampleCount) {
            hash ^= UInt64(byte)
            hash &*= 1099511628211
        }
        hash ^= UInt64(data.count)
        hash &*= 1099511628211
        return String(format: "%010llx", hash & 0xFFFFFFFFFF)
    }

    private static func tempoLabelForBpm(_ bpm: Double) -> String {
        if bpm < 60 { return "Largo" }
        if bpm < 76 { return "Adagio" }
        if bpm < 108 { return "Andante" }
        if bpm < 120 { return "Moderato" }
        if bpm < 156 { return "Allegro" }
        return "Presto"
    }

    private static func buildPreview(
        songId: String,
        notes: [NoteEvent],
        bpm: Double,
        totalBeats: Double,
        beatsPerMeasure: Double
    ) -> SongPreview {
        let secPerBeat = 60.0 / max(1.0, bpm)
        let totalSec = Float(totalBeats * secPerBeat)
        let windowBeats = min(totalBeats, max(beatsPerMeasure * 4.0, 45.0 / secPerBeat))
        let startBeat = 0.0
        let endBeat = windowBeats
        let spanBeats = max(1.0, endBeat - startBeat)
        let subset = notes.filter { $0.startBeat < endBeat }.prefix(360)
        var minMidi = 108
        var maxMidi = 21
        for note in subset {
            minMidi = min(minMidi, note.midi)
            maxMidi = max(maxMidi, note.midi)
        }
        if minMidi > maxMidi {
            minMidi = 48
            maxMidi = 72
        }
        let previewNotes = subset.map { note in
            let x = Float(max(0.0, min(1.0, (note.startBeat - startBeat) / spanBeats)))
            let w = Float(max(0.008, min(1.0 - Double(x), note.durationBeats / spanBeats)))
            let velTier = UInt8(max(0, min(3, Int((note.velocity * 3.99).rounded(.down)))))
            return PreviewNote(
                xNorm: x,
                widthNorm: w,
                midi: UInt8(max(0, min(127, note.midi))),
                isRightHand: note.hand == .right,
                isLead: note.hand == .right,
                velocityTier: velTier
            )
        }
        return SongPreview(
            songId: songId,
            startSec: 0,
            endSec: Float(endBeat * secPerBeat),
            totalSec: totalSec,
            beatsPerMeasure: Float(beatsPerMeasure),
            startBeat: 0,
            endBeat: Float(endBeat),
            pickupBeats: 0,
            minMidi: UInt8(max(0, min(127, minMidi))),
            maxMidi: UInt8(max(0, min(127, maxMidi))),
            notes: Array(previewNotes),
            chords: []
        )
    }
}
