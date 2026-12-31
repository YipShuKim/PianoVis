import Foundation
import SceneKit
import SwiftUI
import UIKit
import os
import simd

/// 60/120fps native SceneKit + Metal 3D grand piano stage hosting the 88-key grand piano,
/// chamfered glass waterfall cascade, 25-bone crystal translucent hands, concert lighting,
/// exact 38° vFov camera + portrait closed-form Z shift, dark/light theme sync, and
/// multi-touch key free play / glissando + 360° orbit + 2-finger pan/pinch + double-tap reset.
struct PianoStage3DView: UIViewRepresentable {
    let song: SongDefinition
    let engine: PlaybackEngine
    let settings: VisualizerSettings
    let manualActiveNotes: Set<Int>
    let manualPedal: Bool
    let onManualNoteOn: (Int, Double) -> Void
    let onManualNoteOff: (Int) -> Void
    var onFpsUpdate: ((Int) -> Void)? = nil
    var isDarkTheme: Bool = true
    var cameraResetNonce: Int = 0
    var initialViewportSize: CGSize = .zero
    var onCameraAdjusted: ((Bool) -> Void)? = nil

    func makeCoordinator() -> StageCoordinator {
        StageCoordinator(
            song: song,
            engine: engine,
            settings: settings,
            manualActiveNotes: manualActiveNotes,
            manualPedal: manualPedal,
            onManualNoteOn: onManualNoteOn,
            onManualNoteOff: onManualNoteOff,
            onFpsUpdate: onFpsUpdate,
            isDarkTheme: isDarkTheme,
            cameraResetNonce: cameraResetNonce,
            initialViewportSize: initialViewportSize,
            onCameraAdjusted: onCameraAdjusted
        )
    }

    func makeUIView(context: Context) -> InteractivePianoSCNView {
        let resolvedSize = StageCoordinator.resolveInitialViewport(initialViewportSize)
        let options: [String: Any] = [
            SCNView.Option.preferredRenderingAPI.rawValue: SCNRenderingAPI.metal.rawValue,
        ]
        let view = InteractivePianoSCNView(frame: CGRect(origin: .zero, size: resolvedSize), options: options)
        view.backgroundColor = isDarkTheme
            ? UIColor(red: 9.0 / 255.0, green: 12.0 / 255.0, blue: 20.0 / 255.0, alpha: 1.0)
            : UIColor(red: 230.0 / 255.0, green: 234.0 / 255.0, blue: 242.0 / 255.0, alpha: 1.0)
        view.antialiasingMode = .none
        view.isJitteringEnabled = false
        view.isTemporalAntialiasingEnabled = false
        view.isMultipleTouchEnabled = true
        view.autoenablesDefaultLighting = false
        view.allowsCameraControl = false
        view.rendersContinuously = true
        view.isPlaying = true
        view.preferredFramesPerSecond = 120
        view.primeInitialViewport(resolvedSize)
        view.scene = context.coordinator.scene
        view.pointOfView = context.coordinator.cameraNode
        view.delegate = context.coordinator

        view.onKeyTouchDown = { midi, velocity in
            context.coordinator.handleKeyTouchDown(midi: midi, velocity: velocity)
        }
        view.onKeyTouchUp = { midi in
            context.coordinator.handleKeyTouchUp(midi: midi)
        }
        view.onCameraOrbitDrag = { dx, dy in
            context.coordinator.applyUserOrbitDelta(dx: dx, dy: dy)
        }
        view.onCameraTwoFingerGesture = { scaleDelta, panDx, panDy in
            context.coordinator.applyUserTwoFingerDelta(scale: scaleDelta, panDx: panDx, panDy: panDy)
        }
        view.onCameraGestureActiveChanged = { active in
            context.coordinator.setUserCameraGestureActive(active)
        }
        view.onCameraReset = {
            context.coordinator.resetUserCamera()
        }
        view.onViewportSizeChanged = { size in
            context.coordinator.updateViewportSize(size)
        }
        view.onInteractionWake = {
            context.coordinator.wakeRenderLoop()
        }

        context.coordinator.attachView(view)
        return view
    }

    func updateUIView(_ uiView: InteractivePianoSCNView, context: Context) {
        context.coordinator.updateFromSwiftUI(
            song: song,
            engine: engine,
            settings: settings,
            manualActiveNotes: manualActiveNotes,
            manualPedal: manualPedal,
            onManualNoteOn: onManualNoteOn,
            onManualNoteOff: onManualNoteOff,
            onFpsUpdate: onFpsUpdate,
            isDarkTheme: isDarkTheme,
            cameraResetNonce: cameraResetNonce,
            onCameraAdjusted: onCameraAdjusted
        )
    }

    static func dismantleUIView(_ uiView: InteractivePianoSCNView, coordinator: StageCoordinator) {
        uiView.onKeyTouchDown = nil
        uiView.onKeyTouchUp = nil
        uiView.onCameraOrbitDrag = nil
        uiView.onCameraTwoFingerGesture = nil
        uiView.onCameraGestureActiveChanged = nil
        uiView.onCameraReset = nil
        uiView.onViewportSizeChanged = nil
        uiView.onInteractionWake = nil
        coordinator.detachView()
        uiView.delegate = nil
        uiView.isPlaying = false
        uiView.rendersContinuously = false
    }
}

// MARK: - Multi-Touch Interactive Metal SCNView

final class InteractivePianoSCNView: SCNView {
    var onKeyTouchDown: ((Int, Double) -> Void)?
    var onKeyTouchUp: ((Int) -> Void)?
    var onCameraOrbitDrag: ((CGFloat, CGFloat) -> Void)?
    var onCameraTwoFingerGesture: ((CGFloat, CGFloat, CGFloat) -> Void)?
    var onCameraGestureActiveChanged: ((Bool) -> Void)?
    var onCameraReset: (() -> Void)?
    var onViewportSizeChanged: ((CGSize) -> Void)?
    var onInteractionWake: (() -> Void)?

    private static let maxBackingPixels: CGFloat = 2_400_000
    private var lastReportedBoundsSize: CGSize = .zero
    private var allTouches: [ObjectIdentifier: CGPoint] = [:]
    private var touchOrder: [ObjectIdentifier] = []
    private var activeKeyTouches: [ObjectIdentifier: Int] = [:]
    private var orbitTouchId: ObjectIdentifier?
    private var orbitStartPoint: CGPoint = .zero
    private var lastOrbitPoint: CGPoint = .zero
    private var orbitTotalDragDistance: CGFloat = 0
    private var orbitDragEngaged: Bool = false
    private var twoFingerGestureActive: Bool = false
    private var pinchPairIds: (ObjectIdentifier, ObjectIdentifier)?
    private var lastPinchDistance: CGFloat = 0
    private var lastPinchMidpoint: CGPoint = .zero
    private var lastEmptyTapTime: TimeInterval = 0
    private var lastEmptyTapPoint: CGPoint = .zero
    private var cameraGestureActiveReported: Bool = false

    override func didMoveToWindow() {
        super.didMoveToWindow()
        updateContentScaleIfNeeded()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        updateContentScaleIfNeeded()
        let size = bounds.size
        if size.width > 10 && size.height > 10 && size != lastReportedBoundsSize {
            let hadPrevious = lastReportedBoundsSize.width > 10 && lastReportedBoundsSize.height > 10
            let majorResize = hadPrevious && (
                abs(size.width - lastReportedBoundsSize.width) > 20
                    || abs(size.height - lastReportedBoundsSize.height) > 20
            )
            lastReportedBoundsSize = size
            if majorResize {
                cancelActiveCameraGestures()
            }
            onViewportSizeChanged?(size)
        }
    }

    func primeInitialViewport(_ size: CGSize) {
        guard size.width > 10, size.height > 10 else { return }
        lastReportedBoundsSize = size
        updateContentScaleIfNeeded(for: size)
    }

    private func updateContentScaleIfNeeded(for explicitSize: CGSize? = nil) {
        let targetSize = explicitSize ?? bounds.size
        guard targetSize.width > 10, targetSize.height > 10 else { return }
        let nativeScale = window?.screen.scale ?? UIScreen.main.scale
        let area = max(1.0, targetSize.width * targetSize.height)
        let idealScale = min(nativeScale, max(2.0, sqrt(Self.maxBackingPixels / area)))
        let quantized = (idealScale * 20.0).rounded() / 20.0
        if abs(contentScaleFactor - quantized) > 0.04 {
            contentScaleFactor = quantized
        }
    }

    func cancelActiveCameraGestures() {
        let nonKeyIds = touchOrder.filter { activeKeyTouches[$0] == nil }
        for tid in nonKeyIds {
            allTouches.removeValue(forKey: tid)
        }
        touchOrder.removeAll { allTouches[$0] == nil }
        orbitTouchId = nil
        orbitTotalDragDistance = 0
        orbitDragEngaged = false
        twoFingerGestureActive = false
        pinchPairIds = nil
        lastPinchDistance = 0
        lastEmptyTapTime = 0
        setCameraGestureActive(false)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        onInteractionWake?()
        // Track ALL touches uniformly so a 2nd finger landing anywhere (even if finger 1
        // started on a piano key) immediately promotes to 2-finger pinch + pan (PianoSceneManager.ts L735-761).
        var newlyAdded: [(ObjectIdentifier, CGPoint)] = []
        newlyAdded.reserveCapacity(touches.count)
        for touch in touches {
            let tid = ObjectIdentifier(touch)
            let point = touch.location(in: self)
            if allTouches[tid] == nil {
                touchOrder.append(tid)
            }
            allTouches[tid] = point
            newlyAdded.append((tid, point))
        }

        if allTouches.count >= 2 {
            // Immediately cancel any active single-finger piano note or single-finger orbit
            cancelActiveKeyTouches()
            orbitTouchId = nil
            orbitTotalDragDistance = 0
            orbitDragEngaged = false
            lastEmptyTapTime = 0
            let wasTwoFinger = twoFingerGestureActive
            twoFingerGestureActive = true
            setCameraGestureActive(true)
            if !wasTwoFinger || pinchPairIds == nil {
                initPinchState()
            }
            return
        }

        // After a 2-finger gesture begins, wait until ALL fingers lift before starting a new 1-finger gesture
        if twoFingerGestureActive {
            return
        }

        guard let (tid, point) = newlyAdded.first else { return }

        // Single-finger touch on piano keys plays notes & glissando normally
        if let hit = hitTestKey(at: point) {
            lastEmptyTapTime = 0
            activeKeyTouches[tid] = hit.midi
            onKeyTouchDown?(hit.midi, hit.velocity)
            return
        }

        // Single-finger touch on empty stage area starts unbounded 360° orbit (double-tap validated on release)
        orbitTouchId = tid
        orbitStartPoint = point
        lastOrbitPoint = point
        orbitTotalDragDistance = 0
        orbitDragEngaged = false
        setCameraGestureActive(true)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        var anyTrackedTouchMoved = false
        for touch in touches {
            let tid = ObjectIdentifier(touch)
            guard allTouches[tid] != nil else { continue }
            allTouches[tid] = touch.location(in: self)
            anyTrackedTouchMoved = true
        }

        // Two-finger pinch zoom + camera-relative pan (PianoSceneManager.ts L814-844)
        if allTouches.count >= 2 {
            guard anyTrackedTouchMoved else { return }
            if pinchPairIds == nil {
                initPinchState()
            }
            guard let pair = pinchPairIds,
                  let a = allTouches[pair.0],
                  let b = allTouches[pair.1] else {
                initPinchState()
                return
            }
            let dist = max(1.0, hypot(b.x - a.x, b.y - a.y))
            let mid = CGPoint(x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5)
            if lastPinchDistance > 0 {
                let ratio = lastPinchDistance / dist
                let panDx = mid.x - lastPinchMidpoint.x
                let panDy = mid.y - lastPinchMidpoint.y
                onCameraTwoFingerGesture?(ratio, panDx, panDy)
            }
            lastPinchDistance = dist
            lastPinchMidpoint = mid
            return
        }

        // Lifting one finger from a 2-finger gesture must not jump-orbit with the remaining finger
        if twoFingerGestureActive {
            return
        }

        for touch in touches {
            let tid = ObjectIdentifier(touch)
            guard let point = allTouches[tid] else { continue }

            // Active 1-finger empty-space orbit drag
            if orbitTouchId == tid {
                let dx = point.x - lastOrbitPoint.x
                let dy = point.y - lastOrbitPoint.y
                lastOrbitPoint = point
                orbitTotalDragDistance += hypot(dx, dy)
                if !orbitDragEngaged && orbitTotalDragDistance >= 3.0 {
                    orbitDragEngaged = true
                }
                if orbitDragEngaged && (abs(dx) > 1e-4 || abs(dy) > 1e-4) {
                    onCameraOrbitDrag?(dx, dy)
                }
                continue
            }

            // Active 1-finger piano key glissando
            if let prevMidi = activeKeyTouches[tid] {
                if let hit = hitTestKey(at: point) {
                    if hit.midi != prevMidi {
                        onKeyTouchUp?(prevMidi)
                        activeKeyTouches[tid] = hit.midi
                        onKeyTouchDown?(hit.midi, hit.velocity)
                    }
                } else {
                    activeKeyTouches.removeValue(forKey: tid)
                    onKeyTouchUp?(prevMidi)
                }
            }
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        releaseTouches(touches, cancelled: false)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        releaseTouches(touches, cancelled: true)
    }

    private func setCameraGestureActive(_ active: Bool) {
        guard active != cameraGestureActiveReported else { return }
        cameraGestureActiveReported = active
        onCameraGestureActiveChanged?(active)
    }

    private func cancelActiveKeyTouches() {
        for midi in activeKeyTouches.values {
            onKeyTouchUp?(midi)
        }
        activeKeyTouches.removeAll(keepingCapacity: true)
    }

    private func releaseTouches(_ touches: Set<UITouch>, cancelled: Bool) {
        let wasTwoFinger = twoFingerGestureActive
        var endedOrbitPoint: CGPoint?
        var endedOrbitStart: CGPoint = .zero
        var endedOrbitTravel: CGFloat = 0

        for touch in touches {
            let tid = ObjectIdentifier(touch)
            let point = touch.location(in: self)
            allTouches.removeValue(forKey: tid)
            touchOrder.removeAll { $0 == tid }

            if let midi = activeKeyTouches.removeValue(forKey: tid) {
                onKeyTouchUp?(midi)
            }
            if orbitTouchId == tid {
                endedOrbitPoint = point
                endedOrbitStart = orbitStartPoint
                endedOrbitTravel = orbitTotalDragDistance
                orbitTouchId = nil
                orbitTotalDragDistance = 0
                orbitDragEngaged = false
            }
        }

        // Strict double-tap empty-space reset: ONLY when total drag displacement < 8pt
        if let endPoint = endedOrbitPoint {
            let netDisplacement = hypot(endPoint.x - endedOrbitStart.x, endPoint.y - endedOrbitStart.y)
            if !cancelled && !wasTwoFinger && allTouches.isEmpty && endedOrbitTravel < 8.0 && netDisplacement < 8.0 {
                let now = CACurrentMediaTime()
                let distFromLastTap = hypot(endPoint.x - lastEmptyTapPoint.x, endPoint.y - lastEmptyTapPoint.y)
                if now - lastEmptyTapTime < 0.35 && distFromLastTap < 44.0 {
                    lastEmptyTapTime = 0
                    onCameraReset?()
                } else {
                    lastEmptyTapTime = now
                    lastEmptyTapPoint = endPoint
                }
            } else {
                lastEmptyTapTime = 0
            }
        } else if cancelled {
            lastEmptyTapTime = 0
        }

        if allTouches.count < 2 {
            lastPinchDistance = 0
            pinchPairIds = nil
        } else {
            let pairStillValid: Bool
            if let pair = pinchPairIds {
                pairStillValid = allTouches[pair.0] != nil && allTouches[pair.1] != nil
            } else {
                pairStillValid = false
            }
            if !pairStillValid {
                initPinchState()
            }
        }

        if allTouches.isEmpty {
            twoFingerGestureActive = false
            orbitTouchId = nil
            orbitTotalDragDistance = 0
            orbitDragEngaged = false
            pinchPairIds = nil
            lastPinchDistance = 0
            setCameraGestureActive(false)
        }
    }

    private func initPinchState() {
        let validIds = touchOrder.filter { allTouches[$0] != nil }
        guard validIds.count >= 2,
              let a = allTouches[validIds[0]],
              let b = allTouches[validIds[1]] else {
            pinchPairIds = nil
            lastPinchDistance = 0
            return
        }
        pinchPairIds = (validIds[0], validIds[1])
        lastPinchDistance = max(1.0, hypot(b.x - a.x, b.y - a.y))
        lastPinchMidpoint = CGPoint(x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5)
    }

    private func hitTestKey(at point: CGPoint) -> (midi: Int, velocity: Double)? {
        let near = unprojectPoint(SCNVector3(Float(point.x), Float(point.y), 0.0))
        let far = unprojectPoint(SCNVector3(Float(point.x), Float(point.y), 1.0))
        let origin = SIMD3<Float>(near.x, near.y, near.z)
        let dir = SIMD3<Float>(far.x - near.x, far.y - near.y, far.z - near.z)
        guard abs(dir.y) > 1e-6 else { return nil }

        func intersectPlane(y: Float) -> SIMD3<Float>? {
            let t = (y - origin.y) / dir.y
            guard t >= 0.0 && t <= 1.0 else { return nil }
            return origin + dir * t
        }

        // 1. Check raised black-key top plane first so sharp/flat keys win over white keys behind them
        let blackTopY = PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight
        if let blackHit = intersectPlane(y: blackTopY),
           blackHit.z >= PianoStageMetrics.keyBackZ - 0.02,
           blackHit.z <= PianoStageMetrics.blackKeyFrontZ + 0.02
        {
            var bestSpec: PianoStageMetrics.KeyGeometrySpec? = nil
            var bestDist = Float.greatestFiniteMagnitude
            let halfBlack = PianoStageMetrics.blackKeyWidth * 0.5 + 0.010
            for spec in PianoStageMetrics.allKeySpecs where spec.isBlack {
                let d = abs(blackHit.x - spec.x)
                if d <= halfBlack && d < bestDist {
                    bestDist = d
                    bestSpec = spec
                }
            }
            if let hitSpec = bestSpec {
                let zNorm = Double(max(
                    0,
                    min(1, (blackHit.z - PianoStageMetrics.keyBackZ) / (PianoStageMetrics.keyFrontZ - PianoStageMetrics.keyBackZ))
                ))
                return (hitSpec.midi, 0.48 + zNorm * 0.44)
            }
        }

        // 2. Check white-key top plane
        if let whiteHit = intersectPlane(y: PianoStageMetrics.whiteKeyTopY),
           whiteHit.z >= PianoStageMetrics.keyBackZ - 0.02,
           whiteHit.z <= PianoStageMetrics.keyFrontZ + 0.03,
           whiteHit.x >= PianoStageMetrics.keyMinX - 0.04,
           whiteHit.x <= PianoStageMetrics.keyMaxX + 0.04
        {
            var bestSpec: PianoStageMetrics.KeyGeometrySpec? = nil
            var bestDist = Float.greatestFiniteMagnitude
            let halfPitch = PianoStageMetrics.whiteKeyPitch * 0.5 + 0.012
            for spec in PianoStageMetrics.allKeySpecs where !spec.isBlack {
                let d = abs(whiteHit.x - spec.x)
                if d <= halfPitch && d < bestDist {
                    bestDist = d
                    bestSpec = spec
                }
            }
            if let hitSpec = bestSpec {
                let zNorm = Double(max(
                    0,
                    min(1, (whiteHit.z - PianoStageMetrics.keyBackZ) / (PianoStageMetrics.keyFrontZ - PianoStageMetrics.keyBackZ))
                ))
                return (hitSpec.midi, 0.48 + zNorm * 0.44)
            }
        }

        return nil
    }
}

// MARK: - SceneKit Coordinator & 60/120fps Render Loop

final class StageCoordinator: NSObject, SCNSceneRendererDelegate {
    private static let userZoomMin: Float = 0.52
    private static let userZoomMax: Float = 1.65
    private static let userPanXLimit: Float = PianoStageMetrics.keyboardTotalWidth * 0.45
    private static let userPanZLimit: Float = 6.0
    private static let cameraPitchMin: Float = 0.06
    private static let cameraPitchMax: Float = 1.54
    private static let cameraDistMin: Float = 2.6
    private static let cameraDistMax: Float = 48.0
    private static let unifiedVerticalFovDeg: Float = 38.0
    private static let worldUp = SCNVector3(0, 1, 0)

    /// Aligns a node toward `target` with fixed world Y-up `(0, 1, 0)` instead of
    /// SceneKit's 1-argument `look(at:)` (which reuses the node's tilted `self.worldUp`
    /// and accumulates permanent horizon roll during horizontal 360° orbits).
    private static func orientNode(_ node: SCNNode, toward target: SIMD3<Float>) {
        node.look(
            at: SCNVector3(target.x, target.y, target.z),
            up: Self.worldUp,
            localFront: SCNNode.localFront
        )
    }

    let scene = SCNScene()
    let cameraNode = SCNNode()

    private let keyboardNode = PianoKeyboard3DNode()
    private let waterfallNode = WaterfallNotes3DNode()
    private let handsNode = TranslucentHands3DNode()
    private let ambientLightNode = SCNNode()
    private let keyLightNode = SCNNode()
    private let rimLightNode = SCNNode()

    private weak var scnView: InteractivePianoSCNView?
    private var thermalObserverToken: NSObjectProtocol?
    private var bgObserverToken: NSObjectProtocol?
    private var fgObserverToken: NSObjectProtocol?
    private var isAppInBackground: Bool {
        stateLock.withLock { $0.isAppInBackground }
    }
    var isRenderLoopPausedForBackground: Bool { isAppInBackground }
    private var canRender: Bool {
        stateLock.withLock { !$0.isTornDown && !$0.isAppInBackground }
    }

    private let stateLock = OSAllocatedUnfairLock(initialState: StageSyncState())

    private struct StageSyncState {
        weak var liveState: LiveFrameState?
        var song: SongDefinition?
        var settings: VisualizerSettings?
        var manualActiveNotes: Set<Int> = []
        var manualPedal: Bool = false
        var isDarkTheme: Bool = true
        var hasFpsCallback: Bool = false
        var isTornDown: Bool = false
        var isAppInBackground: Bool = false
        var viewportSize: CGSize = .zero
        var viewportChangedCount: Int = 0
        var targetUserZoom: Float = 1.0
        var targetUserPanX: Float = 0.0
        var targetUserPanZ: Float = 0.0
        var targetUserYawDelta: Float = 0.0
        var targetUserPitchDelta: Float = 0.0
        var userGestureActive: Bool = false
        var baseYawHint: Float = 0.0
        var basePitchHint: Float = 0.85
        var resetRequested: Bool = false
        var resetGeneration: Int = 0
        var wakeGeneration: UInt64 = 1
    }

    private var onManualNoteOn: (Int, Double) -> Void
    private var onManualNoteOff: (Int) -> Void
    private var onFpsUpdate: ((Int) -> Void)?
    private var onCameraAdjusted: ((Bool) -> Void)?
    private var lastCameraResetNonce: Int
    private var lastReportedAdjusted: Bool = false

    // Render-thread state
    private var lastRenderTime: TimeInterval = 0
    private var lastRenderActivityTime: TimeInterval = 0
    private var lastRenderedBeat: Double = -1
    private var lastHandledWakeGeneration: UInt64 = 0
    private var lastAppliedLightIntensity: CGFloat = -1
    private var currentLightIntensity: CGFloat = 780.0
    private var lastBaseYawHint: Float = .nan
    private var lastBasePitchHint: Float = .nan
    private var lastAppliedCamPos = SIMD3<Float>(repeating: .nan)
    private var lastAppliedLookAt = SIMD3<Float>(repeating: .nan)
    private var elapsedPlayTime: Float = 0
    private var lastSongId: String = ""
    var currentLoadedSongId: String { lastSongId }
    var currentWaterfallSongId: String { waterfallNode.currentSongId }
    private var lastMode: VisualMode?
    private var lastCameraPreset: CameraPreset?
    private var lastAppliedThemeDark: Bool?
    private var lastAppliedViewportCount: Int = -1
    private var songCenterX: Float = -0.3
    private var songSpanWidth: Float = 7.2
    private var keyLightBaseIntensity: CGFloat = 780.0

    private var currentUserZoom: Float = 1.0
    private var currentUserPanX: Float = 0.0
    private var currentUserPanZ: Float = 0.0
    private var currentUserYawDelta: Float = 0.0
    private var currentUserPitchDelta: Float = 0.0

    private var currentCamPos = SIMD3<Float>(-0.3, 10.1, 4.1)
    private var currentLookAt = SIMD3<Float>(-0.3, 0.3, -1.75)
    private var smoothedBasePos = SIMD3<Float>(-0.3, 10.1, 4.1)
    private var smoothedBaseLookAt = SIMD3<Float>(-0.3, 0.3, -1.75)
    private var currentVFovDeg: Float = StageCoordinator.unifiedVerticalFovDeg
    private var lastHandledResetGeneration: Int = 0
    private var cameraInitialized: Bool = false

    #if DEBUG
    private let auditTransitionEnabled: Bool = ProcessInfo.processInfo.arguments.contains("-demoAuditTransition")
    private var auditFirstFrameTime: TimeInterval = 0
    private var auditInitialCamPos = SIMD3<Float>(repeating: 0)
    private var auditMaxCamDelta: Float = 0
    private var auditLoggedMarks: Set<Int> = []
    #endif

    static func resolveInitialViewport(_ size: CGSize) -> CGSize {
        if size.width > 10 && size.height > 10 {
            return size
        }
        return UIScreen.main.bounds.size
    }

    // Throttled FPS tracker
    private var fpsWindowStart: TimeInterval = 0
    private var fpsFrameCount: Int = 0
    private var lastReportedFps: Int = -1

    init(
        song: SongDefinition,
        engine: PlaybackEngine,
        settings: VisualizerSettings,
        manualActiveNotes: Set<Int>,
        manualPedal: Bool,
        onManualNoteOn: @escaping (Int, Double) -> Void,
        onManualNoteOff: @escaping (Int) -> Void,
        onFpsUpdate: ((Int) -> Void)?,
        isDarkTheme: Bool,
        cameraResetNonce: Int,
        initialViewportSize: CGSize = .zero,
        onCameraAdjusted: ((Bool) -> Void)?
    ) {
        dispatchPrecondition(condition: .onQueue(.main))
        self.onManualNoteOn = onManualNoteOn
        self.onManualNoteOff = onManualNoteOff
        self.onFpsUpdate = onFpsUpdate
        self.onCameraAdjusted = onCameraAdjusted
        self.lastCameraResetNonce = cameraResetNonce
        super.init()

        let resolvedSize = Self.resolveInitialViewport(initialViewportSize)
        stateLock.withLock { box in
            box.liveState = engine.liveState
            box.hasFpsCallback = onFpsUpdate != nil
            box.song = song
            box.settings = settings
            box.manualActiveNotes = manualActiveNotes
            box.manualPedal = manualPedal
            box.isDarkTheme = isDarkTheme
            box.viewportSize = resolvedSize
            box.viewportChangedCount = 0
        }
        lastAppliedViewportCount = 0

        setupSceneAndLighting(isDark: isDarkTheme)
        applySongBounds(song: song, settings: settings, snapCamera: true)
        #if DEBUG
        if auditTransitionEnabled {
            auditInitialCamPos = currentCamPos
            print(String(
                format: "[TRANSITION_AUDIT] event=init viewport=%.1fx%.1f cam=(%.3f,%.3f,%.3f) look=(%.3f,%.3f,%.3f) fov=%.1f",
                resolvedSize.width, resolvedSize.height,
                currentCamPos.x, currentCamPos.y, currentCamPos.z,
                currentLookAt.x, currentLookAt.y, currentLookAt.z,
                Self.unifiedVerticalFovDeg
            ))
            fflush(stdout)
        }
        #endif
        engine.liveState.onStateMutation = { [weak self] in
            self?.wakeRenderLoop()
        }
    }

    deinit {
        if let token = thermalObserverToken {
            NotificationCenter.default.removeObserver(token)
        }
        if let token = bgObserverToken {
            NotificationCenter.default.removeObserver(token)
        }
        if let token = fgObserverToken {
            NotificationCenter.default.removeObserver(token)
        }
    }

    func attachView(_ view: InteractivePianoSCNView) {
        dispatchPrecondition(condition: .onQueue(.main))
        guard !stateLock.withLock({ $0.isTornDown }) else { return }
        scnView = view
        let size = view.bounds.size
        let currentlyBackground = (UIApplication.shared.applicationState == .background)
        stateLock.withLock { box in
            box.isAppInBackground = currentlyBackground
            if size.width > 10 && size.height > 10 {
                let changed = abs(box.viewportSize.width - size.width) > 0.5
                    || abs(box.viewportSize.height - size.height) > 0.5
                if changed {
                    box.viewportSize = size
                    box.viewportChangedCount += 1
                }
            }
        }
        applyThermalFrameRate(to: view)
        if thermalObserverToken == nil {
            thermalObserverToken = NotificationCenter.default.addObserver(
                forName: ProcessInfo.thermalStateDidChangeNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                guard let self, let view = self.scnView else { return }
                self.applyThermalFrameRate(to: view)
            }
        }
        if bgObserverToken == nil {
            bgObserverToken = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                guard let self else { return }
                self.stateLock.withLock { box in
                    box.isAppInBackground = true
                }
                self.scnView?.rendersContinuously = false
                self.scnView?.isPlaying = false
            }
        }
        if fgObserverToken == nil {
            fgObserverToken = NotificationCenter.default.addObserver(
                forName: UIApplication.willEnterForegroundNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                guard let self else { return }
                self.stateLock.withLock { box in
                    guard !box.isTornDown else { return }
                    box.isAppInBackground = false
                }
                self.wakeRenderLoop()
            }
        }
        if currentlyBackground {
            view.rendersContinuously = false
            view.isPlaying = false
        } else {
            wakeRenderLoop()
        }
    }

    func detachView() {
        dispatchPrecondition(condition: .onQueue(.main))
        let liveState = stateLock.withLock { box -> LiveFrameState? in
            box.isTornDown = true
            box.isAppInBackground = true
            box.hasFpsCallback = false
            let liveState = box.liveState
            box.liveState = nil
            return liveState
        }
        liveState?.onStateMutation = nil
        onFpsUpdate = nil
        onCameraAdjusted = nil
        onManualNoteOn = { _, _ in }
        onManualNoteOff = { _ in }
        if let token = thermalObserverToken {
            NotificationCenter.default.removeObserver(token)
            thermalObserverToken = nil
        }
        if let token = bgObserverToken {
            NotificationCenter.default.removeObserver(token)
            bgObserverToken = nil
        }
        if let token = fgObserverToken {
            NotificationCenter.default.removeObserver(token)
            fgObserverToken = nil
        }
        scnView = nil
    }

    func updateViewportSize(_ size: CGSize) {
        stateLock.withLock { box in
            if box.viewportSize != size {
                box.viewportSize = size
                box.viewportChangedCount += 1
                box.wakeGeneration &+= 1
            }
        }
        wakeRenderLoop()
    }

    private func applyThermalFrameRate(to view: InteractivePianoSCNView) {
        let state = ProcessInfo.processInfo.thermalState
        let targetFps: Int
        switch state {
        case .critical:
            targetFps = 45
        case .serious:
            targetFps = 60
        case .nominal, .fair:
            targetFps = 120
        @unknown default:
            targetFps = 120
        }
        if view.preferredFramesPerSecond != targetFps {
            view.preferredFramesPerSecond = targetFps
        }
    }

    func wakeRenderLoop() {
        let shouldWake = stateLock.withLock { box -> Bool in
            guard !box.isTornDown else { return false }
            box.wakeGeneration &+= 1
            return !box.isAppInBackground
        }
        guard shouldWake else { return }
        let applyWake: () -> Void = { [weak self] in
            guard let self, self.canRender, let view = self.scnView else { return }
            self.applyThermalFrameRate(to: view)
            if !view.rendersContinuously {
                view.rendersContinuously = true
            }
            if !view.isPlaying {
                view.isPlaying = true
            }
        }
        if Thread.isMainThread {
            applyWake()
        } else {
            DispatchQueue.main.async(execute: applyWake)
        }
    }

    private func pauseRenderLoopIfIdle(expectedWakeGeneration: UInt64) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let view = self.scnView else { return }
            let (canSleep, liveState) = self.stateLock.withLock { box in
                (!box.isTornDown && box.wakeGeneration == expectedWakeGeneration
                    && box.manualActiveNotes.isEmpty
                    && !box.userGestureActive, box.liveState)
            }
            guard canSleep else { return }
            let livePlaying = liveState?.readRenderSnapshot().isPlaying ?? false
            guard !livePlaying else { return }
            view.rendersContinuously = false
            view.isPlaying = false
        }
    }

    func updateFromSwiftUI(
        song: SongDefinition,
        engine: PlaybackEngine,
        settings: VisualizerSettings,
        manualActiveNotes: Set<Int>,
        manualPedal: Bool,
        onManualNoteOn: @escaping (Int, Double) -> Void,
        onManualNoteOff: @escaping (Int) -> Void,
        onFpsUpdate: ((Int) -> Void)?,
        isDarkTheme: Bool,
        cameraResetNonce: Int,
        onCameraAdjusted: ((Bool) -> Void)?
    ) {
        dispatchPrecondition(condition: .onQueue(.main))
        guard !stateLock.withLock({ $0.isTornDown }) else { return }
        let previousLiveState = stateLock.withLock { $0.liveState }
        if previousLiveState !== engine.liveState {
            previousLiveState?.onStateMutation = nil
        }
        engine.liveState.onStateMutation = { [weak self] in
            self?.wakeRenderLoop()
        }
        self.onManualNoteOn = onManualNoteOn
        self.onManualNoteOff = onManualNoteOff
        self.onFpsUpdate = onFpsUpdate
        self.onCameraAdjusted = onCameraAdjusted

        if let view = scnView {
            let bg = isDarkTheme
                ? UIColor(red: 9.0 / 255.0, green: 12.0 / 255.0, blue: 20.0 / 255.0, alpha: 1.0)
                : UIColor(red: 230.0 / 255.0, green: 234.0 / 255.0, blue: 242.0 / 255.0, alpha: 1.0)
            if view.backgroundColor != bg {
                view.backgroundColor = bg
            }
        }

        let triggerReset = cameraResetNonce != lastCameraResetNonce
        lastCameraResetNonce = cameraResetNonce

        let currentSize = scnView?.bounds.size ?? .zero
        let (presetChanged, needsWake): (Bool, Bool) = stateLock.withLock { box in
            let didChangeSong = box.song?.id != song.id
            let didChangeSettings = box.settings != settings
            let didChangePreset = box.settings != nil && box.settings?.cameraPreset != settings.cameraPreset
            let didChangeTheme = box.isDarkTheme != isDarkTheme
            let didChangeManual = box.manualActiveNotes != manualActiveNotes || box.manualPedal != manualPedal
            box.liveState = engine.liveState
            box.hasFpsCallback = onFpsUpdate != nil
            box.song = song
            box.settings = settings
            box.manualActiveNotes = manualActiveNotes
            box.manualPedal = manualPedal
            box.isDarkTheme = isDarkTheme
            if currentSize.width > 10 && currentSize.height > 10 && box.viewportSize != currentSize {
                box.viewportSize = currentSize
                box.viewportChangedCount += 1
            }
            return (didChangePreset, didChangeSong || didChangeSettings || didChangeTheme || didChangeManual || triggerReset)
        }

        if triggerReset || presetChanged {
            scnView?.cancelActiveCameraGestures()
            resetUserCamera()
        } else if needsWake {
            wakeRenderLoop()
        }
    }

    func handleKeyTouchDown(midi: Int, velocity: Double) {
        onManualNoteOn(midi, velocity)
    }

    func handleKeyTouchUp(midi: Int) {
        onManualNoteOff(midi)
    }

    func setUserCameraGestureActive(_ active: Bool) {
        stateLock.withLock { box in
            box.userGestureActive = active
            if active {
                box.wakeGeneration &+= 1
            }
        }
        if active {
            wakeRenderLoop()
        }
    }

    func applyUserOrbitDelta(dx: CGFloat, dy: CGFloat) {
        let adjusted: Bool = stateLock.withLock { box in
            // Unbounded 360-degree horizontal orbit + clamped vertical pitch (matches PianoSceneManager.ts L857-861)
            box.targetUserYawDelta -= Float(dx) * 0.0045
            let minDelta = Self.cameraPitchMin - box.basePitchHint
            let maxDelta = Self.cameraPitchMax - box.basePitchHint
            box.targetUserPitchDelta = max(minDelta, min(maxDelta, box.targetUserPitchDelta + Float(dy) * 0.0034))
            box.wakeGeneration &+= 1
            return Self.isCameraAdjusted(box)
        }
        wakeRenderLoop()
        notifyCameraAdjustedIfNeeded(adjusted)
    }

    func applyUserTwoFingerDelta(scale: CGFloat, panDx: CGFloat, panDy: CGFloat) {
        let adjusted: Bool = stateLock.withLock { box in
            box.targetUserZoom = max(Self.userZoomMin, min(Self.userZoomMax, box.targetUserZoom * Float(scale)))
            let panScale: Float = 0.009 * box.targetUserZoom
            let yaw = box.baseYawHint + box.targetUserYawDelta
            let cosY = cos(yaw)
            let sinY = sin(yaw)
            let dx = Float(panDx)
            let dy = Float(panDy)
            let deltaX = (-dx * cosY - dy * sinY) * panScale
            let deltaZ = (dx * sinY - dy * cosY) * panScale
            box.targetUserPanX = max(-Self.userPanXLimit, min(Self.userPanXLimit, box.targetUserPanX + deltaX))
            box.targetUserPanZ = max(-Self.userPanZLimit, min(Self.userPanZLimit, box.targetUserPanZ + deltaZ))
            box.wakeGeneration &+= 1
            return Self.isCameraAdjusted(box)
        }
        wakeRenderLoop()
        notifyCameraAdjustedIfNeeded(adjusted)
    }

    func resetUserCamera() {
        if Thread.isMainThread {
            scnView?.cancelActiveCameraGestures()
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.scnView?.cancelActiveCameraGestures()
            }
        }
        stateLock.withLock { box in
            box.userGestureActive = false
            box.targetUserZoom = 1.0
            box.targetUserPanX = 0.0
            box.targetUserPanZ = 0.0
            box.targetUserYawDelta = 0.0
            box.targetUserPitchDelta = 0.0
            box.resetRequested = true
            box.resetGeneration &+= 1
            box.wakeGeneration &+= 1
        }
        wakeRenderLoop()
        notifyCameraAdjustedIfNeeded(false, force: true)
    }

    private static func isCameraAdjusted(_ box: StageSyncState) -> Bool {
        abs(box.targetUserZoom - 1.0) > 0.008
            || abs(box.targetUserPanX) > 0.02
            || abs(box.targetUserPanZ) > 0.02
            || abs(box.targetUserPitchDelta) > 0.006
            || abs(box.targetUserYawDelta) > 0.006
    }

    private func notifyCameraAdjustedIfNeeded(_ adjusted: Bool, force: Bool = false) {
        let deliver: () -> Void = { [weak self] in
            guard let self else { return }
            guard !self.stateLock.withLock({ $0.isTornDown }) else { return }
            guard force || adjusted != self.lastReportedAdjusted else { return }
            self.lastReportedAdjusted = adjusted
            self.onCameraAdjusted?(adjusted)
        }
        if Thread.isMainThread {
            deliver()
        } else {
            DispatchQueue.main.async(execute: deliver)
        }
    }

    // MARK: - Scene & Studio Lighting Rig

    private func setupSceneAndLighting(isDark: Bool) {
        // Freeze SceneKit's unused physics simulation subsystem to avoid per-frame step overhead.
        scene.physicsWorld.speed = 0

        let camera = SCNCamera()
        camera.projectionDirection = .vertical
        camera.fieldOfView = CGFloat(Self.unifiedVerticalFovDeg)
        camera.zNear = 0.1
        camera.zFar = 100.0
        camera.wantsHDR = false
        camera.wantsExposureAdaptation = false
        camera.whitePoint = 1.0
        camera.exposureOffset = 0.0
        camera.bloomIntensity = 0.0
        camera.bloomBlurRadius = 0.0
        cameraNode.name = "StageCamera"
        cameraNode.camera = camera
        scene.rootNode.addChildNode(cameraNode)

        // 1. Concert-hall ambient / hemisphere fill
        let ambientLight = SCNLight()
        ambientLight.type = .ambient
        ambientLightNode.name = "ConcertAmbientLight"
        ambientLightNode.light = ambientLight
        scene.rootNode.addChildNode(ambientLightNode)

        // 2. Warm overhead/front concert key light
        let keyLight = SCNLight()
        keyLight.type = .directional
        keyLight.castsShadow = false
        keyLightNode.name = "ConcertKeyLight"
        keyLightNode.light = keyLight
        keyLightNode.simdPosition = SIMD3<Float>(1.8, 9.2, 6.8)
        Self.orientNode(keyLightNode, toward: SIMD3<Float>(0, 0.22, 0))
        scene.rootNode.addChildNode(keyLightNode)

        // 3. Crisp silver-sapphire back-left rim light carving cheeks & crystal hands
        let rimLight = SCNLight()
        rimLight.type = .directional
        rimLight.castsShadow = false
        rimLightNode.name = "ConcertRimLight"
        rimLightNode.light = rimLight
        rimLightNode.simdPosition = SIMD3<Float>(-5.0, 5.6, -7.0)
        Self.orientNode(rimLightNode, toward: SIMD3<Float>(0, 0.22, 0))
        scene.rootNode.addChildNode(rimLightNode)

        // Stage subtrees
        scene.rootNode.addChildNode(keyboardNode)
        scene.rootNode.addChildNode(waterfallNode)
        scene.rootNode.addChildNode(handsNode)

        applyTheme(isDark: isDark)
    }

    private func applyTheme(isDark: Bool) {
        lastAppliedThemeDark = isDark

        if isDark {
            let darkBg = UIColor(red: 6.0 / 255.0, green: 8.0 / 255.0, blue: 14.0 / 255.0, alpha: 1.0) // #06080e
            scene.background.contents = darkBg
            scene.fogColor = darkBg
            scene.fogStartDistance = 14.0
            scene.fogEndDistance = 44.0
            scene.fogDensityExponent = 1.6

            ambientLightNode.light?.color = UIColor(red: 0.831, green: 0.890, blue: 0.973, alpha: 1.0) // #d4e3f8
            ambientLightNode.light?.intensity = 290.0

            keyLightBaseIntensity = 960.0
            keyLightNode.light?.color = UIColor(red: 1.0, green: 0.953, blue: 0.863, alpha: 1.0) // #fff3dc
            keyLightNode.light?.intensity = keyLightBaseIntensity

            rimLightNode.light?.color = UIColor(red: 0.576, green: 0.773, blue: 0.992, alpha: 1.0) // #93c5fd
            rimLightNode.light?.intensity = 840.0

            cameraNode.camera?.wantsExposureAdaptation = false
            cameraNode.camera?.whitePoint = 1.0
            cameraNode.camera?.exposureOffset = 0.0
            cameraNode.camera?.bloomIntensity = 0.0
            cameraNode.camera?.bloomThreshold = 1.25
            cameraNode.camera?.bloomBlurRadius = 0.0
        } else {
            let lightBg = UIColor(red: 230.0 / 255.0, green: 234.0 / 255.0, blue: 242.0 / 255.0, alpha: 1.0) // #e6eaf2
            scene.background.contents = lightBg
            scene.fogColor = lightBg
            scene.fogStartDistance = 18.0
            scene.fogEndDistance = 54.0
            scene.fogDensityExponent = 1.35

            ambientLightNode.light?.color = UIColor.white
            ambientLightNode.light?.intensity = 420.0

            keyLightBaseIntensity = 710.0
            keyLightNode.light?.color = UIColor(red: 1.0, green: 0.973, blue: 0.922, alpha: 1.0) // #fff8eb
            keyLightNode.light?.intensity = keyLightBaseIntensity

            rimLightNode.light?.color = UIColor(red: 0.859, green: 0.918, blue: 0.996, alpha: 1.0) // #dbeafe
            rimLightNode.light?.intensity = 440.0

            cameraNode.camera?.wantsExposureAdaptation = false
            cameraNode.camera?.whitePoint = 1.0
            cameraNode.camera?.exposureOffset = 0.0
            cameraNode.camera?.bloomIntensity = 0.0
            cameraNode.camera?.bloomThreshold = 1.25
            cameraNode.camera?.bloomBlurRadius = 0.0
        }

        keyboardNode.setTheme(isDark: isDark)
        waterfallNode.setTheme(isDark: isDark)
        handsNode.setTheme(isDark: isDark)
        currentLightIntensity = keyLightBaseIntensity
        lastAppliedLightIntensity = keyLightBaseIntensity
    }

    private func applySongBounds(song: SongDefinition, settings: VisualizerSettings, snapCamera: Bool) {
        let bounds = PianoStageMetrics.songPitchBounds(notes: song.score.notes)
        songCenterX = bounds.centerX
        songSpanWidth = bounds.width
        lastSongId = song.id
        keyLightNode.simdPosition = SIMD3<Float>(songCenterX + 1.8, 9.2, 6.8)
        Self.orientNode(keyLightNode, toward: SIMD3<Float>(songCenterX, 0.22, 0))
        handsNode.alignToSong(song)

        if snapCamera {
            let sync = stateLock.withLock { $0 }
            let base = computeBaseCameraTarget(settings: settings, sync: sync)
            smoothedBasePos = base.pos
            smoothedBaseLookAt = base.lookAt
            let finalCam = applyUserCameraOffsets(basePos: smoothedBasePos, baseLook: smoothedBaseLookAt)
            currentCamPos = finalCam.pos
            currentLookAt = finalCam.lookAt
            SCNTransaction.begin()
            SCNTransaction.animationDuration = 0
            cameraNode.camera?.fieldOfView = CGFloat(base.effectiveVFovDeg)
            currentVFovDeg = base.effectiveVFovDeg
            cameraNode.simdPosition = currentCamPos
            Self.orientNode(cameraNode, toward: currentLookAt)
            SCNTransaction.commit()
            lastAppliedCamPos = currentCamPos
            lastAppliedLookAt = currentLookAt
            cameraInitialized = true
        }
    }

    // MARK: - SCNSceneRendererDelegate (Silky 60/120fps Loop, Zero SwiftUI Churn)

    func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
        let sync: StageSyncState = stateLock.withLock { box in
            let copy = box
            if !box.isTornDown && !box.isAppInBackground
                && box.resetRequested && box.song != nil && box.settings != nil {
                box.resetRequested = false
            }
            return copy
        }
        guard !sync.isTornDown, !sync.isAppInBackground,
              let song = sync.song, let settings = sync.settings else { return }
        let rawDt: Double
        if lastRenderTime == 0 || (time - lastRenderTime) > 0.25 {
            rawDt = 1.0 / 60.0
        } else {
            rawDt = time - lastRenderTime
        }
        lastRenderTime = time
        let dt = Float(max(0.001, min(0.05, rawDt)))

        if lastAppliedThemeDark != sync.isDarkTheme {
            applyTheme(isDark: sync.isDarkTheme)
        }

        if song.id != lastSongId {
            applySongBounds(song: song, settings: settings, snapCamera: !cameraInitialized)
        }

        let liveSnap = sync.liveState?.readRenderSnapshot()
        let liveMatchesSong = (liveSnap?.songId == song.id)
        let currentBeat = liveMatchesSong ? (liveSnap?.interpolatedBeat() ?? 0) : 0
        let isPlaying = liveMatchesSong ? (liveSnap?.isPlaying ?? false) : false
        let activeNotes = liveMatchesSong ? (liveSnap?.activeNotes ?? []) : []
        let pedalActive = (liveMatchesSong ? (liveSnap?.pedalActive ?? false) : false) || sync.manualPedal

        if isPlaying {
            elapsedPlayTime += dt
        }

        // 三个节点共用同一帧的触键，避免插值时钟比播放快照早一帧落键。
        let contacts = handsNode.contactFrame(at: currentBeat, activeNotes: activeNotes,
                                              pedalActive: pedalActive, settings: settings)
        keyboardNode.update(
            dt: dt,
            contacts: contacts,
            manualActiveNotes: sync.manualActiveNotes,
            pedalActive: pedalActive,
            settings: settings
        )

        waterfallNode.update(
            dt: dt,
            currentBeat: currentBeat,
            isPlaying: isPlaying,
            song: song,
            notes: handsNode.notesForWaterfall(showHands: settings.showHands),
            activeNotes: contacts.notes,
            contactIds: contacts.contactIds,
            settings: settings
        )

        // 3. Update articulated 25-bone crystal translucent hands
        handsNode.update(
            dt: dt,
            currentBeat: currentBeat,
            contacts: contacts,
            keyboard: keyboardNode,
            settings: settings,
            isPlaying: isPlaying,
            keySignature: song.meta.keySignature
        )

        // 4. Single-stage damped user camera offsets + smooth base camera framing (no double-damping lag)
        if sync.resetRequested || sync.resetGeneration != lastHandledResetGeneration {
            lastHandledResetGeneration = sync.resetGeneration
            // Normalize yaw to shortest arc so double-tap / preset button reset never unwinds multiple turns
            currentUserYawDelta = atan2(sin(currentUserYawDelta), cos(currentUserYawDelta))
            // Force upright world-up re-orientation even if camera position matches last applied coordinates
            lastAppliedCamPos = SIMD3<Float>(repeating: .nan)
        }

        let userRate = 1.0 - exp(-dt / 0.08)
        if abs(sync.targetUserZoom - currentUserZoom) > 1e-4 {
            currentUserZoom += (sync.targetUserZoom - currentUserZoom) * userRate
        } else {
            currentUserZoom = sync.targetUserZoom
        }
        if abs(sync.targetUserPanX - currentUserPanX) > 1e-4 {
            currentUserPanX += (sync.targetUserPanX - currentUserPanX) * userRate
        } else {
            currentUserPanX = sync.targetUserPanX
        }
        if abs(sync.targetUserPanZ - currentUserPanZ) > 1e-4 {
            currentUserPanZ += (sync.targetUserPanZ - currentUserPanZ) * userRate
        } else {
            currentUserPanZ = sync.targetUserPanZ
        }
        if abs(sync.targetUserYawDelta - currentUserYawDelta) > 1e-4 {
            currentUserYawDelta += (sync.targetUserYawDelta - currentUserYawDelta) * userRate
        } else {
            currentUserYawDelta = sync.targetUserYawDelta
        }
        if abs(sync.targetUserPitchDelta - currentUserPitchDelta) > 1e-4 {
            currentUserPitchDelta += (sync.targetUserPitchDelta - currentUserPitchDelta) * userRate
        } else {
            currentUserPitchDelta = sync.targetUserPitchDelta
        }

        let base = computeBaseCameraTarget(settings: settings, sync: sync)
        if abs(base.baseYaw - lastBaseYawHint) > 1e-5 || abs(base.basePitch - lastBasePitchHint) > 1e-5 {
            lastBaseYawHint = base.baseYaw
            lastBasePitchHint = base.basePitch
            stateLock.withLock { box in
                box.baseYawHint = base.baseYaw
                box.basePitchHint = base.basePitch
            }
        }

        let viewportChanged = lastAppliedViewportCount != sync.viewportChangedCount
        let modeChanged = lastMode != nil && lastMode != settings.mode
        lastAppliedViewportCount = sync.viewportChangedCount
        lastMode = settings.mode
        lastCameraPreset = settings.cameraPreset

        if !cameraInitialized || (viewportChanged && !modeChanged) {
            // Snap base framing cleanly on initial load or fold/unfold/rotation so there is zero pop or black border
            smoothedBasePos = base.pos
            smoothedBaseLookAt = base.lookAt
            currentVFovDeg = base.effectiveVFovDeg
            cameraInitialized = true
        } else {
            let baseTau: Float = sync.userGestureActive ? 0.08 : 0.28
            let baseRate = 1.0 - exp(-dt / baseTau)
            if simd_distance_squared(smoothedBasePos, base.pos) < 1e-6 {
                smoothedBasePos = base.pos
            } else {
                smoothedBasePos += (base.pos - smoothedBasePos) * baseRate
            }
            if simd_distance_squared(smoothedBaseLookAt, base.lookAt) < 1e-6 {
                smoothedBaseLookAt = base.lookAt
            } else {
                smoothedBaseLookAt += (base.lookAt - smoothedBaseLookAt) * baseRate
            }
            if abs(base.effectiveVFovDeg - currentVFovDeg) < 0.01 {
                currentVFovDeg = base.effectiveVFovDeg
            } else {
                currentVFovDeg += (base.effectiveVFovDeg - currentVFovDeg) * baseRate
            }
        }

        // Apply already single-damped user offsets (tau = 0.08) directly onto smoothed base framing (zero double-damping lag)
        let target = applyUserCameraOffsets(basePos: smoothedBasePos, baseLook: smoothedBaseLookAt)
        currentCamPos = target.pos
        currentLookAt = target.lookAt

        let fovChanged = abs(Float(cameraNode.camera?.fieldOfView ?? CGFloat(Self.unifiedVerticalFovDeg)) - currentVFovDeg) > 0.01
        let cameraMoved = simd_distance_squared(lastAppliedCamPos, currentCamPos) > 1e-6
            || simd_distance_squared(lastAppliedLookAt, currentLookAt) > 1e-6
            || lastAppliedCamPos.x.isNaN
            || fovChanged
        if cameraMoved {
            SCNTransaction.begin()
            SCNTransaction.animationDuration = 0
            cameraNode.camera?.fieldOfView = CGFloat(currentVFovDeg)
            cameraNode.simdPosition = currentCamPos
            Self.orientNode(cameraNode, toward: currentLookAt)
            SCNTransaction.commit()
            lastAppliedCamPos = currentCamPos
            lastAppliedLookAt = currentLookAt
        }

        #if DEBUG
        if auditTransitionEnabled {
            if auditFirstFrameTime == 0 {
                auditFirstFrameTime = time
            }
            let elapsed = time - auditFirstFrameTime
            let delta = simd_distance(currentCamPos, auditInitialCamPos)
            if delta > auditMaxCamDelta {
                auditMaxCamDelta = delta
            }
            let marks: [(Int, Double)] = [(50, 0.05), (300, 0.30), (800, 0.80)]
            for (ms, sec) in marks where elapsed >= sec && !auditLoggedMarks.contains(ms) {
                auditLoggedMarks.insert(ms)
                print(String(
                    format: "[TRANSITION_AUDIT] event=sample tMs=%d vpCount=%d viewport=%.1fx%.1f camDelta=%.4f maxCamDelta=%.4f cam=(%.3f,%.3f,%.3f)",
                    ms, sync.viewportChangedCount,
                    sync.viewportSize.width, sync.viewportSize.height,
                    delta, auditMaxCamDelta,
                    currentCamPos.x, currentCamPos.y, currentCamPos.z
                ))
                fflush(stdout)
            }
        }
        #endif

        // Subtle dynamic key-light warmth pulse with active note density
        if let light = keyLightNode.light {
            let targetIntensity = keyLightBaseIntensity - 55.0 + min(160.0, CGFloat(contacts.notes.count) * 28.0)
            let delta = targetIntensity - currentLightIntensity
            if abs(delta) > 0.05 {
                if abs(delta) <= 1.0 {
                    currentLightIntensity = targetIntensity
                } else {
                    currentLightIntensity += delta * CGFloat(1.0 - exp(-dt / 0.14))
                }
                if abs(currentLightIntensity - lastAppliedLightIntensity) > 1.0
                    || (currentLightIntensity == targetIntensity && lastAppliedLightIntensity != targetIntensity)
                {
                    light.intensity = currentLightIntensity
                    lastAppliedLightIntensity = currentLightIntensity
                }
            }
        }

        // Adaptive idle GPU sleep when paused and settled
        let beatChanged = abs(currentBeat - lastRenderedBeat) > 1e-6
        let wokeUp = sync.wakeGeneration != lastHandledWakeGeneration
        lastRenderedBeat = currentBeat
        lastHandledWakeGeneration = sync.wakeGeneration

        #if DEBUG
        let auditWaitingForSample = auditTransitionEnabled && !auditLoggedMarks.contains(800)
        #else
        let auditWaitingForSample = false
        #endif

        if isPlaying
            || !sync.manualActiveNotes.isEmpty
            || sync.userGestureActive
            || beatChanged
            || wokeUp
            || cameraMoved
            || waterfallNode.isAnimatingFade
            || auditWaitingForSample
        {
            lastRenderActivityTime = time
        } else if lastRenderActivityTime > 0 && (time - lastRenderActivityTime) >= 0.75 {
            lastRenderActivityTime = 0
            pauseRenderLoopIfIdle(expectedWakeGeneration: sync.wakeGeneration)
        }

        // 5. Throttled FPS callback (~2Hz, no-op when nil in Release builds)
        updateFpsCounter(now: time)
    }

    // MARK: - Exact 38° vFov Camera + Portrait/Expanded Closed-Form Z Shift (PianoSceneManager.ts L961–1059)

    private func computeBaseCameraTarget(
        settings: VisualizerSettings,
        sync: StageSyncState
    ) -> (pos: SIMD3<Float>, lookAt: SIMD3<Float>, baseYaw: Float, basePitch: Float, effectiveVFovDeg: Float) {
        let w = max(1.0, Float(sync.viewportSize.width))
        let h = max(1.0, Float(sync.viewportSize.height))
        let aspect = max(0.35, w / h)

        let tanHalfBaseV = tan(Self.unifiedVerticalFovDeg * .pi / 360.0)
        let maxHFovDeg: Float = settings.mode == .sheet ? 64.0 : 72.0
        let tanHalfMaxH = tan(maxHFovDeg * .pi / 360.0)
        let tanHalfV = min(tanHalfBaseV, tanHalfMaxH / aspect)
        let vFovRad = 2.0 * atan(tanHalfV)
        let effectiveVFovDeg = vFovRad * 180.0 / .pi
        let tanHalfH = tanHalfV * aspect

        // Frame full 88-key cabinet + cheeks on tablet/landscape (aspect >= 1.4), tight readable view on portrait
        let songPaddedSpan = min(
            PianoStageMetrics.keyboardTotalWidth + 0.22,
            max(4.6, songSpanWidth + 1.4)
        )
        let isWide = aspect >= 1.4
        let paddedSpan = isWide
            ? max(songPaddedSpan, PianoStageMetrics.keyboardTotalWidth + 1.45)
            : songPaddedSpan
        let halfSpan = paddedSpan * 0.5
        let fillRatio: Float = (settings.mode == .sheet && isWide)
            ? 0.92
            : (settings.mode == .sheet ? 0.94 : 0.96)
        let baseDist = max(
            4.4,
            min(18.5, halfSpan / max(0.28, tanHalfH * fillRatio))
        )

        let keyFrontZ = PianoStageMetrics.keyFrontZ
        let keyTopY = PianoStageMetrics.whiteKeyTopY
        let wideFactor = max(0.0, min(1.0, (aspect - 1.35) / 0.45))

        var cx: Float = isWide ? 0.0 : songCenterX
        var basePos: SIMD3<Float>
        var baseLook: SIMD3<Float>

        if settings.mode == .sheet {
            let narrowSheetFactor = max(0.0, min(1.0, (1.65 - aspect) / 0.65))
            let yK: Float = 0.88 + narrowSheetFactor * 0.06
            let zK: Float = 0.40 - narrowSheetFactor * 0.06
            var d = baseDist * (0.94 - narrowSheetFactor * 0.13)

            if !isWide {
                let refPos = SIMD3<Float>(0, 1.25 + d * yK, keyFrontZ + 0.32 + d * zK)
                let refLook = SIMD3<Float>(0, keyTopY + 0.06, -0.06 + narrowSheetFactor * 0.40)
                let refForward = simd_normalize(refLook - refPos)
                let kbDepth = simd_dot(SIMD3<Float>(0, keyTopY, 0.25) - refPos, refForward)
                if kbDepth > 1e-3 {
                    let visHalfW = kbDepth * tanHalfH
                    let halfBoard = PianoStageMetrics.keyboardTotalWidth * 0.5 + 0.35
                    let maxCx = max(0.0, halfBoard - visHalfW * 0.98)
                    cx = max(-maxCx, min(maxCx, songCenterX))
                }
            }

            func buildCentered(_ dVal: Float) -> (SIMD3<Float>, SIMD3<Float>) {
                var pos = SIMD3<Float>(cx, 1.25 + dVal * yK, keyFrontZ + 0.32 + dVal * zK)
                var look = SIMD3<Float>(cx, keyTopY + 0.06, -0.06 + narrowSheetFactor * 0.40)
                let fVec = look - pos
                let fLen = max(1e-6, simd_length(fVec))
                let fx = fVec.x / fLen, fy = fVec.y / fLen, fz = fVec.z / fLen
                let rLen = max(1e-6, hypot(fz, fx))
                let rx = -fz / rLen, rz = fx / rLen
                let ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy

                let midY: Float = 0.5 * (0.48 - 0.54)
                let midZ: Float = 0.5 * (-1.35 + 0.96)
                let vx = cx - pos.x, vy = midY - pos.y, vz = midZ - pos.z
                let depth = vx * fx + vy * fy + vz * fz
                if depth > 1e-3 {
                    let upProj = vx * ux + vy * uy + vz * uz
                    let targetMidNdcY: Float = 0.02
                    let denom = targetMidNdcY * tanHalfV * fz - uz
                    if abs(denom) > 1e-4 {
                        let shiftZ = max(-4.0, min(4.0, (targetMidNdcY * tanHalfV * depth - upProj) / denom))
                        pos.z += shiftZ
                        look.z += shiftZ
                    }
                }
                return (pos, look)
            }

            (basePos, baseLook) = buildCentered(d)

            let fVec = baseLook - basePos
            let fLen = max(1e-6, simd_length(fVec))
            let fx = fVec.x / fLen, fy = fVec.y / fLen, fz = fVec.z / fLen
            let rLen = max(1e-6, hypot(fz, fx))
            let rx = -fz / rLen, rz = fx / rLen
            let ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy
            func projNdcY(_ py: Float, _ pz: Float) -> Float {
                let vx = cx - basePos.x, vy = py - basePos.y, vz = pz - basePos.z
                let depth = max(1e-3, vx * fx + vy * fy + vz * fz)
                return (vx * ux + vy * uy + vz * uz) / (depth * tanHalfV)
            }
            let yTop = projNdcY(0.56, -1.25)
            let yRear = projNdcY(0.44, -2.26)
            let yBot = projNdcY(-0.56, 0.96)
            let vMax = max(max(abs(yTop), abs(yRear)), abs(yBot))
            if vMax > 0.86 {
                d *= (vMax / 0.84)
                (basePos, baseLook) = buildCentered(d)
            }
        } else {
            switch settings.cameraPreset {
            case .performer:
                // Authentic seated-pianist perspective (~46–50°), full edge-to-edge width + taller waterfall
                let d = baseDist * 1.01
                let shiftZ = 0.088 * wideFactor * baseDist
                basePos = SIMD3<Float>(cx, 1.45 + d * 0.72, keyFrontZ + 0.5 + d * 0.5)
                baseLook = SIMD3<Float>(cx, keyTopY + 0.06, -0.95 - shiftZ)
            case .cinematic:
                // Concert-hall elevated side angle with gentle living drift (~36–40°) + taller waterfall
                let driftX = sin(elapsedPlayTime * 0.18) * 1.15
                let driftY = cos(elapsedPlayTime * 0.14) * 0.16
                let d = baseDist * 1.02
                let shiftZ = 0.115 * wideFactor * baseDist
                basePos = SIMD3<Float>(
                    cx - 2.1 + driftX,
                    1.35 + d * 0.58 + driftY,
                    keyFrontZ + 0.6 + d * 0.64
                )
                baseLook = SIMD3<Float>(cx + 0.1, keyTopY + 0.16, -1.25 - shiftZ)
            case .classic:
                // Ergonomic high-overhead standard teaching angle (~58°), A0–C8 edge-to-edge
                let d = baseDist * 0.875
                basePos = SIMD3<Float>(cx, 1.55 + d * 0.92, keyFrontZ + 0.25 + d * 0.42)
                baseLook = SIMD3<Float>(cx, keyTopY + 0.08, -1.55)
            }
        }

        // Closed-form pure-Z shift on portrait/near-square/expanded viewports:
        // eliminates excessive dark void below hand wrist cuffs while keeping stereo perspective.
        if settings.mode != .sheet {
            let fVec = baseLook - basePos
            let fLen = max(1e-6, simd_length(fVec))
            let fx = fVec.x / fLen
            let fy = fVec.y / fLen
            let fz = fVec.z / fLen

            let rLen = max(1e-6, hypot(fz, fx))
            let rx = -fz / rLen
            let rz = fx / rLen

            let ux = -rz * fy
            let uy = rz * fx - rx * fz
            let uz = rx * fy

            let vx = cx - basePos.x
            let vy = keyTopY + 0.32 - basePos.y
            let vz = keyFrontZ + 1.55 - basePos.z
            let depth = vx * fx + vy * fy + vz * fz
            if depth > 1e-3 {
                let upProj = vx * ux + vy * uy + vz * uz
                let currentNdcY = upProj / (depth * tanHalfV)
                let squareBoost: Float
                if aspect >= 0.65 && aspect <= 1.25 {
                    squareBoost = 1.0
                } else if aspect < 0.65 {
                    squareBoost = max(0.5, min(1.0, (aspect - 0.45) / 0.20))
                } else {
                    squareBoost = max(0.0, min(1.0, (1.45 - aspect) / 0.20))
                }
                let targetNdcY: Float = -0.84 - 0.05 * squareBoost
                if currentNdcY > targetNdcY {
                    let denom = uz - targetNdcY * tanHalfV * fz
                    if abs(denom) > 1e-4 {
                        let shiftZ = max(0.0, min(12.0, (targetNdcY * tanHalfV * depth - upProj) / denom))
                        basePos.z -= shiftZ
                        baseLook.z -= shiftZ
                    }
                }
            }
        }

        let offset = basePos - baseLook
        let baseR = max(0.001, simd_length(offset))
        let baseYaw = atan2(offset.x, offset.z)
        let basePitch = asin(max(-0.999, min(0.999, offset.y / baseR)))
        return (basePos, baseLook, baseYaw, basePitch, effectiveVFovDeg)
    }

    private func applyUserCameraOffsets(
        basePos: SIMD3<Float>,
        baseLook: SIMD3<Float>
    ) -> (pos: SIMD3<Float>, lookAt: SIMD3<Float>) {
        // Apply user spherical orbit, pan & zoom offsets cleanly around baseLook (PianoSceneManager.ts L932–959)
        let offset = basePos - baseLook
        let baseR = max(0.001, simd_length(offset))
        let baseYaw = atan2(offset.x, offset.z)
        let basePitch = asin(max(-0.999, min(0.999, offset.y / baseR)))

        let newR = max(Self.cameraDistMin, min(Self.cameraDistMax, baseR * currentUserZoom))
        let newPitch = max(Self.cameraPitchMin, min(Self.cameraPitchMax, basePitch + currentUserPitchDelta))
        let newYaw = baseYaw + currentUserYawDelta

        let lx = baseLook.x + currentUserPanX
        let ly = baseLook.y
        let lz = baseLook.z + currentUserPanZ
        let cosP = cos(newPitch)

        let finalLook = SIMD3<Float>(lx, ly, lz)
        let finalPos = SIMD3<Float>(
            lx + sin(newYaw) * cosP * newR,
            ly + sin(newPitch) * newR,
            lz + cos(newYaw) * cosP * newR
        )
        return (finalPos, finalLook)
    }

    private func updateFpsCounter(now: TimeInterval) {
        guard stateLock.withLock({ $0.hasFpsCallback && !$0.isTornDown }) else {
            fpsWindowStart = 0
            fpsFrameCount = 0
            return
        }
        if fpsWindowStart == 0 {
            fpsWindowStart = now
            fpsFrameCount = 0
            return
        }
        fpsFrameCount += 1
        let elapsed = now - fpsWindowStart
        if elapsed >= 0.50 {
            let fps = Int(round(Double(fpsFrameCount) / elapsed))
            fpsWindowStart = now
            fpsFrameCount = 0
            if fps != lastReportedFps {
                lastReportedFps = fps
                DispatchQueue.main.async { [weak self] in
                    guard let self, !self.stateLock.withLock({ $0.isTornDown }) else { return }
                    self.onFpsUpdate?(fps)
                }
            }
        }
    }
}
