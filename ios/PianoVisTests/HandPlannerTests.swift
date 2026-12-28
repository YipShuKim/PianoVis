import SceneKit
import XCTest
@testable import PianoVis

final class HandPlannerTests: XCTestCase {
    private func note(_ midi: Int, _ start: Double, _ end: Double, _ finger: Int, hand: Hand = .left) -> NoteEvent {
        NoteEvent(id: "\(midi)-\(start)", midi: midi, startBeat: start, durationBeats: end - start,
                  velocity: 0.7, hand: hand, finger: finger)
    }

    private func pose(_ beat: Double, _ x: Float, _ notes: [NoteEvent], depth: Float = 0) -> PlannedHandPose {
        PlannedHandPose(beat: beat, notes: notes.map { PlannedContact(note: $0, hand: $0.hand, release: $0.endBeat) },
                        x: x, spread: 1, blackShift: depth, travel: 0)
    }

    func test快速八度折返按演奏特征识别() {
        func jumps(_ interval: Double, _ hand: Hand) -> [NoteEvent] {
            (0..<400).map { i in
                let beat = Double(i) * interval
                return note(i.isMultiple(of: 2) ? 60 : 72, beat, beat + 0.1, 1, hand: hand)
            }
        }
        XCTAssertTrue(HandPlanner.hasConcertFingering(jumps(0.25, .right)))
        XCTAssertFalse(HandPlanner.hasConcertFingering(jumps(0.5, .right)))
        XCTAssertFalse(HandPlanner.hasConcertFingering(jumps(0.25, .left)))
    }

    func test慢速分解和弦逐音保持原指() {
        let notes = [note(48, 0, 2, 5), note(52, 0.5, 2, 3), note(55, 1, 2, 1)]
        let plan = HandPlanner.computePlannedHands(songId: "分解和弦", bpm: 90, notes: notes, pedalEvents: [], mode: .both)
        XCTAssertEqual(plan.leftPoses.map { $0.notes.count }, [1, 2, 3])
        for n in notes {
            let contacts = plan.leftPoses.flatMap(\.notes).filter { $0.id == n.id }
            XCTAssertEqual(Set(contacts.map(\.finger)).count, 1)
            XCTAssertTrue(contacts.allSatisfy { $0.release == 2 })
        }
    }

    func test双音持续音只在踏板覆盖拇指大跳和重击时提前松键() {
        let full = [PedalEvent(startBeat: 0, endBeat: 2)]
        func transfer(_ pedals: [PedalEvent], repeatKey: Bool = true, start: Double = 1) -> [PlannedHandPose] {
            let first = note(48, 0, 1.5, 1)
            let held = note(48, 0, 1.5, 5)
            var poses = [pose(0, -1.8, [first]), pose(start, -0.5, [held, note(60, start, 1.5, 1)])]
            if repeatKey { poses.append(pose(1.5, -1.8, [note(48, 1.5, 2, 1)])) }
            HandPlanner.planTransfers(poses: &poses, sign: -1, concertFingering: false, bpm: 90, pedalEvents: pedals)
            return poses
        }
        for ordinary in [transfer([]), transfer(full, repeatKey: false), transfer(full, start: 0.1),
                         transfer([PedalEvent(startBeat: 0.9, endBeat: 2)]),
                         transfer([PedalEvent(startBeat: 0, endBeat: 1.3)])] {
            XCTAssertEqual(ordinary[1].notes.count, 2)
            XCTAssertGreaterThanOrEqual(ordinary[0].notes[0].release, ordinary[1].beat)
        }
        let leap = transfer(full)
        XCTAssertEqual(leap[1].notes.map(\.midi), [60])
        XCTAssertGreaterThan(leap[0].notes[0].release, 0.65)
        XCTAssertLessThan(leap[0].notes[0].release, 1)
    }

    func test踏板跨过短间隙时仅双手模式保留触键() throws {
        let first = note(48, 0, 0.97, 5)
        let next = note(50, 1, 2, 4)
        let wrist = PianoStageMetrics.keySpec(for: first.midi).x + 2.5 * PianoStageMetrics.whiteKeyPitch
        for hasPedal in [true, false] {
            var poses = [pose(0, wrist, [first]), pose(1, wrist, [next])]
            let events = hasPedal ? [PedalEvent(startBeat: 0, endBeat: 1.2)] : []
            HandPlanner.planTransfers(poses: &poses, sign: -1, concertFingering: false, bpm: 90, pedalEvents: events)
            let held = try XCTUnwrap(poses.first?.notes.first)
            XCTAssertEqual(held.contactEnd(.both), hasPedal ? 1 : first.endBeat)
            XCTAssertEqual(held.contactEnd(.left), first.endBeat)
            XCTAssertEqual(held.event.durationBeats, first.durationBeats)
        }
    }

    func test同键换手只保留新的触键编号() {
        let first = note(60, 0, 3, 1)
        let next = note(60, 1, 2, 2, hand: .right)
        for pair in [[first, next], [next, first]] {
            var frame = HandContactFrame()
            pair.forEach { frame.add($0) }
            XCTAssertEqual(frame.notes, [next])
            XCTAssertEqual(frame.contactIds, [60: next.id])
        }
    }

    func test两次黑键之间的白键保持纵深() {
        var poses = [pose(0, 0, [note(49, 0, 1, 3)], depth: -0.18),
                     pose(1, 0, [note(48, 1, 2, 4)]),
                     pose(2, 0, [note(49, 2, 3, 3)], depth: -0.18)]
        HandPlanner.smoothDepth(&poses, bpm: 120)
        XCTAssertLessThan(abs(poses[1].blackShift - poses[0].blackShift), 0.05)
        poses[1] = pose(1, 0, [note(50, 1, 2, 2)])
        HandPlanner.smoothDepth(&poses, bpm: 120)
        XCTAssertEqual(poses[1].blackShift, 0, "两侧都是黑键时，食指应留在白键前部")
    }

    func test跨抬踏板的八度旧声部不会被后段踏板替代() throws {
        for hand in [Hand.left, .right] {
            let notes = [note(48, 0, 2, 0, hand: hand), note(60, 1, 1.75, 0, hand: hand)]
            for tail in [[], [PedalEvent(startBeat: 1.3, endBeat: 3)]] {
                let plan = HandPlanner.computePlannedHands(songId: "断踏板", bpm: 120, notes: notes,
                    pedalEvents: [PedalEvent(startBeat: 0, endBeat: 1.25)] + tail, mode: .both)
                let poses = hand == .left ? plan.leftPoses : plan.rightPoses
                XCTAssertEqual(try XCTUnwrap(poses.first?.notes.first).release, 2)
                let shared = try XCTUnwrap(poses.first { $0.beat == 1 }?.notes.first { $0.id == notes[0].id })
                XCTAssertEqual(shared.release, 2)
                XCTAssertFalse(poses[0].pedalRelaxed)
            }
            for midi in [48, 62] {
                let plan = HandPlanner.computePlannedHands(songId: "抬踏板前必须移开", bpm: 120,
                    notes: notes + [note(midi, 1.1, 2, 0, hand: hand)],
                    pedalEvents: [PedalEvent(startBeat: 0, endBeat: 1.25)], mode: .both)
                let poses = hand == .left ? plan.leftPoses : plan.rightPoses
                XCTAssertFalse(try XCTUnwrap(poses.first { $0.beat == 1 }).notes.contains { $0.id == notes[0].id })
            }
        }
    }

    @MainActor
    func test雨滴前奏曲第四小节换踏板期间保持旧声部() async throws {
        CatalogStore.shared.loadIfNeeded()
        let song = try await ScoreLoader.shared.loadSong(id: "cls-chpn-p15")
        let held = try XCTUnwrap(song.notes.first { $0.hand == .right && $0.startBeat == 12 && $0.durationBeats == 1.5 })
        let hands = TranslucentHands3DNode()
        let settings = VisualizerSettings()
        hands.alignToSong(song)
        for beat in [13.1, 13.5, 13.25] {
            let frame = hands.contactFrame(at: beat, activeNotes: song.notes.filter { $0.startBeat <= beat && $0.endBeat > beat },
                                          pedalActive: false, settings: settings)
            XCTAssertEqual(frame.notes.contains { $0.id == held.id }, beat < 13.5)
        }
        XCTAssertEqual(held.durationBeats, 1.5)
    }

    func test晚踩踏板等待接管并为同指移键和同键重击留行程() {
        for bpm in [60.0, 120, 180] {
            for hand in [Hand.left, .right] {
                let sign = hand == .left ? -1 : 1
                let oldFinger = hand == .left ? 5 : 1
                let newFinger = hand == .left ? 1 : 5
                func transfer(_ midi: Int, _ finger: Int, _ end: Double) -> [PlannedHandPose] {
                    var poses = [pose(0, -1.8, [note(48, 0, 2, oldFinger, hand: hand)]),
                                 pose(1, -0.5, [note(midi, 1, 1.75, finger, hand: hand)])]
                    poses[0].notes[0].release = 1
                    HandPlanner.planTransfers(poses: &poses, sign: sign, concertFingering: false, bpm: bpm,
                        pedalEvents: [PedalEvent(startBeat: 0.98, endBeat: end)])
                    return poses
                }
                for end in [1.5, 2] {
                    let caught = transfer(60, newFinger, end)[0].notes[0]
                    XCTAssertEqual(caught.release, 0.98, accuracy: 1e-6)
                    XCTAssertEqual(caught.event.durationBeats, 2)
                }
                XCTAssertLessThan(transfer(60, oldFinger, 2)[0].notes[0].release, 0.98)
                XCTAssertLessThan(transfer(48, newFinger, 2)[0].notes[0].release, 0.98)
                XCTAssertLessThan(transfer(62, newFinger, 2)[0].notes[0].release, 0.98)
            }
        }
    }

    func test连续双八度音阶不用拇指食指反复循环() {
        let steps = [0, 2, 4, 5, 7, 9, 11]
        let up = steps + steps.map { $0 + 12 } + [24]
        let run = up + up.dropLast().reversed()
        for hand in [Hand.left, .right] {
            for root in [48, 53, 55] {
                let notes = run.enumerated().map { i, pitch in
                    note(root + pitch, Double(i) * 0.25, Double(i) * 0.25 + 0.24, 0, hand: hand)
                }
                let plan = HandPlanner.computePlannedHands(songId: "连续音阶", bpm: 120, notes: notes, pedalEvents: [], mode: .both)
                let fingers = plan.displayNotes.map(\.finger)
                let digits = fingers.map(String.init).joined()
                XCTAssertFalse(digits.contains("1212") || digits.contains("2121"), "\(hand) \(root): \(digits)")
                XCTAssertTrue(fingers.allSatisfy { (1...5).contains($0) })
            }
        }
    }

    func test长踏板低音和末尾和弦只缩短物理握持() throws {
        for hand in [Hand.left, .right] {
            let bass = [note(48, 0, 4, 3, hand: hand), note(50, 7, 8, 2, hand: hand)]
            let plan = HandPlanner.computePlannedHands(songId: "长低音", bpm: 120, notes: bass,
                pedalEvents: [PedalEvent(startBeat: 0, endBeat: 4)], mode: .both)
            let poses = hand == .left ? plan.leftPoses : plan.rightPoses
            let first = try XCTUnwrap(poses.first)
            XCTAssertTrue(first.pedalRelaxed)
            XCTAssertTrue((1.5...2).contains(first.notes[0].release))
            XCTAssertEqual(plan.displayNotes.map(\.durationBeats), bass.map(\.durationBeats))
            XCTAssertEqual(first.notes[0].contactEnd(.both), first.notes[0].release)
            XCTAssertEqual(first.notes[0].event.durationBeats, 4)
            for bpm in [60.0, 120, 180] {
                let chord = [48, 55, 60].map { note($0, 0, 8, 0, hand: hand) }
                let ending = HandPlanner.computePlannedHands(songId: "末尾和弦", bpm: bpm, notes: chord,
                    pedalEvents: [PedalEvent(startBeat: 0, endBeat: 8)], mode: .both)
                let last = try XCTUnwrap((hand == .left ? ending.leftPoses : ending.rightPoses).last)
                XCTAssertTrue(last.pedalRelaxed)
                XCTAssertEqual(Set(last.notes.map(\.release)).count, 1)
                XCTAssertTrue((0.44...0.58).contains(last.notes[0].release * 60 / bpm))
                XCTAssertEqual(ending.displayNotes.map(\.durationBeats), chord.map(\.durationBeats))
            }
        }
    }

    func test宽滚奏在齐音后统一交给踏板() throws {
        for hand in [Hand.left, .right] {
            let notes = [48, 55, 60].enumerated().map { i, midi in note(midi, Double(i) * 0.08, 6, 0, hand: hand) }
            let plan = HandPlanner.computePlannedHands(songId: "宽滚奏", bpm: 120, notes: notes,
                pedalEvents: [PedalEvent(startBeat: 0, endBeat: 6)], mode: .both)
            let poses = hand == .left ? plan.leftPoses : plan.rightPoses
            let last = try XCTUnwrap(poses.last)
            XCTAssertEqual(last.notes.count, 3)
            XCTAssertTrue(last.pedalRelaxed)
            XCTAssertEqual(Set(last.notes.map(\.release)).count, 1)
            XCTAssertGreaterThanOrEqual(last.notes[0].release, 0.16 + 0.44 * 2 - 1e-6)
            XCTAssertLessThan(last.notes[0].release, 3)
            XCTAssertTrue(poses.dropLast().allSatisfy { !$0.pedalRelaxed })
        }
    }

    func test小节线换踏板间隙允许宽和弦自然收手但末尾仍需完整覆盖() {
        var poses = [pose(0, 0, [note(48, 0, 4, 5), note(60, 0, 4, 1)]),
                     pose(4, 0.2, [note(50, 4, 8, 5), note(62, 4, 8, 1)])]
        HandPlanner.relaxPedalledHolds(poses: &poses, bpm: 90,
            pedalEvents: [PedalEvent(startBeat: 0, endBeat: 3.88), PedalEvent(startBeat: 4, endBeat: 7.88)])
        XCTAssertTrue(poses[0].pedalRelaxed)
        XCTAssertTrue(poses[0].notes.allSatisfy { $0.release < 1 && $0.endBeat == 4 })
        XCTAssertFalse(poses[1].pedalRelaxed)
        XCTAssertTrue(poses[1].notes.allSatisfy { $0.release == 8 })
    }

    func test踏板大跳提前移位并尊重交接到达拍() throws {
        for hand in [Hand.left, .right] {
            let notes = [note(48, 0, 2, 0, hand: hand), note(72, 2, 2.5, 0, hand: hand)]
            let plan = HandPlanner.computePlannedHands(songId: "踏板大跳", bpm: 120, notes: notes,
                pedalEvents: [PedalEvent(startBeat: 0, endBeat: 2.5)], mode: .both)
            let poses = hand == .left ? plan.leftPoses : plan.rightPoses
            let first = try XCTUnwrap(poses.first)
            XCTAssertTrue(first.pedalRelaxed)
            XCTAssertGreaterThan(first.travel / 2, 0.235)
            XCTAssertEqual(first.travel, poses[1].beat - first.notes[0].release, accuracy: 1e-6)
        }
        var handoff = [pose(0, 0, [note(48, 0, 2, 5)]), pose(2, 2, [note(72, 2, 2.5, 1)])]
        handoff[0].clearBy = 1.8
        HandPlanner.relaxPedalledHolds(poses: &handoff, bpm: 120, pedalEvents: [PedalEvent(startBeat: 0, endBeat: 2.5)])
        XCTAssertTrue(handoff[0].pedalRelaxed)
        XCTAssertEqual(handoff[0].travel, 1.8 - handoff[0].notes[0].release, accuracy: 1e-6)
    }

    func test自然释放要求连续尾音覆盖和足够晚踩接管时间() {
        let chord = [48, 55, 60].map { note($0, 0, 4, 0) }
        for pedals in [[], [PedalEvent(startBeat: 0, endBeat: 2)],
                       [PedalEvent(startBeat: 0, endBeat: 2), PedalEvent(startBeat: 2.05, endBeat: 3.9)],
                       [PedalEvent(startBeat: 3.9, endBeat: 5)]] {
            var poses = [pose(0, 0, chord)]
            HandPlanner.relaxPedalledHolds(poses: &poses, bpm: 120, pedalEvents: pedals)
            XCTAssertFalse(poses[0].pedalRelaxed)
            XCTAssertEqual(poses[0].notes.map(\.release), [4, 4, 4])
            XCTAssertEqual(poses[0].travel, 0)
        }
        for bpm in [60.0, 120, 180] {
            var poses = [pose(0, 0, chord)]
            HandPlanner.relaxPedalledHolds(poses: &poses, bpm: bpm, pedalEvents: [PedalEvent(startBeat: 2.5, endBeat: 4)])
            XCTAssertTrue(poses[0].pedalRelaxed)
            XCTAssertTrue(poses[0].notes.allSatisfy { abs($0.release - (2.5 + 0.04 * bpm / 60)) < 1e-6 })
        }
        var shared = [pose(0, 0, chord), pose(3, 0, [chord[0], note(52, 3, 4, 2)])]
        HandPlanner.relaxPedalledHolds(poses: &shared, bpm: 120, pedalEvents: [PedalEvent(startBeat: 0, endBeat: 4)])
        XCTAssertFalse(shared[0].pedalRelaxed)
        XCTAssertEqual(shared[0].notes.map(\.release), [4, 4, 4])
    }

    func test短旋律连奏加踏板不改变指法和物理释放() {
        for hand in [Hand.left, .right] {
            for step in [0.25, 0.5, 1] {
                let notes = [60, 62, 64, 65, 64, 62].enumerated().map { i, midi in
                    note(midi, Double(i) * step, Double(i + 1) * step, 0, hand: hand)
                }
                let dry = HandPlanner.computePlannedHands(songId: "短连奏", bpm: 60, notes: notes, pedalEvents: [], mode: .both)
                let wet = HandPlanner.computePlannedHands(songId: "短连奏", bpm: 60, notes: notes,
                    pedalEvents: [PedalEvent(startBeat: 0, endBeat: 8)], mode: .both)
                let dryPoses = hand == .left ? dry.leftPoses : dry.rightPoses
                let wetPoses = hand == .left ? wet.leftPoses : wet.rightPoses
                XCTAssertEqual(wet.displayNotes, dry.displayNotes)
                XCTAssertEqual(wetPoses.flatMap(\.notes).map(\.release), dryPoses.flatMap(\.notes).map(\.release))
                XCTAssertEqual(wetPoses.map(\.x), dryPoses.map(\.x))
                XCTAssertEqual(wetPoses.map(\.travel), dryPoses.map(\.travel))
                XCTAssertTrue(wetPoses.allSatisfy { !$0.pedalRelaxed })
            }
        }
    }

    func test长休止同键不会误判重击且短重击按速度换算() throws {
        for bpm in [60.0, 120, 180] {
            let q = bpm / 60
            let previous = PlannedContact(note: note(60, 0, q, 1), hand: .left, release: q)
            for gap in [0.075, 0.35, 0.351, 1.5] {
                let attack = q + gap * q
                let next = PlannedContact(note: note(60, attack, attack + 1, 2), hand: .left, release: attack + 1)
                let phase = previous.reattackPhase(to: next, attackBeat: attack, currentBeat: q + gap * q / 2, bpm: bpm)
                if gap <= 0.35 { XCTAssertEqual(try XCTUnwrap(phase), 0.5, accuracy: 1e-6) }
                else { XCTAssertNil(phase) }
                XCTAssertNil(previous.reattackPhase(to: next, attackBeat: attack, currentBeat: q - 0.01, bpm: bpm))
                XCTAssertNil(previous.reattackPhase(to: next, attackBeat: attack, currentBeat: attack, bpm: bpm))
            }
        }
    }

    private func sceneSong(_ id: String, notes: [NoteEvent], pedals: [PedalEvent], bpm: Double = 120) -> SongDefinition {
        let meta = SongCatalogEntry(
            id: id, slug: id, titleZh: "手部测试", titleEn: "Hand Test", composer: "Test", composerEn: "Test",
            artistZh: nil, category: .classical, difficulty: 1, difficultyLabel: "1", bpm: bpm,
            tempoMarking: "Moderato", timeSignature: .commonTime, timeSignatureChanges: nil, keySignature: .cMajor,
            pickupBeats: nil, totalBeats: 16, noteCount: notes.count, description: "Test", descriptionEn: "Test",
            techniqueFocus: [], techniqueFocusEn: nil, accentColor: "#d4af5a", scoreFile: "test.json",
            popularityRank: 1, popularityScore: 1, names: nil, year: nil, eraOrStyle: nil, eraOrStyleEn: nil,
            detailedIntro: nil, detailedIntroEn: nil, practiceTips: nil, practiceTipsEn: nil)
        return SongDefinition(meta: meta, score: SongScore(notes: notes, pedalEvents: pedals, dynamics: [], totalBeats: 16))
    }

    @MainActor
    func test真实手腕重击分类使用规划速度且调速不把长休止变成重击() throws {
        var heights: [Double: Float] = [:]
        for gap in [0.5, 0.8] {
            let notes = [note(60, 0, 0.5, 3), note(60, 0.5 + gap, 1.5 + gap, 3)]
            let song = sceneSong("重击调速-\(gap)", notes: notes, pedals: [])
            for speed in [0.5, 1, 2] {
                let hands = TranslucentHands3DNode(), keyboard = PianoKeyboard3DNode()
                var settings = VisualizerSettings()
                settings.handMode = .left
                settings.showDynamics = false
                settings.tempoScale = speed
                hands.alignToSong(song)
                let beat = 0.5 + gap / 2
                let frame = hands.contactFrame(at: beat, activeNotes: [], pedalActive: false, settings: settings)
                for _ in 0..<60 {
                    keyboard.update(dt: 1 / 60, contacts: frame, manualActiveNotes: [], pedalActive: false, settings: settings)
                    hands.update(dt: 1 / 60, currentBeat: beat, contacts: frame, keyboard: keyboard, settings: settings, isPlaying: false)
                }
                let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_left", recursively: true))
                if let height = heights[gap] { XCTAssertEqual(palm.simdPosition.y, height, accuracy: 0.001) }
                else { heights[gap] = palm.simdPosition.y }
            }
        }
        XCTAssertGreaterThan(try XCTUnwrap(heights[0.5]), try XCTUnwrap(heights[0.8]) + 0.04)
    }

    @MainActor
    func test真实手部逐帧收腕放松并在暂停后收敛() throws {
        XCTAssertTrue(PianoAudioEngine.usesOfflineAudio)
        for terminal in [false, true] {
            let notes = terminal ? [48, 55, 60].map { note($0, 0, 8, 0) }
                : [note(48, 0, 8, 0), note(50, 12, 13, 0)]
            let song = sceneSong("逐帧收腕-\(terminal)", notes: notes, pedals: [PedalEvent(startBeat: 0, endBeat: 8)])
            let hands = TranslucentHands3DNode(), keyboard = PianoKeyboard3DNode()
            var settings = VisualizerSettings()
            settings.handMode = .left
            hands.alignToSong(song)
            let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_left", recursively: true))
            var heldY: Float = 0, heldSpread: Float = 0
            var pausedPosition = SIMD3<Float>.zero
            for i in 0..<240 {
                let beat = min(Double(i) / 30, 5)
                let frame = hands.contactFrame(at: beat, activeNotes: notes.filter { $0.startBeat <= beat && $0.endBeat > beat },
                                              pedalActive: true, settings: settings)
                keyboard.update(dt: 1 / 60, contacts: frame, manualActiveNotes: [], pedalActive: true, settings: settings)
                hands.update(dt: 1 / 60, currentBeat: beat, contacts: frame, keyboard: keyboard, settings: settings, isPlaying: i < 150)
                if i == 15 {
                    XCTAssertEqual(frame.notes.count, terminal ? 3 : 1)
                    heldY = palm.simdPosition.y
                    heldSpread = palm.simdScale.x
                }
                if i >= 100 {
                    XCTAssertTrue(frame.notes.isEmpty)
                    XCTAssertGreaterThan(palm.simdPosition.y, heldY + 0.025)
                    XCTAssertEqual(palm.simdScale.x, 1, accuracy: 0.005)
                    for n in notes where n.startBeat == 0 {
                        XCTAssertEqual(keyboard.keyTopSurfaceY(for: n.midi), PianoStageMetrics.whiteKeyTopY, accuracy: 0.001)
                    }
                    for finger in 1...5 {
                        let name = try XCTUnwrap(GLBHandLoader.fingerBoneNames[finger]?.last)
                        let tip = try XCTUnwrap(palm.childNode(withName: name, recursively: true)).simdWorldPosition
                        XCTAssertLessThan(abs(tip.x - palm.simdPosition.x), 4.5 * PianoStageMetrics.whiteKeyPitch)
                    }
                }
                if i == 220 { pausedPosition = palm.simdPosition }
            }
            if terminal { XCTAssertGreaterThan(heldSpread, 1.05) }
            XCTAssertLessThan(simd_distance(palm.simdPosition, pausedPosition), 0.001)
            XCTAssertEqual(hands.notesForWaterfall(showHands: false).map(\.durationBeats), notes.map(\.durationBeats))
            XCTAssertEqual(song.notes.map(\.durationBeats), notes.map(\.durationBeats))
        }
    }

    @MainActor
    func test踏板大跳逐帧保持交叉弧和双手间隙() throws {
        let notes = [note(48, 0, 2.5, 0), note(60, 0, 3, 0, hand: .right), note(72, 2.5, 3, 0)]
        let song = sceneSong("踏板交叉移位", notes: notes, pedals: [PedalEvent(startBeat: 0, endBeat: 3)])
        let hands = TranslucentHands3DNode(), keyboard = PianoKeyboard3DNode()
        let settings = VisualizerSettings()
        hands.alignToSong(song)
        let plan = HandPlanner.plannedHands(for: song, mode: .both)
        XCTAssertTrue(try XCTUnwrap(plan.leftPoses.first).pedalRelaxed)
        let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_left", recursively: true))
        var previous = SIMD3<Float>.zero
        var peakY: Float = 0
        for i in 0..<90 {
            let beat = Double(i) / 30
            let frame = hands.contactFrame(at: beat, activeNotes: notes.filter { $0.startBeat <= beat && $0.endBeat > beat },
                                          pedalActive: true, settings: settings)
            keyboard.update(dt: 1 / 60, contacts: frame, manualActiveNotes: [], pedalActive: true, settings: settings)
            hands.update(dt: 1 / 60, currentBeat: beat, contacts: frame, keyboard: keyboard, settings: settings)
            XCTAssertLessThanOrEqual(hands.handPenetration, 0.006, "第 \(i + 1) 帧")
            if i > 0 { XCTAssertLessThan(simd_distance(palm.simdPosition, previous), 0.20, "第 \(i + 1) 帧") }
            previous = palm.simdPosition
            if beat > 1 && beat < 2.5 { peakY = max(peakY, palm.simdPosition.y) }
        }
        XCTAssertGreaterThan(peakY, PianoStageMetrics.whiteKeyTopY + 0.65)
    }

    @MainActor
    func test交错八度持续按住四键并避免双手穿插() async throws {
        CatalogStore.shared.loadIfNeeded()
        let song = try await ScoreLoader.shared.loadSong(id: "etude-pd-scarlatti-k307")
        let hands = TranslucentHands3DNode()
        let keyboard = PianoKeyboard3DNode()
        let settings = VisualizerSettings()
        hands.alignToSong(song)
        let expected = song.notes.filter { $0.startBeat <= 124 && $0.endBeat > 124 }
        XCTAssertEqual(expected.count, 4)
        var previousPalm: [String: SIMD3<Float>] = [:]
        for i in 0..<8 {
            let beat = 124 + Double(i) * song.meta.bpm / 3600
            let frame = hands.contactFrame(at: beat, activeNotes: expected, pedalActive: false, settings: settings)
            XCTAssertEqual(Set(frame.contactIds.values), Set(expected.map(\.id)))
            keyboard.update(dt: 1 / 60, contacts: frame, manualActiveNotes: [], pedalActive: false, settings: settings)
            hands.update(dt: 1 / 60, currentBeat: beat, contacts: frame, keyboard: keyboard, settings: settings)
            for n in frame.notes {
                let hand = n.hand.rawValue
                let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_\(hand)", recursively: true))
                let name = try XCTUnwrap(GLBHandLoader.fingerBoneNames[n.finger]?.last)
                let tip = try XCTUnwrap(palm.childNode(withName: name, recursively: true)).simdWorldPosition
                let surface = keyboard.keyTopSurfaceY(for: n.midi)
                XCTAssertEqual(tip.x, PianoStageMetrics.keySpec(for: n.midi).x, accuracy: 0.06, "第 \(i + 1) 帧，\(n.midi) 键")
                XCTAssertEqual(tip.y, surface + (n.finger == 1 ? 0.09 : 0.068), accuracy: 0.03)
                XCTAssertLessThanOrEqual(tip.z, PianoStageMetrics.keyFrontZ - 0.02)
                if let last = previousPalm[hand] {
                    XCTAssertLessThan(simd_distance(palm.simdPosition, last), 0.1, "持续按住同一组音时手腕不应跳动")
                }
                previousPalm[hand] = palm.simdPosition
            }
            for hand in [Hand.left, .right] {
                let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_\(hand.rawValue)", recursively: true))
                for finger in 1...5 where !frame.notes.contains(where: { $0.hand == hand && $0.finger == finger }) {
                    let name = try XCTUnwrap(GLBHandLoader.fingerBoneNames[finger]?.last)
                    let tip = try XCTUnwrap(palm.childNode(withName: name, recursively: true)).simdWorldPosition
                    let black = tip.z < PianoStageMetrics.blackKeyFrontZ + 0.08
                        && PianoStageMetrics.blackKeyXs.contains { abs(tip.x - $0) < 0.14 }
                    let top = PianoStageMetrics.whiteKeyTopY + (black ? PianoStageMetrics.blackKeyHeight : 0)
                    XCTAssertGreaterThan(tip.y, top + 0.07, "第 \(i + 1) 帧，空闲手指不能压入琴键")
                }
            }
            XCTAssertLessThanOrEqual(hands.handPenetration, 0.006, "第 \(i + 1) 帧双手交错时应留有间隙")
        }
    }
}
