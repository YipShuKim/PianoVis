import SwiftUI
import UIKit

enum OrientationMode: String, CaseIterable {
    case auto
    case landscape
    case portrait

    var next: OrientationMode {
        switch self {
        case .auto: return .landscape
        case .landscape: return .portrait
        case .portrait: return .auto
        }
    }

    var systemImage: String {
        switch self {
        case .auto: return "rectangle.landscape.rotate"
        case .landscape: return "lock.rotation"
        case .portrait: return "iphone"
        }
    }

    func label(language: AppLanguage) -> String {
        switch self {
        case .auto: return language.text("native.autoOrientation")
        case .landscape: return language.text("native.landscape")
        case .portrait: return language.text("native.portrait")
        }
    }
}

@MainActor
final class OrientationManager: ObservableObject {
    static let shared = OrientationManager()

    @Published private(set) var mode: OrientationMode = .auto
    @Published private(set) var isCurrentlyLandscape: Bool = false

    private var requestedLaunchMode: OrientationMode?
    private var pendingUnlockGeneration: UInt64 = 0
    private var pendingUnlockTask: Task<Void, Never>?
    private var isRotatingBackToPortrait: Bool = false

    private init() {
        if let launchMode = Self.parseLaunchOrientationMode() {
            let isPad = UIDevice.current.userInterfaceIdiom == .pad
            self.mode = launchMode
            self.requestedLaunchMode = launchMode
            self.isCurrentlyLandscape = (launchMode == .landscape)
            AppDelegate.orientationLock = Self.mask(for: launchMode, isPad: isPad)
        }
        registerOrientationObserver()
        refreshCurrentOrientation()
    }

    private func registerOrientationObserver() {
        NotificationCenter.default.addObserver(
            forName: UIDevice.orientationDidChangeNotification,
            object: nil,
            queue: .main
        ) { _ in
            Task { @MainActor in
                OrientationManager.shared.handleDeviceOrientationDidChange()
            }
        }
    }

    private func handleDeviceOrientationDidChange() {
        refreshCurrentOrientation()
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 180_000_000)
            OrientationManager.shared.refreshCurrentOrientation()
        }
    }

    nonisolated static func parseLaunchOrientationMode() -> OrientationMode? {
        let args = ProcessInfo.processInfo.arguments
        var idx = 0
        while idx < args.count {
            if args[idx] == "-demoOrientation", idx + 1 < args.count {
                let raw = args[idx + 1].trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                if raw == "landscape" { return .landscape }
                if raw == "portrait" { return .portrait }
                if raw == "auto" { return .auto }
                idx += 2
                continue
            }
            idx += 1
        }
        return nil
    }

    nonisolated static func mask(for targetMode: OrientationMode, isPad: Bool = false) -> UIInterfaceOrientationMask {
        switch targetMode {
        case .auto:
            return isPad ? .all : .allButUpsideDown
        case .landscape:
            return .landscape
        case .portrait:
            return isPad ? [.portrait, .portraitUpsideDown] : .portrait
        }
    }

    var supportedMask: UIInterfaceOrientationMask {
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        return Self.mask(for: mode, isPad: isPad)
    }

    private func activeWindowScene() -> UIWindowScene? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.first(where: { $0.activationState == .foregroundActive })
            ?? scenes.first(where: { $0.activationState == .foregroundInactive })
            ?? scenes.first
    }

    private func cancelPendingUnlock() {
        pendingUnlockGeneration &+= 1
        pendingUnlockTask?.cancel()
        pendingUnlockTask = nil
        isRotatingBackToPortrait = false
    }

    func refreshCurrentOrientation() {
        guard !isRotatingBackToPortrait else { return }
        guard let scene = activeWindowScene() else { return }
        let interfaceOrientation = scene.interfaceOrientation
        guard interfaceOrientation != .unknown else { return }
        let landscape = interfaceOrientation.isLandscape
        if isCurrentlyLandscape != landscape {
            isCurrentlyLandscape = landscape
        }
    }

    func setMode(_ newMode: OrientationMode) {
        cancelPendingUnlock()
        mode = newMode
        let targetMask = supportedMask
        AppDelegate.orientationLock = targetMask
        switch newMode {
        case .landscape:
            isCurrentlyLandscape = true
        case .portrait:
            isCurrentlyLandscape = false
        case .auto:
            refreshCurrentOrientation()
        }
        applyGeometryUpdate(targetMode: newMode, supportedMask: targetMask)
    }

    func applyDemoOrientation(_ demoMode: OrientationMode) {
        requestedLaunchMode = demoMode
        setMode(demoMode)
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 200_000_000)
            self?.reapplyGeometryIfNeeded()
            try? await Task.sleep(nanoseconds: 550_000_000)
            self?.reapplyGeometryIfNeeded()
        }
    }

    func reapplyGeometryIfNeeded() {
        refreshCurrentOrientation()
        guard let targetMode = requestedLaunchMode else { return }
        cancelPendingUnlock()
        if mode != targetMode {
            mode = targetMode
        }
        let targetMask = supportedMask
        AppDelegate.orientationLock = targetMask
        if targetMode == .landscape {
            isCurrentlyLandscape = true
        } else if targetMode == .portrait {
            isCurrentlyLandscape = false
        }
        applyGeometryUpdate(targetMode: targetMode, supportedMask: targetMask)
    }

    private func notifySupportedOrientationsChanged() {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            for window in scene.windows {
                window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
            }
        }
    }

    private func applyGeometryUpdate(
        targetMode: OrientationMode,
        supportedMask: UIInterfaceOrientationMask
    ) {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            for window in scene.windows {
                window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
            }
            if #available(iOS 16.0, *) {
                let requestMask: UIInterfaceOrientationMask
                switch targetMode {
                case .landscape:
                    let current = scene.interfaceOrientation
                    if current == .landscapeLeft || current == .landscapeRight {
                        requestMask = .landscape
                    } else {
                        requestMask = .landscapeRight
                    }
                case .portrait:
                    requestMask = .portrait
                case .auto:
                    requestMask = supportedMask
                }
                let preferences = UIWindowScene.GeometryPreferences.iOS(interfaceOrientations: requestMask)
                scene.requestGeometryUpdate(preferences) { _ in }
            }
        }
    }

    private func rotateToPortraitThenReleaseToAuto() {
        cancelPendingUnlock()
        let token = pendingUnlockGeneration
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        let portraitLock: UIInterfaceOrientationMask = isPad ? [.portrait, .portraitUpsideDown] : .portrait
        let autoMask: UIInterfaceOrientationMask = isPad ? .all : .allButUpsideDown

        mode = .auto
        isCurrentlyLandscape = false
        isRotatingBackToPortrait = true
        AppDelegate.orientationLock = portraitLock

        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        for scene in scenes {
            for window in scene.windows {
                window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
            }
            if #available(iOS 16.0, *) {
                let preferences = UIWindowScene.GeometryPreferences.iOS(interfaceOrientations: .portrait)
                scene.requestGeometryUpdate(preferences) { _ in }
            }
        }

        pendingUnlockTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 500_000_000)
            guard let self, !Task.isCancelled, self.pendingUnlockGeneration == token else { return }
            self.pendingUnlockTask = nil
            self.isRotatingBackToPortrait = false
            guard self.mode == .auto else {
                self.refreshCurrentOrientation()
                return
            }
            AppDelegate.orientationLock = autoMask
            self.notifySupportedOrientationsChanged()
            self.refreshCurrentOrientation()
        }
    }

    func cycleMode() {
        requestedLaunchMode = nil
        setMode(mode.next)
    }

    func toggleOrientation() {
        requestedLaunchMode = nil
        let sceneIsLandscape: Bool
        if let scene = activeWindowScene(), scene.interfaceOrientation != .unknown {
            sceneIsLandscape = scene.interfaceOrientation.isLandscape
        } else {
            sceneIsLandscape = isCurrentlyLandscape
        }

        if sceneIsLandscape || mode == .landscape {
            rotateToPortraitThenReleaseToAuto()
        } else {
            cancelPendingUnlock()
            let token = pendingUnlockGeneration
            mode = .landscape
            isCurrentlyLandscape = true
            AppDelegate.orientationLock = .landscape

            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            for scene in scenes {
                for window in scene.windows {
                    window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations()
                }
                if #available(iOS 16.0, *) {
                    let preferences = UIWindowScene.GeometryPreferences.iOS(interfaceOrientations: .landscapeRight)
                    scene.requestGeometryUpdate(preferences) { _ in }
                }
            }

            pendingUnlockTask = Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: 500_000_000)
                guard let self, !Task.isCancelled, self.pendingUnlockGeneration == token else { return }
                self.pendingUnlockTask = nil
                self.refreshCurrentOrientation()
            }
        }
    }

    func toggleLandscapeLock() {
        toggleOrientation()
    }

    func resetToAutoIfNeeded() {
        guard requestedLaunchMode == nil else {
            refreshCurrentOrientation()
            return
        }
        // Keep an already-running landscape -> portrait return transition intact when teardown fires twice.
        if isRotatingBackToPortrait {
            return
        }

        let wasLandscapeLocked = (mode == .landscape)
        let sceneIsLandscape: Bool
        if let scene = activeWindowScene(), scene.interfaceOrientation != .unknown {
            sceneIsLandscape = scene.interfaceOrientation.isLandscape
        } else {
            sceneIsLandscape = isCurrentlyLandscape
        }

        cancelPendingUnlock()

        if wasLandscapeLocked && sceneIsLandscape {
            rotateToPortraitThenReleaseToAuto()
            return
        }

        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        mode = .auto
        AppDelegate.orientationLock = isPad ? .all : .allButUpsideDown
        notifySupportedOrientationsChanged()
        refreshCurrentOrientation()
    }
}
