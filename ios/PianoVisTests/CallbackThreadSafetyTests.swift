import Foundation
import XCTest
@testable import PianoVis

final class CallbackThreadSafetyTests: XCTestCase {
    private final class InvocationCounter: @unchecked Sendable {
        private let lock = NSLock()
        private var calls = 0
        private var invalidPayloads = 0

        func record(_ payload: NSString) {
            lock.lock()
            calls += 1
            if payload.length == 0 { invalidPayloads += 1 }
            lock.unlock()
        }

        var result: (calls: Int, invalidPayloads: Int) {
            lock.lock()
            defer { lock.unlock() }
            return (calls, invalidPayloads)
        }
    }

    func testAudioSessionCallbacksSurviveConcurrentReplacementAndReentrantReads() {
        // Isolated instances do not observe notifications or activate an audio session.
        let manager = AudioSessionManager.makeForTesting()
        let counter = InvocationCounter()
        @Sendable func install(_ label: String) {
            let payload = label as NSString
            manager.onInterruption = { [weak manager] _ in
                _ = manager?.currentSampleRate
                counter.record(payload)
            }
            manager.onRouteChanged = { [weak manager] _ in
                _ = manager?.currentSampleRate
                counter.record(payload)
            }
            manager.onMediaServicesReset = { [weak manager] _ in
                _ = manager?.currentSampleRate
                counter.record(payload)
            }
        }
        install("initial")
        DispatchQueue.concurrentPerform(iterations: 6) { worker in
            for iteration in 0..<400 {
                autoreleasepool {
                    if worker.isMultiple(of: 2) {
                        install("worker-\(worker)-\(iteration)")
                    } else {
                        manager.onInterruption?(true)
                        manager.onRouteChanged?(48_000)
                        manager.onMediaServicesReset?(44_100)
                    }
                }
            }
        }
        XCTAssertEqual(counter.result.calls, 3 * 400 * 3)
        XCTAssertEqual(counter.result.invalidPayloads, 0)
    }

    func testCloudCallbackSnapshotsSurviveConcurrentReplacementAndReentrantReads() {
        // The factory bypasses cloud startup; only the production callback handoff is exercised.
        let manager = ICloudSyncManager.makeForTesting()
        let counter = InvocationCounter()
        @Sendable func install(_ label: String) {
            let payload = label as NSString
            let record: @Sendable () -> Void = { [weak manager] in
                _ = manager?.callbackSnapshotForTesting()
                counter.record(payload)
            }
            manager.start(callbacks: ICloudSyncCallbacks(
                onStateChanged: { _, _, _ in record() },
                onExternalLibrarySynced: { _ in record() },
                onBuiltInLibrarySynced: record,
                onImportedMidiChanged: record,
                onPreferencesMerged: { _ in record() },
                onManualSyncCompleted: { _, _ in record() },
                onDemoLog: { _ in record() }
            ))
        }
        install("initial")
        DispatchQueue.concurrentPerform(iterations: 6) { worker in
            for iteration in 0..<400 {
                autoreleasepool {
                    if worker.isMultiple(of: 2) {
                        install("worker-\(worker)-\(iteration)")
                    } else {
                        let callbacks = manager.callbackSnapshotForTesting()
                        callbacks?.onBuiltInLibrarySynced()
                        callbacks?.onImportedMidiChanged()
                        callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.current", ["time": "12:00:00"]), false)
                    }
                }
            }
        }
        XCTAssertEqual(counter.result.calls, 1 + 3 * 400 + 3 * 400 * 3)
        XCTAssertEqual(counter.result.invalidPayloads, 0)
    }
}
