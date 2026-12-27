import AVFoundation
import Darwin
import Foundation
import os.lock

/// Heap-backed `os_unfair_lock` wrapper reserved for non-real-time synchronization
/// (lifecycle state and multi-producer serialization). Never acquire this lock on
/// the CoreAudio real-time render thread.
final class AudioUnfairLock: @unchecked Sendable {
    private let lockStorage: UnsafeMutablePointer<os_unfair_lock_s>

    init() {
        lockStorage = UnsafeMutablePointer<os_unfair_lock_s>.allocate(capacity: 1)
        lockStorage.initialize(to: os_unfair_lock_s())
    }

    deinit {
        lockStorage.deinitialize(count: 1)
        lockStorage.deallocate()
    }

    func lock() {
        os_unfair_lock_lock(lockStorage)
    }

    func unlock() {
        os_unfair_lock_unlock(lockStorage)
    }

    func withLock<T>(body: () throws -> T) rethrows -> T {
        os_unfair_lock_lock(lockStorage)
        defer { os_unfair_lock_unlock(lockStorage) }
        return try body()
    }
}

/// Lock-free 32-bit atomic integer compatible with iOS 16+ without extra C modules.
final class AudioAtomicInt32: @unchecked Sendable {
    private let storage: UnsafeMutablePointer<Int32>

    init(_ initialValue: Int32 = 0) {
        storage = UnsafeMutablePointer<Int32>.allocate(capacity: 1)
        storage.initialize(to: initialValue)
    }

    deinit {
        storage.deinitialize(count: 1)
        storage.deallocate()
    }

    @inline(__always)
    func load() -> Int32 {
        OSAtomicAdd32Barrier(0, storage)
    }

    @inline(__always)
    func store(_ newValue: Int32) {
        while true {
            let current = storage.pointee
            if OSAtomicCompareAndSwap32Barrier(current, newValue, storage) {
                return
            }
        }
    }

    @discardableResult
    @inline(__always)
    func incrementAndLoad() -> Int32 {
        OSAtomicIncrement32Barrier(storage)
    }
}

/// Lock-free 64-bit atomic integer compatible with iOS 16+ without extra C modules.
final class AudioAtomicInt64: @unchecked Sendable {
    private let storage: UnsafeMutablePointer<Int64>

    init(_ initialValue: Int64 = 0) {
        storage = UnsafeMutablePointer<Int64>.allocate(capacity: 1)
        storage.initialize(to: initialValue)
    }

    deinit {
        storage.deinitialize(count: 1)
        storage.deallocate()
    }

    @inline(__always)
    func load() -> Int64 {
        OSAtomicAdd64Barrier(0, storage)
    }

    @inline(__always)
    func store(_ newValue: Int64) {
        while true {
            let current = storage.pointee
            if OSAtomicCompareAndSwap64Barrier(current, newValue, storage) {
                return
            }
        }
    }

    @discardableResult
    @inline(__always)
    func incrementAndLoad() -> Int64 {
        OSAtomicIncrement64Barrier(storage)
    }
}

/// Lock-free atomic `Float` backed by `AudioAtomicInt32`.
final class AudioAtomicFloat: @unchecked Sendable {
    private let raw: AudioAtomicInt32

    init(_ initialValue: Float = 0.0) {
        raw = AudioAtomicInt32(Int32(bitPattern: initialValue.bitPattern))
    }

    @inline(__always)
    func load() -> Float {
        Float(bitPattern: UInt32(bitPattern: raw.load()))
    }

    @inline(__always)
    func store(_ newValue: Float) {
        raw.store(Int32(bitPattern: newValue.bitPattern))
    }
}

/// Lock-free atomic `Double` backed by `AudioAtomicInt64`.
final class AudioAtomicDouble: @unchecked Sendable {
    private let raw: AudioAtomicInt64

    init(_ initialValue: Double = 0.0) {
        raw = AudioAtomicInt64(Int64(bitPattern: initialValue.bitPattern))
    }

    @inline(__always)
    func load() -> Double {
        Double(bitPattern: UInt64(bitPattern: raw.load()))
    }

    @inline(__always)
    func store(_ newValue: Double) {
        raw.store(Int64(bitPattern: newValue.bitPattern))
    }
}

/// Pre-allocated fixed-capacity ring buffer for trivial value-type commands (zero ARC,
/// zero heap allocations after init).
/// - When `useProducerLock` is `false`, both producer and consumer are 100% lock-free (SPSC).
/// - When `useProducerLock` is `true`, non-real-time producers serialize among themselves
///   while the single real-time consumer remains 100% lock-free and wait-free (MPSC).
final class AudioCommandRingBuffer<Element>: @unchecked Sendable {
    private let capacity: Int
    private let mask: UInt32
    private let storage: UnsafeMutablePointer<Element>
    private let head = AudioAtomicInt32(0)
    private let tail = AudioAtomicInt32(0)
    private let producerLock: AudioUnfairLock?

    init(capacity: Int, defaultElement: Element, useProducerLock: Bool) {
        precondition(capacity > 0 && (capacity & (capacity - 1)) == 0, "Ring buffer capacity must be a power of 2")
        self.capacity = capacity
        self.mask = UInt32(capacity - 1)
        self.producerLock = useProducerLock ? AudioUnfairLock() : nil
        self.storage = UnsafeMutablePointer<Element>.allocate(capacity: capacity)
        for idx in 0..<capacity {
            storage.advanced(by: idx).initialize(to: defaultElement)
        }
    }

    deinit {
        storage.deinitialize(count: capacity)
        storage.deallocate()
    }

    @discardableResult
    func enqueue(_ element: Element) -> Bool {
        if let producerLock {
            producerLock.lock()
            defer { producerLock.unlock() }
            return enqueueUnsynchronized(element)
        }
        return enqueueUnsynchronized(element)
    }

    @inline(__always)
    private func enqueueUnsynchronized(_ element: Element) -> Bool {
        let currentTail = UInt32(bitPattern: tail.load())
        let currentHead = UInt32(bitPattern: head.load())
        if (currentTail &- currentHead) >= UInt32(capacity) {
            return false
        }
        storage[Int(currentTail & mask)] = element
        tail.store(Int32(bitPattern: currentTail &+ 1))
        return true
    }

    /// Consumes all currently published elements on the single real-time consumer thread.
    @discardableResult
    func drain(_ body: (Element) -> Void) -> Int {
        var currentHead = UInt32(bitPattern: head.load())
        let currentTail = UInt32(bitPattern: tail.load())
        var consumed = 0
        while currentHead != currentTail {
            let item = storage[Int(currentHead & mask)]
            currentHead = currentHead &+ 1
            body(item)
            consumed += 1
        }
        if consumed > 0 {
            head.store(Int32(bitPattern: currentHead))
        }
        return consumed
    }
}

/// Manages `AVAudioSession` configuration, activation, and lifecycle notifications
/// exclusively on a dedicated `.userInteractive` serial queue so the main thread is never blocked.
final class AudioSessionManager: @unchecked Sendable {
    static let shared = AudioSessionManager()

    /// ~1024-1113 frames at 44.1/48 kHz: provides headroom across Home Screen animations
    /// and efficiency-core transitions while keeping interactive keyboard latency crisp.
    static let preferredIOBufferDuration: TimeInterval = 0.0232

    private let sessionQueue = DispatchQueue(
        label: "com.ypw.pianovis.audiosession",
        qos: .userInteractive
    )
    private let stateLock = AudioUnfairLock()
    private var isConfigured = false
    private var isActive = false
    private var cachedSampleRate: Double = 48_000.0
    private var observersRegistered = false
    private var observerTokens: [NSObjectProtocol] = []
    private var interruptionCallback: ((Bool) -> Void)?
    private var routeChangedCallback: ((Double) -> Void)?
    private var mediaServicesResetCallback: ((Double) -> Void)?

    /// Called on main thread: `true` = interrupted / pause playback, `false` = resumed.
    var onInterruption: ((Bool) -> Void)? {
        get { stateLock.withLock { interruptionCallback } }
        set { stateLock.withLock { interruptionCallback = newValue } }
    }
    /// Called on `sessionQueue` when hardware route changes (e.g. Bluetooth / speaker switch).
    var onRouteChanged: ((Double) -> Void)? {
        get { stateLock.withLock { routeChangedCallback } }
        set { stateLock.withLock { routeChangedCallback = newValue } }
    }
    /// Called on `sessionQueue` after `mediaServicesWereResetNotification` reconfigures session.
    var onMediaServicesReset: ((Double) -> Void)? {
        get { stateLock.withLock { mediaServicesResetCallback } }
        set { stateLock.withLock { mediaServicesResetCallback = newValue } }
    }

    var currentSampleRate: Double {
        stateLock.withLock { cachedSampleRate }
    }

    private init(observesNotifications: Bool = true) {
        if observesNotifications {
            registerNotificationsIfNeeded()
        }
    }

    #if DEBUG
    static func makeForTesting() -> AudioSessionManager {
        AudioSessionManager(observesNotifications: false)
    }
    #endif

    deinit {
        let tokens = stateLock.withLock { observerTokens }
        for token in tokens {
            NotificationCenter.default.removeObserver(token)
        }
    }

    /// Configures and activates the audio session asynchronously on `sessionQueue`.
    /// Never blocks the calling thread (avoids `AVAudioSession Hang Risk` on main thread).
    func configureAndActivate(completion: ((Double, Bool) -> Void)? = nil) {
        registerNotificationsIfNeeded()
        sessionQueue.async { [weak self] in
            guard let self else { return }
            let result = self.configureAndActivateOnQueue(forceReconfigure: false)
            completion?(result.sampleRate, result.success)
        }
    }

    /// Reactivates the session asynchronously if it was deactivated (e.g. after interruption).
    func reactivateIfNeeded(completion: ((Double, Bool) -> Void)? = nil) {
        sessionQueue.async { [weak self] in
            guard let self else { return }
            let result = self.configureAndActivateOnQueue(forceReconfigure: false)
            completion?(result.sampleRate, result.success)
        }
    }

    /// Deactivates the session gently when no longer needed (runs on `sessionQueue`).
    func deactivate() {
        sessionQueue.async { [weak self] in
            guard let self else { return }
            let session = AVAudioSession.sharedInstance()
            do {
                try session.setActive(false, options: .notifyOthersOnDeactivation)
            } catch {
                // Non-fatal if another audio session already took ownership.
            }
            self.stateLock.withLock {
                self.isActive = false
            }
        }
    }

    private func configureAndActivateOnQueue(forceReconfigure: Bool) -> (sampleRate: Double, success: Bool) {
        let session = AVAudioSession.sharedInstance()
        let needsConfigure = stateLock.withLock { !isConfigured || forceReconfigure }

        if needsConfigure {
            do {
                try session.setCategory(.playback, mode: .default, options: [])
            } catch {
                // Fallback to simple playback category without options.
                try? session.setCategory(.playback)
            }
            // Follow the device's native hardware sample rate (typically 48 kHz) to avoid
            // forced 44.1/48 kHz switching or engine rebuild glitches during transitions.
            try? session.setPreferredIOBufferDuration(AudioSessionManager.preferredIOBufferDuration)
            stateLock.withLock {
                isConfigured = true
            }
        }

        var activated = stateLock.withLock { isActive }
        if !activated || forceReconfigure {
            do {
                try session.setActive(true)
                activated = true
            } catch {
                activated = false
            }
        }

        let hardwareRate = session.sampleRate > 8_000 ? session.sampleRate : 48_000.0
        stateLock.withLock {
            isActive = activated
            cachedSampleRate = hardwareRate
        }
        return (hardwareRate, activated)
    }

    private func registerNotificationsIfNeeded() {
        let shouldRegister = stateLock.withLock { () -> Bool in
            if observersRegistered { return false }
            observersRegistered = true
            return true
        }
        guard shouldRegister else { return }

        let center = NotificationCenter.default

        let interruptionToken = center.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: nil,
            queue: nil
        ) { [weak self] notification in
            self?.handleInterruption(notification: notification)
        }

        let routeChangeToken = center.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: nil
        ) { [weak self] notification in
            self?.handleRouteChange(notification: notification)
        }

        let mediaResetToken = center.addObserver(
            forName: AVAudioSession.mediaServicesWereResetNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.handleMediaServicesReset()
        }

        stateLock.withLock {
            observerTokens = [interruptionToken, routeChangeToken, mediaResetToken]
        }
    }

    private func handleInterruption(notification: Notification) {
        guard let info = notification.userInfo,
              let rawType = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let interruptionType = AVAudioSession.InterruptionType(rawValue: rawType)
        else {
            return
        }

        switch interruptionType {
        case .began:
            stateLock.withLock {
                isActive = false
            }
            DispatchQueue.main.async { [weak self] in
                self?.onInterruption?(true)
            }

        case .ended:
            let rawOptions = info[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            let options = AVAudioSession.InterruptionOptions(rawValue: rawOptions)
            let shouldResume = options.contains(.shouldResume)

            sessionQueue.async { [weak self] in
                guard let self else { return }
                let result = self.configureAndActivateOnQueue(forceReconfigure: false)
                if result.success {
                    self.onRouteChanged?(result.sampleRate)
                }
                if shouldResume {
                    DispatchQueue.main.async { [weak self] in
                        self?.onInterruption?(false)
                    }
                }
            }

        @unknown default:
            break
        }
    }

    private func handleRouteChange(notification: Notification) {
        guard let info = notification.userInfo,
              let rawReason = info[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: rawReason)
        else {
            return
        }

        if reason == .oldDeviceUnavailable {
            DispatchQueue.main.async { [weak self] in
                self?.onInterruption?(true)
            }
        }

        sessionQueue.async { [weak self] in
            guard let self else { return }
            let session = AVAudioSession.sharedInstance()
            let hardwareRate = session.sampleRate > 8_000 ? session.sampleRate : 48_000.0
            self.stateLock.withLock {
                self.cachedSampleRate = hardwareRate
            }
            self.onRouteChanged?(hardwareRate)
        }
    }

    private func handleMediaServicesReset() {
        sessionQueue.async { [weak self] in
            guard let self else { return }
            self.stateLock.withLock {
                self.isConfigured = false
                self.isActive = false
            }
            let result = self.configureAndActivateOnQueue(forceReconfigure: true)
            self.onMediaServicesReset?(result.sampleRate)
        }
    }
}
