import Foundation
import SceneKit
import UIKit
import simd

/// Shared 3D piano keyboard geometry constants matching PianoVis web coordinates 1:1
/// so `PianoKeyboard3DNode`, `WaterfallNotes3DNode`, and `TranslucentHands3DNode` align precisely.
enum PianoStageMetrics {
    static let minMidi: Int = 21  // A0
    static let maxMidi: Int = 108 // C8
    static let totalKeys: Int = 88
    static let totalWhiteKeys: Int = 52

    static let whiteKeyWidth: Float = 0.23
    static let whiteKeyGap: Float = 0.012
    static let whiteKeyPitch: Float = whiteKeyWidth + whiteKeyGap // 0.242
    static let whiteKeyDepth: Float = 1.48
    static let whiteKeyHeight: Float = 0.22

    static let blackKeyWidth: Float = 0.142
    static let blackKeyDepth: Float = 0.94
    static let blackKeyHeight: Float = 0.20

    static let keyboardTotalWidth: Float = Float(totalWhiteKeys) * whiteKeyPitch - whiteKeyGap // 12.572
    static let keyBackZ: Float = -whiteKeyDepth * 0.5 // -0.74
    static let keyFrontZ: Float = whiteKeyDepth * 0.5 // +0.74
    static let blackKeyCenterZ: Float = keyBackZ + blackKeyDepth * 0.5 // -0.27
    static let blackKeyFrontZ: Float = keyBackZ + blackKeyDepth // +0.20
    static let whiteKeyTopY: Float = whiteKeyHeight // 0.22

    /// Hit-test category bitmask exclusively assigned to interactive piano key nodes.
    static let keyHitCategoryBitMask: Int = 1 << 2

    struct KeyGeometrySpec {
        let midi: Int
        let isBlack: Bool
        let x: Float
        let width: Float
        let depth: Float
        let height: Float
        let whiteIndex: Int
    }

    private static let blackKeyOpticalOffsets: [Int: Float] = [
        1: -0.07, // C#
        3: 0.07,  // D#
        6: -0.08, // F#
        8: 0.0,   // G#
        10: 0.08, // A#
    ]

    private static let blackPitchClasses: Set<Int> = [1, 3, 6, 8, 10]

    static func isBlackPitch(_ midi: Int) -> Bool {
        let pc = ((midi % 12) + 12) % 12
        return blackPitchClasses.contains(pc)
    }

    static let allKeySpecs: [KeyGeometrySpec] = {
        var whiteIndices = [Int](repeating: 0, count: 128)
        var whiteCursor = 0
        for m in minMidi...maxMidi {
            if isBlackPitch(m) {
                whiteIndices[m] = whiteCursor - 1
            } else {
                whiteIndices[m] = whiteCursor
                whiteCursor += 1
            }
        }

        func whiteX(_ index: Int) -> Float {
            (Float(index) - Float(totalWhiteKeys - 1) * 0.5) * whiteKeyPitch
        }

        var specs: [KeyGeometrySpec] = []
        specs.reserveCapacity(totalKeys)
        for m in minMidi...maxMidi {
            let black = isBlackPitch(m)
            let wIdx = whiteIndices[m]
            if !black {
                specs.append(KeyGeometrySpec(
                    midi: m,
                    isBlack: false,
                    x: whiteX(wIdx),
                    width: whiteKeyWidth,
                    depth: whiteKeyDepth,
                    height: whiteKeyHeight,
                    whiteIndex: wIdx
                ))
            } else {
                let pc = ((m % 12) + 12) % 12
                let prevX = whiteX(wIdx)
                let nextX = whiteX(wIdx + 1)
                let offset = (blackKeyOpticalOffsets[pc] ?? 0.0) * whiteKeyPitch
                specs.append(KeyGeometrySpec(
                    midi: m,
                    isBlack: true,
                    x: (prevX + nextX) * 0.5 + offset,
                    width: blackKeyWidth,
                    depth: blackKeyDepth,
                    height: blackKeyHeight,
                    whiteIndex: wIdx
                ))
            }
        }
        return specs
    }()

    static let blackKeyXs: [Float] = allKeySpecs.filter { $0.isBlack }.map { $0.x }
    static let keyMinX: Float = keySpec(for: minMidi).x - whiteKeyWidth * 0.5
    static let keyMaxX: Float = keySpec(for: maxMidi).x + whiteKeyWidth * 0.5

    static func keySpec(for midi: Int) -> KeyGeometrySpec {
        let clamped = max(minMidi, min(maxMidi, midi))
        return allKeySpecs[clamped - minMidi]
    }

    static func songPitchBounds(notes: [NoteEvent]) -> (minMidi: Int, maxMidi: Int, centerX: Float, width: Float) {
        guard !notes.isEmpty else {
            let lo = keySpec(for: 48)
            let hi = keySpec(for: 72)
            let leftEdge = lo.x - lo.width * 0.5
            let rightEdge = hi.x + hi.width * 0.5
            return (48, 72, (leftEdge + rightEdge) * 0.5, rightEdge - leftEdge)
        }
        var loMidi = notes[0].midi
        var hiMidi = notes[0].midi
        for note in notes {
            if note.midi < loMidi { loMidi = note.midi }
            if note.midi > hiMidi { hiMidi = note.midi }
        }
        loMidi = max(minMidi, min(maxMidi, loMidi))
        hiMidi = max(minMidi, min(maxMidi, hiMidi))
        let lo = keySpec(for: loMidi)
        let hi = keySpec(for: hiMidi)
        let leftEdge = lo.x - lo.width * 0.5
        let rightEdge = hi.x + hi.width * 0.5
        return (loMidi, hiMidi, (leftEdge + rightEdge) * 0.5, max(2.2, rightEdge - leftEdge))
    }

    static func normalizeVelocity(_ velocity: Double) -> Float {
        guard velocity.isFinite else { return 0.65 }
        let normalized = velocity > 1.0 ? velocity / 127.0 : velocity
        return Float(max(0.05, min(1.0, normalized)))
    }

    /// Maps raw or normalized MIDI velocity to a gentle S-curve dynamic intensity in [0, 1].
    /// Keeps classical pp hushed, keeps compressed mp-mf pieces out of ff, and widens the crowded mid-high band.
    static func mapDynamicIntensity(_ velocity: Double) -> Float {
        let v = normalizeVelocity(velocity)
        let x = max(0.0, min(1.0, (v - 0.15) / 0.85))
        let s = x * x * (3.0 - 2.0 * x)
        return 0.35 * x + 0.65 * s
    }

    static func srgbToLinear(_ srgb: SIMD3<Float>) -> SIMD3<Float> {
        func component(_ c: Float) -> Float {
            let clamped = max(0.0, min(1.0, c))
            return clamped <= 0.04045 ? (clamped / 12.92) : pow((clamped + 0.055) / 1.055, 2.4)
        }
        return SIMD3<Float>(component(srgb.x), component(srgb.y), component(srgb.z))
    }

    static func noteLabel(_ midi: Int, preferFlats: Bool = false) -> String {
        let sharps = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]
        let flats = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"]
        let pc = ((midi % 12) + 12) % 12
        let octave = (midi / 12) - 1
        return "\(preferFlats ? flats[pc] : sharps[pc])\(octave)"
    }

    static func solfegeLabel(_ midi: Int, preferFlats: Bool = false, rootPc: Int = 0) -> String {
        let sharps = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"]
        let flats = ["Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"]
        let pc = (((midi - rootPc) % 12) + 12) % 12
        return preferFlats ? flats[pc] : sharps[pc]
    }

    static func jianpuLabel(_ midi: Int, preferFlats: Bool = false, rootPc: Int = 0) -> String {
        let sharps = ["1", "♯1", "2", "♯2", "3", "4", "♯4", "5", "♯5", "6", "♯6", "7"]
        let flats = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"]
        let shifted = midi - rootPc
        let pc = ((shifted % 12) + 12) % 12
        let octave = (shifted / 12) - 1
        let base = preferFlats ? flats[pc] : sharps[pc]
        let diff = octave - 4
        if diff > 0 {
            return base + String(repeating: "⁺", count: min(diff, 3))
        }
        if diff < 0 {
            return base + String(repeating: "₋", count: min(-diff, 3))
        }
        return base
    }

    static func movableRootPc(for keySignature: KeySignature) -> Int {
        let map: [String: Int] = [
            "C": 0, "B#": 0, "B♯": 0,
            "C#": 1, "C♯": 1, "Db": 1, "D♭": 1,
            "D": 2,
            "D#": 3, "D♯": 3, "Eb": 3, "E♭": 3,
            "E": 4, "Fb": 4, "F♭": 4,
            "F": 5, "E#": 5, "E♯": 5,
            "F#": 6, "F♯": 6, "Gb": 6, "G♭": 6,
            "G": 7,
            "G#": 8, "G♯": 8, "Ab": 8, "A♭": 8,
            "A": 9,
            "A#": 10, "A♯": 10, "Bb": 10, "B♭": 10,
            "B": 11, "Cb": 11, "C♭": 11,
        ]
        let trimmed = keySignature.tonic.trimmingCharacters(in: .whitespacesAndNewlines)
        let tonicPc = map[trimmed] ?? 0
        return keySignature.mode.lowercased() == "minor" ? (tonicPc + 3) % 12 : tonicPc
    }
}

/// High-craft 88-key 3D concert grand piano node with satin ebony chassis (`#283142`),
/// curved cheek blocks, crimson felt (`#8f1824`), gold trim (`#e5c168`), animated brass
/// sustain damper rail, deep saturated key highlights, front LED lip strips, expanding
/// strike ripple pools, full dark/light theme sync, and O(1) hit-test lookup.
final class PianoKeyboard3DNode: SCNNode {
    private enum KeyVisualOwner: Equatable {
        case none
        case left
        case right
        case manual
    }

    private final class KeyEntry {
        let midi: Int
        let spec: PianoStageMetrics.KeyGeometrySpec
        let pivotNode: SCNNode
        let meshNode: SCNNode
        let material: SCNMaterial
        let accentStripNode: SCNNode
        let accentMaterial: SCNMaterial
        let labelNode: SCNNode?
        let noteLabelImage: UIImage?
        let solfegeLabelImage: UIImage?
        let maxDipAngle: Float
        let leverArm: Float

        var currentPress: Float = 0
        var targetPress: Float = 0
        var targetVelocity: Float = 0.72
        var currentGlow: Float = 0
        var targetGlow: Float = 0
        var activeColor: SIMD3<Float> = SIMD3<Float>(0.961, 0.620, 0.043)
        var targetColor: SIMD3<Float> = SIMD3<Float>(0.961, 0.620, 0.043)
        var targetOwner: KeyVisualOwner = .none
        var activeOwner: KeyVisualOwner = .none
        var wasPressed: Bool = false
        var lastAppliedAngle: Float = -1
        var lastAppliedPress: Float = -1
        var lastAppliedGlow: Float = -1
        var lastAppliedOwner: KeyVisualOwner = .none

        init(
            midi: Int,
            spec: PianoStageMetrics.KeyGeometrySpec,
            pivotNode: SCNNode,
            meshNode: SCNNode,
            material: SCNMaterial,
            accentStripNode: SCNNode,
            accentMaterial: SCNMaterial,
            labelNode: SCNNode?,
            noteLabelImage: UIImage?,
            solfegeLabelImage: UIImage?
        ) {
            self.midi = midi
            self.spec = spec
            self.pivotNode = pivotNode
            self.meshNode = meshNode
            self.material = material
            self.accentStripNode = accentStripNode
            self.accentMaterial = accentMaterial
            self.labelNode = labelNode
            self.noteLabelImage = noteLabelImage
            self.solfegeLabelImage = solfegeLabelImage
            self.maxDipAngle = spec.isBlack ? 0.076 : 0.082
            self.leverArm = spec.isBlack
                ? (PianoStageMetrics.blackKeyCenterZ + 0.24 - PianoStageMetrics.keyBackZ)
                : (PianoStageMetrics.keyFrontZ - 0.34 - PianoStageMetrics.keyBackZ)
        }
    }

    private final class RippleSlot {
        let node: SCNNode
        let material: SCNMaterial
        var active: Bool = false
        var age: Float = 0
        var duration: Float = 0.45
        var maxScale: Float = 0.55
        var baseOpacity: Float = 0.30
        var midi: Int = 60
        var x: Float = 0
        var z: Float = 0
        var isBlack: Bool = false
        var color: SIMD3<Float> = SIMD3<Float>(0.988, 0.827, 0.302)

        init(node: SCNNode, material: SCNMaterial) {
            self.node = node
            self.material = material
        }
    }

    // Exact web PianoKeyboard3D.ts palette: deep saturated white-key active colors so HDR never bleaches keys white
    private static let whiteKeyBase = SIMD3<Float>(0.969, 0.957, 0.925)    // #f7f4ec warm ivory
    private static let blackKeyBase = SIMD3<Float>(0.102, 0.122, 0.169)    // #1a1f2b obsidian

    private static let rhBlackBase = SIMD3<Float>(0.961, 0.620, 0.043)     // #f59e0b
    private static let rhBright = SIMD3<Float>(0.988, 0.827, 0.302)        // #fcd34d
    private static let rhWhiteDeep = SIMD3<Float>(0.851, 0.467, 0.024)     // #d97706
    private static let rhWhiteActive = SIMD3<Float>(0.918, 0.596, 0.039)   // #ea980a

    private static let lhBlackBase = SIMD3<Float>(0.220, 0.741, 0.973)     // #38bdf8
    private static let lhBright = SIMD3<Float>(0.490, 0.827, 0.988)        // #7dd3fc
    private static let lhWhiteDeep = SIMD3<Float>(0.008, 0.518, 0.780)     // #0284c7
    private static let lhWhiteActive = SIMD3<Float>(0.055, 0.647, 0.914)   // #0ea5e9

    private static let manualBlackBase = SIMD3<Float>(0.204, 0.827, 0.600) // #34d399
    private static let manualBright = SIMD3<Float>(0.431, 0.906, 0.718)    // #6ee7b7
    private static let manualWhiteDeep = SIMD3<Float>(0.020, 0.588, 0.412) // #059669
    private static let manualWhiteActive = SIMD3<Float>(0.063, 0.725, 0.506) // #10b981

    private static let ripplePoolSize: Int = 36

    private static let floorFragmentModifier = """
    #pragma arguments
    float3 pvFloorBase;
    float3 pvFloorSpec;
    float pvFloorShininess;
    #pragma body
    float3 pvN = normalize(_surface.normal);
    float3 pvView = normalize(_surface.view);
    float3 pvKeyDir = normalize((scn_frame.viewTransform * float4(0.2007, 0.8027, 0.5619, 0.0)).xyz);
    float3 pvHalf = normalize(pvKeyDir + pvView);
    float pvNh = max(dot(pvN, pvHalf), 0.0001);
    float pvSpec = pow(pvNh, pvFloorShininess) * 0.38;
    float3 pvCol = clamp(pvFloorBase + pvFloorSpec * pvSpec, 0.0, 1.0);
    _output.color = float4(pvCol, 1.0);
    """

    private static let darkFloorBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.036, 0.048, 0.082))
    private static let darkFloorSpecLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.141, 0.188, 0.271))  // #243045
    private static let lightFloorBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.863, 0.886, 0.925)) // #dce2ec
    private static let lightFloorSpecLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.973, 0.980, 0.988)) // #f8fafc

    private var keyEntries: [KeyEntry] = []
    private var keyByMidi: [KeyEntry?] = Array(repeating: nil, count: 128)
    private var keyDipByMidi: [Float] = Array(repeating: 0, count: 128)

    private var rippleSlots: [RippleSlot] = []
    private let rippleImage: UIImage

    private let ebonyMat = SCNMaterial()
    private let matteInnerMat = SCNMaterial()
    private let floorMat = SCNMaterial()

    private let damperBarNode = SCNNode()
    private let damperBrassMaterial = SCNMaterial()
    private let damperGlowNode = SCNNode()
    private let damperGlowMaterial = SCNMaterial()
    private var damperLift: Float = 0
    private var lastAppliedDamperLift: Float = -1

    private var appliedLabelMode: KeyLabelMode = .none
    private var isDarkTheme: Bool = true

    override init() {
        self.rippleImage = Self.createRippleImage()
        super.init()
        name = "PianoKeyboard3D"
        buildPianoBody()
        buildKeys()
        buildRipplePool()
        applyKeyLabelMode(.note)
        setTheme(isDark: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    // MARK: - Theme Sync

    func setTheme(isDark: Bool) {
        isDarkTheme = isDark
        if isDark {
            ebonyMat.diffuse.contents = UIColor(red: 0.157, green: 0.192, blue: 0.259, alpha: 1.0) // #283142
            ebonyMat.specular.contents = UIColor(red: 0.533, green: 0.600, blue: 0.722, alpha: 1.0) // #8899b8
            ebonyMat.shininess = 46.0
            ebonyMat.emission.contents = UIColor(red: 0.067, green: 0.090, blue: 0.149, alpha: 1.0) // #111726
            ebonyMat.emission.intensity = 0.42

            matteInnerMat.diffuse.contents = UIColor(red: 0.086, green: 0.114, blue: 0.169, alpha: 1.0) // #161d2b

            floorMat.setValue(
                NSValue(scnVector3: SCNVector3(Self.darkFloorBaseLin.x, Self.darkFloorBaseLin.y, Self.darkFloorBaseLin.z)),
                forKey: "pvFloorBase"
            )
            floorMat.setValue(
                NSValue(scnVector3: SCNVector3(Self.darkFloorSpecLin.x, Self.darkFloorSpecLin.y, Self.darkFloorSpecLin.z)),
                forKey: "pvFloorSpec"
            )
            floorMat.setValue(NSNumber(value: Float(44.0)), forKey: "pvFloorShininess")

            damperGlowMaterial.blendMode = .add
        } else {
            ebonyMat.diffuse.contents = UIColor(red: 0.165, green: 0.200, blue: 0.271, alpha: 1.0) // #2a3345
            ebonyMat.specular.contents = UIColor(red: 0.659, green: 0.722, blue: 0.816, alpha: 1.0) // #a8b8d0
            ebonyMat.shininess = 40.0
            ebonyMat.emission.contents = UIColor(red: 0.071, green: 0.094, blue: 0.149, alpha: 1.0) // #121826
            ebonyMat.emission.intensity = 0.30

            matteInnerMat.diffuse.contents = UIColor(red: 0.110, green: 0.141, blue: 0.204, alpha: 1.0) // #1c2434

            floorMat.setValue(
                NSValue(scnVector3: SCNVector3(Self.lightFloorBaseLin.x, Self.lightFloorBaseLin.y, Self.lightFloorBaseLin.z)),
                forKey: "pvFloorBase"
            )
            floorMat.setValue(
                NSValue(scnVector3: SCNVector3(Self.lightFloorSpecLin.x, Self.lightFloorSpecLin.y, Self.lightFloorSpecLin.z)),
                forKey: "pvFloorSpec"
            )
            floorMat.setValue(NSNumber(value: Float(26.0)), forKey: "pvFloorShininess")

            damperGlowMaterial.blendMode = .alpha
        }

        let targetBlend: SCNBlendMode = isDark ? .add : .alpha
        for entry in keyEntries {
            entry.accentMaterial.blendMode = targetBlend
        }
        for slot in rippleSlots {
            slot.material.blendMode = targetBlend
        }
    }

    // MARK: - Public Queries

    /// Resolves a MIDI pitch (21...108) from a SceneKit hit-test result in O(1).
    static func midiPitch(from hitResult: SCNHitTestResult) -> Int? {
        var cursor: SCNNode? = hitResult.node
        while let current = cursor {
            if let nodeName = current.name, nodeName.hasPrefix("key_") {
                if let midi = Int(nodeName.dropFirst(4)),
                   midi >= PianoStageMetrics.minMidi,
                   midi <= PianoStageMetrics.maxMidi {
                    return midi
                }
            }
            cursor = current.parent
        }
        return nil
    }

    /// Returns the current vertical depression offset (negative downward) at the strike zone.
    func keyDipOffsetY(for midi: Int) -> Float {
        guard midi >= 0, midi < keyDipByMidi.count else { return 0 }
        return keyDipByMidi[midi]
    }

    /// Returns the world-space Y coordinate of the top playing surface for a key (including active dip).
    func keyTopSurfaceY(for midi: Int) -> Float {
        let spec = PianoStageMetrics.keySpec(for: midi)
        let restTop = spec.isBlack
            ? (PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight)
            : PianoStageMetrics.whiteKeyTopY
        return restTop + keyDipOffsetY(for: midi)
    }

    // MARK: - Frame Update (60/120fps, Zero Node Allocations)

    func update(
        dt: Float,
        activeNotes: [NoteEvent],
        manualActiveNotes: Set<Int>,
        pedalActive: Bool,
        settings: VisualizerSettings
    ) {
        if settings.keyLabelMode != appliedLabelMode {
            applyKeyLabelMode(settings.keyLabelMode)
        }

        // 1. Reset targets
        for entry in keyEntries {
            entry.targetPress = 0
            entry.targetGlow = 0
            entry.targetOwner = .none
        }

        // 2. Apply score active notes (respecting handMode & showDynamics)
        for note in activeNotes {
            if settings.handMode == .left && note.hand != .left { continue }
            if settings.handMode == .right && note.hand != .right { continue }
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi,
                  let entry = keyByMidi[note.midi] else { continue }
            let vel = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(note.velocity) : 0.72
            let pressVel = settings.showDynamics ? vel : 0.78
            let pressStrength = 0.68 + pressVel * 0.32
            if pressStrength > entry.targetPress {
                entry.targetPress = pressStrength
                entry.targetVelocity = vel
                entry.targetGlow = 0.45 + pressVel * 0.75
                entry.targetOwner = note.hand == .right ? .right : .left
                if entry.spec.isBlack {
                    let base = note.hand == .right ? Self.rhBlackBase : Self.lhBlackBase
                    let bright = note.hand == .right ? Self.rhBright : Self.lhBright
                    entry.targetColor = simd_mix(base, bright, SIMD3<Float>(repeating: pressVel * 0.42))
                } else {
                    let deep = note.hand == .right ? Self.rhWhiteDeep : Self.lhWhiteDeep
                    let active = note.hand == .right ? Self.rhWhiteActive : Self.lhWhiteActive
                    entry.targetColor = simd_mix(deep, active, SIMD3<Float>(repeating: pressVel * 0.45))
                }
                if !entry.wasPressed {
                    spawnRipple(
                        midi: note.midi,
                        color: note.hand == .right ? Self.rhBright : Self.lhBright,
                        velocity: pressVel,
                        showDynamics: settings.showDynamics
                    )
                }
            }
        }

        // 3. Apply live manual multi-touch notes (vivid emerald highlight + ripple)
        for midi in manualActiveNotes {
            guard midi >= PianoStageMetrics.minMidi, midi <= PianoStageMetrics.maxMidi,
                  let entry = keyByMidi[midi] else { continue }
            entry.targetPress = 0.96
            entry.targetVelocity = 0.85
            entry.targetGlow = 0.95
            entry.targetOwner = .manual
            if entry.spec.isBlack {
                entry.targetColor = simd_mix(Self.manualBlackBase, Self.manualBright, SIMD3<Float>(repeating: 0.32))
            } else {
                entry.targetColor = simd_mix(Self.manualWhiteDeep, Self.manualWhiteActive, SIMD3<Float>(repeating: 0.35))
            }
            if !entry.wasPressed {
                spawnRipple(midi: midi, color: Self.manualBright, velocity: 0.85, showDynamics: true)
            }
        }

        // 4. Animate key pivot depression, spring release, saturated glow & front LED strips
        let neutralAttackRate = 1.0 - exp(-dt / 0.012)
        let neutralReleaseRate = 1.0 - exp(-dt / 0.028)
        let colorRate = 1.0 - exp(-dt / 0.040)
        let showDynamics = settings.showDynamics

        for entry in keyEntries {
            let isTargetActive = entry.targetPress > 0
            if !isTargetActive && entry.currentPress == 0 && entry.currentGlow == 0 && entry.lastAppliedGlow == 0 {
                entry.wasPressed = false
                continue
            }

            let isPressing = entry.targetPress > entry.currentPress
            let rate: Float
            if showDynamics {
                let dyn = PianoStageMetrics.mapDynamicIntensity(Double(entry.targetVelocity))
                let tau: Float = isPressing ? (0.034 - 0.026 * dyn) : (0.034 - 0.012 * dyn)
                rate = 1.0 - exp(-dt / tau)
            } else {
                rate = isPressing ? neutralAttackRate : neutralReleaseRate
            }
            entry.currentPress += (entry.targetPress - entry.currentPress) * rate
            if abs(entry.targetPress - entry.currentPress) <= 0.001 {
                entry.currentPress = entry.targetPress
            }

            entry.currentGlow += (entry.targetGlow - entry.currentGlow) * rate
            if abs(entry.targetGlow - entry.currentGlow) <= 0.001 {
                entry.currentGlow = entry.targetGlow
            }

            entry.activeColor = simd_mix(entry.activeColor, entry.targetColor, SIMD3<Float>(repeating: colorRate))
            entry.wasPressed = isTargetActive

            if entry.targetOwner != .none {
                entry.activeOwner = entry.targetOwner
            } else if entry.currentGlow == 0 && entry.currentPress == 0 {
                entry.activeOwner = .none
            }

            // Pivot angle (positive X rotation depresses front lip toward -Y)
            let angle = entry.currentPress * entry.maxDipAngle
            if abs(angle - entry.lastAppliedAngle) > 0.0002 {
                entry.pivotNode.eulerAngles.x = angle
                entry.lastAppliedAngle = angle
                keyDipByMidi[entry.midi] = -sin(angle) * entry.leverArm
            }

            // Update key diffuse/emission & front LED lip strip when changed meaningfully
            let glowDelta = abs(entry.currentGlow - entry.lastAppliedGlow)
            let pressDelta = abs(entry.currentPress - entry.lastAppliedPress)
            let ownerChanged = entry.activeOwner != entry.lastAppliedOwner
            if glowDelta > 0.006 || pressDelta > 0.006 || ownerChanged || (entry.currentGlow == 0 && entry.lastAppliedGlow != 0) {
                applyKeyLighting(entry: entry)
                entry.lastAppliedGlow = entry.currentGlow
                entry.lastAppliedPress = entry.currentPress
                entry.lastAppliedOwner = entry.activeOwner
            }
        }

        // 5. Animate expanding strike ripple pools (tracks live key dip!)
        updateRipples(dt: dt)

        // 6. Animate brass sustain damper rail
        damperBarNode.isHidden = !settings.showPedal
        if settings.showPedal {
            let targetLift: Float = pedalActive ? 1.0 : 0.0
            let liftTau: Float = targetLift > damperLift ? 0.042 : 0.075
            let damperRate = 1.0 - exp(-dt / liftTau)
            damperLift += (targetLift - damperLift) * damperRate
            if abs(damperLift - targetLift) < 0.001 {
                damperLift = targetLift
            }
            if abs(damperLift - lastAppliedDamperLift) > 0.001 {
                damperBarNode.simdPosition.y = damperLift * 0.048
                damperBrassMaterial.emission.intensity = CGFloat(0.22 + damperLift * 0.68)
                damperGlowNode.isHidden = damperLift < 0.002
                damperGlowMaterial.transparency = CGFloat(damperLift * 0.85)
                lastAppliedDamperLift = damperLift
            }
        }
    }

    private func applyKeyLighting(entry: KeyEntry) {
        let glow = entry.currentGlow
        let press = entry.currentPress
        let isBlack = entry.spec.isBlack
        let baseRgb = isBlack ? Self.blackKeyBase : Self.whiteKeyBase

        if (glow <= 0.003 && press <= 0.005) || entry.activeOwner == .none {
            entry.material.diffuse.contents = colorFromSIMD(baseRgb)
            entry.material.emission.contents = UIColor.black
            entry.accentStripNode.isHidden = true
            return
        }

        // Exact web tintAmt & restrained white-key emission (0.08) so HDR tone mapping keeps rich saturated hues
        let tintAmt: Float = isBlack
            ? min(0.70, glow * 0.64)
            : min(0.92, max(press * 0.88, glow * 0.86))
        let diffused = simd_mix(baseRgb, entry.activeColor, SIMD3<Float>(repeating: tintAmt))
        entry.material.diffuse.contents = colorFromSIMD(diffused)

        if glow > 0.005 {
            let emIntensity: Float = isBlack ? (glow * 0.72) : (glow * 0.08)
            let emitted = entry.activeColor * emIntensity
            entry.material.emission.contents = colorFromSIMD(emitted)
        } else {
            entry.material.emission.contents = UIColor.black
        }

        // Luminous front key-lip LED strip synchronized with key dip
        if press > 0.015 {
            let stripAlpha = min(0.95, press * (isBlack ? 0.88 : 0.94))
            let stripTint = simd_mix(entry.activeColor, brightColor(for: entry.activeOwner), SIMD3<Float>(repeating: 0.45))
            entry.accentStripNode.isHidden = false
            entry.accentMaterial.diffuse.contents = colorFromSIMD(stripTint)
            entry.accentMaterial.transparency = CGFloat(stripAlpha)
        } else {
            entry.accentStripNode.isHidden = true
        }
    }

    private func brightColor(for owner: KeyVisualOwner) -> SIMD3<Float> {
        switch owner {
        case .right: return Self.rhBright
        case .left: return Self.lhBright
        case .manual: return Self.manualBright
        case .none: return Self.whiteKeyBase
        }
    }

    private func spawnRipple(midi: Int, color: SIMD3<Float>, velocity: Float, showDynamics: Bool) {
        guard midi >= 0, midi < keyByMidi.count, let entry = keyByMidi[midi] else { return }

        var chosen: RippleSlot?
        var oldest = rippleSlots[0]
        for slot in rippleSlots {
            if !slot.active {
                chosen = slot
                break
            }
            if slot.age > oldest.age {
                oldest = slot
            }
        }
        let slot = chosen ?? oldest
        let v = showDynamics ? velocity : 0.70
        let spec = entry.spec

        slot.active = true
        slot.age = 0
        slot.midi = midi
        slot.x = spec.x
        slot.z = spec.isBlack ? (PianoStageMetrics.blackKeyCenterZ + 0.16) : (PianoStageMetrics.keyFrontZ - 0.34)
        slot.isBlack = spec.isBlack
        slot.duration = 0.34 + v * 0.22
        slot.maxScale = (spec.isBlack ? 0.32 : 0.40) + v * 0.28
        slot.baseOpacity = (isDarkTheme ? 0.16 : 0.24) + v * 0.28
        slot.color = color
        slot.material.multiply.contents = colorFromSIMD(color)
        slot.node.isHidden = false
    }

    private func updateRipples(dt: Float) {
        for slot in rippleSlots where slot.active {
            slot.age += dt
            if slot.age >= slot.duration {
                slot.active = false
                slot.node.isHidden = true
                continue
            }
            let p = slot.age / slot.duration
            let alpha = slot.baseOpacity * pow(1.0 - p, 1.8)
            if alpha < 0.015 {
                slot.active = false
                slot.node.isHidden = true
                continue
            }
            let eased = 1.0 - pow(1.0 - p, 2.4)
            let scale = 0.12 + eased * slot.maxScale
            let baseY = keyTopSurfaceY(for: slot.midi) + 0.015

            slot.node.simdPosition = SIMD3<Float>(slot.x, baseY, slot.z)
            slot.node.simdScale = SIMD3<Float>(scale, scale, 1.0)
            slot.material.transparency = CGFloat(alpha)
        }
    }

    private func applyKeyLabelMode(_ mode: KeyLabelMode) {
        appliedLabelMode = mode
        for entry in keyEntries {
            guard let labelNode = entry.labelNode else { continue }
            switch mode {
            case .none:
                labelNode.isHidden = true
            case .note:
                labelNode.isHidden = false
                labelNode.geometry?.firstMaterial?.diffuse.contents = entry.noteLabelImage
            case .solfege:
                labelNode.isHidden = false
                labelNode.geometry?.firstMaterial?.diffuse.contents = entry.solfegeLabelImage
            }
        }
    }

    // MARK: - Piano Chassis & Stage Construction

    private func buildPianoBody() {
        let totalW = CGFloat(PianoStageMetrics.keyboardTotalWidth)
        let cheekW: CGFloat = 0.56
        let fullBodyW = totalW + cheekW * 2.0 + 0.08
        let keyBackZ = PianoStageMetrics.keyBackZ
        let keyFrontZ = PianoStageMetrics.keyFrontZ

        ebonyMat.lightingModel = .phong
        matteInnerMat.lightingModel = .lambert
        floorMat.lightingModel = .constant
        floorMat.diffuse.contents = UIColor.white
        floorMat.shaderModifiers = [.fragment: Self.floorFragmentModifier]

        let feltMat = SCNMaterial()
        feltMat.lightingModel = .lambert
        feltMat.diffuse.contents = UIColor(red: 0.561, green: 0.094, blue: 0.141, alpha: 1.0) // #8f1824
        feltMat.emission.contents = UIColor(red: 0.231, green: 0.031, blue: 0.055, alpha: 1.0) // #3b080e
        feltMat.emission.intensity = 0.50

        let goldMat = SCNMaterial()
        goldMat.lightingModel = .phong
        goldMat.diffuse.contents = UIColor(red: 0.898, green: 0.757, blue: 0.408, alpha: 1.0) // #e5c168
        goldMat.specular.contents = UIColor(red: 1.0, green: 0.961, blue: 0.800, alpha: 1.0) // #fff5cc
        goldMat.shininess = 112.0
        goldMat.emission.contents = UIColor(red: 0.361, green: 0.259, blue: 0.071, alpha: 1.0) // #5c4212
        goldMat.emission.intensity = 0.46

        // 1. Keybed base underneath keys
        let bedGeo = SCNBox(
            width: fullBodyW,
            height: 0.26,
            length: CGFloat(PianoStageMetrics.whiteKeyDepth) + 0.62,
            chamferRadius: 0.01
        )
        bedGeo.materials = [matteInnerMat]
        let bedNode = SCNNode(geometry: bedGeo)
        bedNode.simdPosition = SIMD3<Float>(0, -0.14, 0.04)
        addChildNode(bedNode)

        // 2. Ebony apron underneath keybed
        let apronGeo = SCNBox(
            width: fullBodyW + 0.08,
            height: 0.34,
            length: CGFloat(PianoStageMetrics.whiteKeyDepth) + 0.72,
            chamferRadius: 0.02
        )
        apronGeo.materials = [ebonyMat]
        let apronNode = SCNNode(geometry: apronGeo)
        apronNode.simdPosition = SIMD3<Float>(0, -0.42, 0.06)
        addChildNode(apronNode)

        // 3. Front keyslip rail
        let slipGeo = SCNBox(width: totalW + 0.08, height: 0.22, length: 0.14, chamferRadius: 0.015)
        slipGeo.materials = [ebonyMat]
        let slipNode = SCNNode(geometry: slipGeo)
        slipNode.simdPosition = SIMD3<Float>(0, 0.005, keyFrontZ + 0.08)
        addChildNode(slipNode)

        // 4. Sculpted curved grand-piano cheek blocks (left & right)
        let cheekGeo = buildCheekBlockGeometry(cheekWidth: cheekW, material: ebonyMat)
        let cheekOffsetX = Float(totalW * 0.5 + cheekW * 0.5 + 0.04)
        let leftCheek = SCNNode(geometry: cheekGeo)
        leftCheek.simdPosition = SIMD3<Float>(-cheekOffsetX, 0, 0)
        leftCheek.eulerAngles = SCNVector3(0, -Float.pi * 0.5, 0)
        addChildNode(leftCheek)

        let rightCheek = SCNNode(geometry: cheekGeo)
        rightCheek.simdPosition = SIMD3<Float>(cheekOffsetX, 0, 0)
        rightCheek.eulerAngles = SCNVector3(0, -Float.pi * 0.5, 0)
        addChildNode(rightCheek)

        // 5. Rear lacquered fallboard
        let fallboardGeo = SCNBox(width: totalW + 0.10, height: 0.22, length: 0.16, chamferRadius: 0.018)
        fallboardGeo.materials = [ebonyMat]
        let fallboardNode = SCNNode(geometry: fallboardGeo)
        fallboardNode.simdPosition = SIMD3<Float>(0, 0.31, keyBackZ - 0.10)
        addChildNode(fallboardNode)

        // 6. Champagne-gold front & rear trim inlays
        let frontGoldGeo = SCNBox(width: totalW + 0.08, height: 0.016, length: 0.018, chamferRadius: 0.003)
        frontGoldGeo.materials = [goldMat]
        let frontGoldNode = SCNNode(geometry: frontGoldGeo)
        frontGoldNode.simdPosition = SIMD3<Float>(0, 0.115, keyFrontZ + 0.145)
        addChildNode(frontGoldNode)

        let backGoldGeo = SCNBox(width: totalW + 0.08, height: 0.012, length: 0.016, chamferRadius: 0.003)
        backGoldGeo.materials = [goldMat]
        let backGoldNode = SCNNode(geometry: backGoldGeo)
        backGoldNode.simdPosition = SIMD3<Float>(0, 0.414, keyBackZ - 0.016)
        addChildNode(backGoldNode)

        // 7. Embossed champagne-gold PIANOVIS nameplate centered on fallboard
        let plateMat = SCNMaterial()
        plateMat.lightingModel = .constant
        plateMat.diffuse.contents = createNameplateImage()
        plateMat.writesToDepthBuffer = false
        plateMat.transparency = 0.90
        let plateGeo = SCNPlane(width: 0.80, height: 0.15)
        plateGeo.materials = [plateMat]
        let plateNode = SCNNode(geometry: plateGeo)
        plateNode.simdPosition = SIMD3<Float>(0, 0.345, keyBackZ - 0.015)
        addChildNode(plateNode)

        // 8. Deep crimson velvet felt strip right along keyBackZ
        let feltGeo = SCNBox(width: totalW + 0.04, height: 0.056, length: 0.068, chamferRadius: 0.010)
        feltGeo.materials = [feltMat]
        let feltNode = SCNNode(geometry: feltGeo)
        feltNode.simdPosition = SIMD3<Float>(0, PianoStageMetrics.whiteKeyTopY + 0.026, keyBackZ - 0.012)
        addChildNode(feltNode)

        // 9. Animated polished brass sustain damper rail + 9 lift brackets
        damperBarNode.name = "SustainDamperBar"
        damperBrassMaterial.lightingModel = .phong
        damperBrassMaterial.diffuse.contents = UIColor(red: 0.902, green: 0.745, blue: 0.388, alpha: 1.0) // #e6be63
        damperBrassMaterial.specular.contents = UIColor(red: 1.0, green: 0.953, blue: 0.769, alpha: 1.0)
        damperBrassMaterial.shininess = 130.0
        damperBrassMaterial.emission.contents = UIColor(red: 0.706, green: 0.482, blue: 0.094, alpha: 1.0)
        damperBrassMaterial.emission.intensity = 0.22

        let damperRailGeo = SCNBox(width: totalW + 0.04, height: 0.028, length: 0.024, chamferRadius: 0.005)
        damperRailGeo.materials = [damperBrassMaterial]
        let damperRailNode = SCNNode(geometry: damperRailGeo)
        damperRailNode.simdPosition = SIMD3<Float>(0, PianoStageMetrics.whiteKeyTopY + 0.046, keyBackZ - 0.010)
        damperBarNode.addChildNode(damperRailNode)

        let bracketGeo = SCNBox(width: 0.048, height: 0.050, length: 0.028, chamferRadius: 0.005)
        bracketGeo.materials = [damperBrassMaterial]
        let bracketCount = 9
        for i in 0..<bracketCount {
            let t = Float(i) / Float(bracketCount - 1) - 0.5
            let bracket = SCNNode(geometry: bracketGeo)
            bracket.simdPosition = SIMD3<Float>(
                t * PianoStageMetrics.keyboardTotalWidth * 0.94,
                PianoStageMetrics.whiteKeyTopY + 0.044,
                keyBackZ - 0.012
            )
            damperBarNode.addChildNode(bracket)
        }

        damperGlowMaterial.lightingModel = .constant
        damperGlowMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0)
        damperGlowMaterial.blendMode = .add
        damperGlowMaterial.writesToDepthBuffer = false
        damperGlowMaterial.transparency = 0.0

        let damperLipGeo = SCNBox(width: totalW + 0.04, height: 0.010, length: 0.012, chamferRadius: 0.003)
        damperLipGeo.materials = [damperGlowMaterial]
        damperGlowNode.geometry = damperLipGeo
        damperGlowNode.simdPosition = SIMD3<Float>(0, PianoStageMetrics.whiteKeyTopY + 0.058, keyBackZ + 0.002)
        damperGlowNode.isHidden = true
        damperBarNode.addChildNode(damperGlowNode)
        addChildNode(damperBarNode)

        // 10. Concert-hall stage floor
        let floorGeo = SCNPlane(width: 64.0, height: 42.0)
        floorGeo.materials = [floorMat]
        let floorNode = SCNNode(geometry: floorGeo)
        floorNode.name = "ConcertHallFloor"
        floorNode.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
        floorNode.simdPosition = SIMD3<Float>(0, -0.59, -3.5)
        addChildNode(floorNode)
    }

    private func buildCheekBlockGeometry(cheekWidth: CGFloat, material: SCNMaterial) -> SCNShape {
        let czBack = CGFloat(PianoStageMetrics.keyBackZ) - 0.32
        let czFront = CGFloat(PianoStageMetrics.keyFrontZ) + 0.16

        let path = UIBezierPath()
        path.move(to: CGPoint(x: czBack, y: -0.26))
        path.addLine(to: CGPoint(x: czFront, y: -0.26))
        path.addLine(to: CGPoint(x: czFront, y: 0.28))
        path.addQuadCurve(to: CGPoint(x: czFront - 0.38, y: 0.42), controlPoint: CGPoint(x: czFront - 0.08, y: 0.40))
        path.addLine(to: CGPoint(x: czBack + 0.65, y: 0.56))
        path.addQuadCurve(to: CGPoint(x: czBack, y: 0.64), controlPoint: CGPoint(x: czBack + 0.30, y: 0.64))
        path.close()

        let shape = SCNShape(path: path, extrusionDepth: cheekWidth)
        shape.chamferRadius = 0.022
        shape.materials = [material]
        return shape
    }

    // MARK: - 88 Keys & Ripple Pool Construction

    private func buildKeys() {
        let whiteBoxTemplate = SCNBox(
            width: CGFloat(PianoStageMetrics.whiteKeyWidth),
            height: CGFloat(PianoStageMetrics.whiteKeyHeight),
            length: CGFloat(PianoStageMetrics.whiteKeyDepth),
            chamferRadius: 0.011
        )

        let blackBoxTemplate = SCNBox(
            width: CGFloat(PianoStageMetrics.blackKeyWidth),
            height: CGFloat(PianoStageMetrics.blackKeyHeight + 0.04),
            length: CGFloat(PianoStageMetrics.blackKeyDepth),
            chamferRadius: 0.013
        )

        let whiteStripGeoTemplate = SCNBox(
            width: CGFloat(PianoStageMetrics.whiteKeyWidth - 0.026),
            height: 0.026,
            length: 0.018,
            chamferRadius: 0.004
        )

        let blackStripGeoTemplate = SCNBox(
            width: CGFloat(PianoStageMetrics.blackKeyWidth - 0.032),
            height: 0.018,
            length: 0.018,
            chamferRadius: 0.004
        )

        let labelSize = CGFloat(PianoStageMetrics.whiteKeyWidth * 0.86)
        let labelPlaneTemplate = SCNPlane(width: labelSize, height: labelSize)

        keyEntries.reserveCapacity(PianoStageMetrics.totalKeys)

        for spec in PianoStageMetrics.allKeySpecs {
            let pivotNode = SCNNode()
            pivotNode.name = "key_\(spec.midi)"
            let pivotY: Float = spec.isBlack
                ? (PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight)
                : PianoStageMetrics.whiteKeyTopY
            pivotNode.simdPosition = SIMD3<Float>(spec.x, pivotY, PianoStageMetrics.keyBackZ)

            let keyGeo = (spec.isBlack ? blackBoxTemplate.copy() : whiteBoxTemplate.copy()) as! SCNBox
            let mat = SCNMaterial()
            mat.lightingModel = .phong
            if spec.isBlack {
                mat.diffuse.contents = colorFromSIMD(Self.blackKeyBase)
                mat.specular.contents = UIColor(red: 0.392, green: 0.455, blue: 0.545, alpha: 1.0) // #64748b
                mat.shininess = 58.0
            } else {
                mat.diffuse.contents = colorFromSIMD(Self.whiteKeyBase)
                mat.specular.contents = UIColor(red: 0.333, green: 0.322, blue: 0.290, alpha: 1.0) // #55524a
                mat.shininess = 92.0
            }
            mat.emission.contents = UIColor.black
            keyGeo.materials = [mat]

            let meshNode = SCNNode(geometry: keyGeo)
            meshNode.name = "key_\(spec.midi)"
            meshNode.categoryBitMask = PianoStageMetrics.keyHitCategoryBitMask
            if spec.isBlack {
                meshNode.simdPosition = SIMD3<Float>(
                    0,
                    -(PianoStageMetrics.blackKeyHeight + 0.04) * 0.5,
                    PianoStageMetrics.blackKeyDepth * 0.5
                )
            } else {
                meshNode.simdPosition = SIMD3<Float>(
                    0,
                    -PianoStageMetrics.whiteKeyHeight * 0.5,
                    PianoStageMetrics.whiteKeyDepth * 0.5
                )
            }
            pivotNode.addChildNode(meshNode)

            // Front glowing LED key-lip strip synchronized with pivot rotation
            let stripGeo = (spec.isBlack ? blackStripGeoTemplate.copy() : whiteStripGeoTemplate.copy()) as! SCNBox
            let stripMat = SCNMaterial()
            stripMat.lightingModel = .constant
            stripMat.blendMode = .add
            stripMat.writesToDepthBuffer = false
            stripGeo.materials = [stripMat]
            let stripNode = SCNNode(geometry: stripGeo)
            if spec.isBlack {
                stripNode.simdPosition = SIMD3<Float>(0, -0.012, PianoStageMetrics.blackKeyDepth - 0.08)
            } else {
                stripNode.simdPosition = SIMD3<Float>(0, -0.014, PianoStageMetrics.whiteKeyDepth + 0.002)
            }
            stripNode.renderingOrder = 2
            stripNode.isHidden = true
            pivotNode.addChildNode(stripNode)

            // Crisp key label plane on white keys (moves with key press!)
            var labelNode: SCNNode?
            var noteImage: UIImage?
            var solfegeImage: UIImage?
            if !spec.isBlack {
                let plane = labelPlaneTemplate.copy() as! SCNPlane
                let labelMat = SCNMaterial()
                labelMat.lightingModel = .constant
                labelMat.writesToDepthBuffer = false
                plane.materials = [labelMat]

                let node = SCNNode(geometry: plane)
                node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
                node.simdPosition = SIMD3<Float>(0, 0.005, PianoStageMetrics.whiteKeyDepth - 0.175)
                node.renderingOrder = 2
                pivotNode.addChildNode(node)
                labelNode = node

                noteImage = createKeyLabelImage(
                    text: PianoStageMetrics.noteLabel(spec.midi),
                    isMiddleC: spec.midi == 60
                )
                solfegeImage = createKeyLabelImage(
                    text: PianoStageMetrics.solfegeLabel(spec.midi),
                    isMiddleC: spec.midi == 60
                )
            }

            addChildNode(pivotNode)
            let entry = KeyEntry(
                midi: spec.midi,
                spec: spec,
                pivotNode: pivotNode,
                meshNode: meshNode,
                material: mat,
                accentStripNode: stripNode,
                accentMaterial: stripMat,
                labelNode: labelNode,
                noteLabelImage: noteImage,
                solfegeLabelImage: solfegeImage
            )
            keyEntries.append(entry)
            keyByMidi[spec.midi] = entry
        }
    }

    private func buildRipplePool() {
        let templatePlane = SCNPlane(width: 1.0, height: 1.0)
        rippleSlots.reserveCapacity(Self.ripplePoolSize)
        for idx in 0..<Self.ripplePoolSize {
            let plane = templatePlane.copy() as! SCNPlane
            let mat = SCNMaterial()
            mat.lightingModel = .constant
            mat.diffuse.contents = rippleImage
            mat.blendMode = .add
            mat.writesToDepthBuffer = false
            mat.readsFromDepthBuffer = true
            plane.materials = [mat]

            let node = SCNNode(geometry: plane)
            node.name = "KeyRipple_\(idx)"
            node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
            node.renderingOrder = 3
            node.isHidden = true
            addChildNode(node)
            rippleSlots.append(RippleSlot(node: node, material: mat))
        }
    }

    // MARK: - Procedural Textures

    private static func createRippleImage() -> UIImage {
        let size = CGSize(width: 256, height: 256)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))
            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let colors = [
                UIColor(white: 1.0, alpha: 0.18).cgColor,
                UIColor(white: 1.0, alpha: 0.09).cgColor,
                UIColor(white: 1.0, alpha: 0.44).cgColor,
                UIColor(white: 1.0, alpha: 0.14).cgColor,
                UIColor(white: 1.0, alpha: 0.0).cgColor,
            ] as CFArray
            let locations: [CGFloat] = [0.0, 0.42, 0.70, 0.86, 1.0]
            if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: locations) {
                let center = CGPoint(x: size.width * 0.5, y: size.height * 0.5)
                cg.drawRadialGradient(
                    grad,
                    startCenter: center,
                    startRadius: size.width * 0.06,
                    endCenter: center,
                    endRadius: size.width * 0.48,
                    options: []
                )
            }
        }
    }

    private func createNameplateImage() -> UIImage {
        let size = CGSize(width: 1024, height: 192)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))

            let text = "P I A N O V I S"
            let font = UIFont(name: "Georgia-Bold", size: 78) ?? UIFont.systemFont(ofSize: 78, weight: .semibold)
            let paragraph = NSMutableParagraphStyle()
            paragraph.alignment = .center

            let attributes: [NSAttributedString.Key: Any] = [
                .font: font,
                .foregroundColor: UIColor(red: 0.922, green: 0.816, blue: 0.541, alpha: 1.0), // #ebd08a
                .paragraphStyle: paragraph,
                .kern: 6.0,
            ]
            let attributed = NSAttributedString(string: text, attributes: attributes)
            let textBounds = attributed.size()
            let drawRect = CGRect(
                x: (size.width - textBounds.width) * 0.5,
                y: (size.height - textBounds.height) * 0.5,
                width: textBounds.width,
                height: textBounds.height
            )
            attributed.draw(in: drawRect)
        }
    }

    private func createKeyLabelImage(text: String, isMiddleC: Bool) -> UIImage {
        let size = CGSize(width: 128, height: 128)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))

            if isMiddleC {
                cg.setFillColor(UIColor(red: 0.784, green: 0.592, blue: 0.196, alpha: 1.0).cgColor)
                cg.fillEllipse(in: CGRect(x: 54, y: 18, width: 20, height: 20))
            }

            let fontSize: CGFloat = text.count > 2 ? 44 : 54
            let font = UIFont.systemFont(ofSize: fontSize, weight: .heavy)
            let color = isMiddleC
                ? UIColor(red: 0.431, green: 0.271, blue: 0.024, alpha: 1.0) // #6e4506
                : UIColor(red: 0.078, green: 0.094, blue: 0.133, alpha: 0.94) // #141822

            let paragraph = NSMutableParagraphStyle()
            paragraph.alignment = .center
            let attrs: [NSAttributedString.Key: Any] = [
                .font: font,
                .foregroundColor: color,
                .paragraphStyle: paragraph,
            ]
            let attrStr = NSAttributedString(string: text, attributes: attrs)
            let strSize = attrStr.size()
            let yOffset: CGFloat = isMiddleC ? 54 : (size.height - strSize.height) * 0.5
            attrStr.draw(in: CGRect(x: 0, y: yOffset, width: size.width, height: strSize.height))
        }
    }

    private func colorFromSIMD(_ rgb: SIMD3<Float>) -> UIColor {
        UIColor(
            red: CGFloat(max(0, min(1, rgb.x))),
            green: CGFloat(max(0, min(1, rgb.y))),
            blue: CGFloat(max(0, min(1, rgb.z))),
            alpha: 1.0
        )
    }
}
