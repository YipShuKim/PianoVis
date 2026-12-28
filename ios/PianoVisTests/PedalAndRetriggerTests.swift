import Foundation
import XCTest
@testable import PianoVis

final class PedalAndRetriggerTests: XCTestCase {
    private func render(_ audio: PianoAudioEngine, frames: Int) -> [Float] {
        var samples = [Float](repeating: 0, count: frames)
        _ = audio.renderOfflineBlockForTesting(frameCount: frames, pianoLeft: &samples, pianoRight: nil)
        return samples
    }

    func test导入换踏在播放时先松后踩() throws {
        // 每拍 100 个时钟。第一拍末在同一时刻松踩，第二拍末间隔一个时钟。
        let midi = Data([
            0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 100,
            0x4D, 0x54, 0x72, 0x6B, 0, 0, 0, 36,
            0, 0xB0, 64, 127, 0, 0x90, 60, 96,
            100, 0xB0, 64, 0, 0, 0x80, 60, 0, 0, 0xB0, 64, 127,
            100, 0xB0, 64, 0, 1, 0xB0, 64, 127, 99, 0xB0, 64, 0,
            0, 0xFF, 0x2F, 0
        ])
        let parsed = try MidiFileParser.parse(data: midi, fileName: "换踏.mid")
        let prepared = PlaybackEngine.prepareSong(SongDefinition(meta: parsed.entry, score: parsed.score))
        XCTAssertEqual(prepared.song.pedalEvents, [
            PedalEvent(startBeat: 0, endBeat: 0.96),
            PedalEvent(startBeat: 1.04, endBeat: 2),
            PedalEvent(startBeat: 2.01, endBeat: 3)
        ])
        XCTAssertEqual(prepared.timeline.pedalCount, 6)

        let audio = PianoAudioEngine.makeForTesting()
        audio.loadSequencerTimeline(prepared.timeline)
        audio.playSequencer(fromBeat: 0, sessionId: 1)
        // 默认每分钟 120 拍，离线渲染一拍需要 24,000 个采样点。
        for (frames, down) in [(22_800, true), (1_200, false), (1_200, true), (22_920, false), (360, true), (24_000, false)] {
            _ = render(audio, frames: frames)
            XCTAssertEqual(audio.readSequencerTelemetry().scorePedalActive, down)
        }
    }

    func test仅合并重叠踩踏并保留短踏() {
        let holds = PlaybackEngine.separatePedalChanges([
            PedalEvent(startBeat: 1, endBeat: 1.08),
            PedalEvent(startBeat: 0.25, endBeat: 1),
            PedalEvent(startBeat: 0, endBeat: 0.5),
            PedalEvent(startBeat: 2, endBeat: 2)
        ])
        XCTAssertEqual(holds, [PedalEvent(startBeat: 0, endBeat: 0.96), PedalEvent(startBeat: 1.02, endBeat: 1.08)])
        XCTAssertEqual(PlaybackEngine.separatePedalChanges(holds), holds, "已有的换踏间隔不应被再次扩大")
    }

    func test同键重击从按住或踏板延音状态平滑淡出() {
        for pedal in [false, true] {
            let combined = PianoAudioEngine.makeForTesting()
            let prior = PianoAudioEngine.makeForTesting()
            let next = PianoAudioEngine.makeForTesting()
            combined.setManualPedal(pedal)
            // 重击后十毫秒到达的旧音松键指令不得影响新音。
            combined.noteOn(midi: 60, velocity: 0.9, durationSec: pedal ? 0.04 : 0.1)
            prior.noteOn(midi: 60, velocity: 0.9)
            _ = render(combined, frames: 4_320)
            _ = render(prior, frames: 4_320)
            combined.noteOn(midi: 60, velocity: 0.5)
            combined.setManualPedal(false)
            next.noteOn(midi: 60, velocity: 0.5)
            let mix = render(combined, frames: 4_096)
            let old = render(prior, frames: 4_096)
            let new = render(next, frames: 4_096)
            XCTAssertTrue(mix.allSatisfy { $0.isFinite && abs($0) < 1 })
            XCTAssertLessThan(abs(mix[0] - old[0]), 0.001, "重新落键时不应突然切断旧音")
            // 锤击噪声消退后，逐点检查旧音是否在 45 毫秒内均匀淡出。
            let error = (192..<2_160).reduce(Float(0)) { peak, i in
                let expected = old[i] * (1 - Float(i + 1) / 2_160)
                return max(peak, abs(mix[i] - new[i] - expected))
            }
            XCTAssertLessThan(error, 0.0005)
            XCTAssertTrue(mix[2_160...].elementsEqual(new[2_160...]), "淡出结束后应只剩新音")
        }
    }

    func test连续重击无爆音且不同微调音高互不干扰() {
        let audio = PianoAudioEngine.makeForTesting()
        audio.setScorePedal(true)
        audio.noteOn(midi: 60, velocity: 0.9, durationSec: 0.01, detuneCents: 25)
        _ = render(audio, frames: 960)
        for _ in 0..<12 {
            audio.noteOn(midi: 60, velocity: 0.1, durationSec: 0.01)
            let block = render(audio, frames: 960)
            XCTAssertTrue(block.allSatisfy { $0.isFinite && abs($0) < 1 })
            XCTAssertGreaterThan(block.map(abs).max() ?? 0, 0.05, "微调音高的延音应保留")
        }
    }
}
