import AVFoundation
import Foundation
import os.lock

/// Heap-backed `os_unfair_lock` wrapper safe for real-time audio synchronization.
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

    func tryLock() -> Bool {
        os_unfair_lock_trylock(lockStorage)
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

/// Manages `AVAudioSession` configuration, activation, and lifecycle notifications
/// exclusively on a dedicated serial background queue so the main thread is never blocked.
final class AudioSessionManager: @unchecked Sendable {
    static let shared = AudioSessionManager()

    private let sessionQueue = DispatchQueue(
        label: "com.ypw.pianovis.audiosession",
        qos: .userInitiated
    )
    private let stateLock = AudioUnfairLock()
    private var isConfigured = false
    private var isActive = false
    private var cachedSampleRate: Double = 44_100.0
    private var observersRegistered = false
    private var observerTokens: [NSObjectProtocol] = []

    /// Called on main thread: `true` = interrupted / pause playback, `false` = resumed.
    var onInterruption: ((Bool) -> Void)?
    /// Called on `sessionQueue` when hardware route changes (e.g. Bluetooth / speaker switch).
    var onRouteChanged: ((Double) -> Void)?
    /// Called on `sessionQueue` after `mediaServicesWereResetNotification` reconfigures session.
    var onMediaServicesReset: ((Double) -> Void)?

    var currentSampleRate: Double {
        stateLock.withLock { cachedSampleRate }
    }

    private init() {
        registerNotificationsIfNeeded()
    }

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
            try? session.setPreferredSampleRate(44_100.0)
            try? session.setPreferredIOBufferDuration(0.0116)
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

        let hardwareRate = session.sampleRate > 8_000 ? session.sampleRate : 44_100.0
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
            let hardwareRate = session.sampleRate > 8_000 ? session.sampleRate : 44_100.0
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
