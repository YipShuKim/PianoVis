import Foundation
import Metal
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

    /// Uploads a `UIImage` once into a premultiplied `RGBA8` `MTLTexture` so SceneKit never
    /// runs `C3DBitmapFixIncorrectPremultiply` on the CPU when assigning `diffuse.contents`.
    static func makeMetalTexture(from image: UIImage, device: MTLDevice?) -> Any {
        guard let device, let cgImage = image.cgImage else { return image }
        let width = cgImage.width
        let height = cgImage.height
        guard width > 0, height > 0 else { return image }
        let bytesPerRow = width * 4
        var pixelBytes = [UInt8](repeating: 0, count: bytesPerRow * height)
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        let drawn = pixelBytes.withUnsafeMutableBytes { rawBuf -> Bool in
            guard let base = rawBuf.baseAddress,
                  let ctx = CGContext(
                      data: base,
                      width: width,
                      height: height,
                      bitsPerComponent: 8,
                      bytesPerRow: bytesPerRow,
                      space: colorSpace,
                      bitmapInfo: bitmapInfo
                  )
            else {
                return false
            }
            ctx.clear(CGRect(x: 0, y: 0, width: width, height: height))
            ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        guard drawn else { return image }
        let desc = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: .rgba8Unorm,
            width: width,
            height: height,
            mipmapped: false
        )
        desc.usage = .shaderRead
        desc.storageMode = .shared
        guard let texture = device.makeTexture(descriptor: desc) else { return image }
        pixelBytes.withUnsafeBytes { rawBuf in
            if let base = rawBuf.baseAddress {
                texture.replace(
                    region: MTLRegionMake2D(0, 0, width, height),
                    mipmapLevel: 0,
                    withBytes: base,
                    bytesPerRow: bytesPerRow
                )
            }
        }
        return texture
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
        let batchSlotIndex: Int
        let vertexStart: Int
        let vertexCount: Int
        let pivotY: Float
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
        var lastAppliedAngle: Float = 0
        var lastAppliedPress: Float = 0
        var lastAppliedGlow: Float = 0
        var lastAppliedOwner: KeyVisualOwner = .none
        var isLit: Bool = false
        var stripVisible: Bool = false
        var stripColor: SIMD3<Float> = SIMD3<Float>(0.988, 0.827, 0.302)
        var stripAlpha: Float = 0

        init(
            midi: Int,
            spec: PianoStageMetrics.KeyGeometrySpec,
            batchSlotIndex: Int,
            vertexStart: Int,
            vertexCount: Int
        ) {
            self.midi = midi
            self.spec = spec
            self.batchSlotIndex = batchSlotIndex
            self.vertexStart = vertexStart
            self.vertexCount = vertexCount
            self.pivotY = spec.isBlack
                ? (PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight)
                : PianoStageMetrics.whiteKeyTopY
            self.maxDipAngle = spec.isBlack ? 0.076 : 0.082
            self.leverArm = spec.isBlack
                ? (PianoStageMetrics.blackKeyCenterZ + 0.24 - PianoStageMetrics.keyBackZ)
                : (PianoStageMetrics.keyFrontZ - 0.34 - PianoStageMetrics.keyBackZ)
        }
    }

    private struct CachedKeyMeshSlice {
        let positions: [Float]
        let normals: [Float]
        let indices: [UInt32]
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
    private static let labelAtlasGridSize: Int = 8
    private static let labelAtlasCellPixels: Int = 128
    private static let labelAtlasPixels: Int = labelAtlasGridSize * labelAtlasCellPixels // 1024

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

    private let idleWhiteKeyMaterial = SCNMaterial()
    private let idleBlackKeyMaterial = SCNMaterial()

    private static let keyVertexColorGeometryModifier = """
    #pragma varyings
    float4 pvKeyColor;
    #pragma body
    out.pvKeyColor = _geometry.color;
    """

    private static let keyVertexColorSurfaceModifier = """
    #pragma body
    _surface.diffuse = float4(in.pvKeyColor.rgb, 1.0);
    _surface.emission = float4(in.pvKeyColor.rgb * in.pvKeyColor.a, 1.0);
    """

    private static let stripColorGeometryModifier = """
    #pragma varyings
    float4 pvStripColor;
    #pragma body
    out.pvStripColor = _geometry.color;
    """

    private static let stripColorFragmentModifier = """
    #pragma transparent
    #pragma body
    float pvA = in.pvStripColor.a;
    _output.color = float4(in.pvStripColor.rgb * pvA, pvA);
    """

    private static let keyRingSlots: Int = 3
    private static let keyFloatsPerVertex: Int = 10 // pos3 + norm3 + color4
    private static let maxActiveLedStrips: Int = 88
    private static let stripVertsPerItem: Int = 24 // 6 flat faces × 4 verts
    private static let stripTrisPerItem: Int = 12
    private static let stripFloatsPerVertex: Int = 7 // pos3 + color4

    private static let whiteKeyBaseLin = PianoStageMetrics.srgbToLinear(whiteKeyBase)
    private static let blackKeyBaseLin = PianoStageMetrics.srgbToLinear(blackKeyBase)

    private let whiteKeysBatchNode = SCNNode()
    private let blackKeysBatchNode = SCNNode()
    private let ledStripsBatchNode = SCNNode()
    private let ledStripsMaterial = SCNMaterial()

    private var whiteKeyRestSlices: [CachedKeyMeshSlice] = []
    private var blackKeyRestSlices: [CachedKeyMeshSlice] = []
    private var whiteKeyStaging: [Float] = []
    private var blackKeyStaging: [Float] = []
    private var whiteKeyVertCount: Int = 0
    private var blackKeyVertCount: Int = 0
    private var whiteKeyTriCount: Int = 0
    private var blackKeyTriCount: Int = 0
    private var whiteKeyMetalBuffers: [MTLBuffer] = []
    private var whiteKeyGeometries: [SCNGeometry] = []
    private var blackKeyMetalBuffers: [MTLBuffer] = []
    private var blackKeyGeometries: [SCNGeometry] = []
    private var whiteKeyRingSlot: Int = 0
    private var blackKeyRingSlot: Int = 0

    private var stripMetalBuffers: [MTLBuffer] = []
    private var stripGeometries: [SCNGeometry] = []
    private var stripElements: [SCNGeometryElement] = []
    private var stripRingSlot: Int = 0
    private var stripStaging: [Float] = []
    private var activeStripCount: Int = 0
    private var lastStripCount: Int = 0

    private var keyBatchBounds: (min: SCNVector3, max: SCNVector3) = (
        SCNVector3(PianoStageMetrics.keyMinX - 0.5, -0.5, PianoStageMetrics.keyBackZ - 0.5),
        SCNVector3(PianoStageMetrics.keyMaxX + 0.5, 1.0, PianoStageMetrics.keyFrontZ + 0.5)
    )

    private let ebonyMat = SCNMaterial()
    private let matteInnerMat = SCNMaterial()
    private let floorMat = SCNMaterial()

    private let labelAtlasNode = SCNNode()
    private let labelAtlasMaterial = SCNMaterial()
    private let noteLabelAtlasImage: UIImage
    private let solfegeLabelAtlasImage: UIImage
    private var labelPositions: [Float] = []
    private var labelTexCoordSource: SCNGeometrySource?
    private var labelIndexElement: SCNGeometryElement?
    private var labelPosMetalBuffers: [MTLBuffer] = []
    private var labelGeometries: [SCNGeometry] = []
    private var labelRingSlot: Int = 0
    private var labelGeometryBounds: (min: SCNVector3, max: SCNVector3) = (
        SCNVector3(-7.0, -0.3, -1.0),
        SCNVector3(7.0, 0.7, 1.0)
    )
    private var labelGeometryDirty: Bool = false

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
        self.noteLabelAtlasImage = Self.createKeyLabelAtlasImage(mode: .note)
        self.solfegeLabelAtlasImage = Self.createKeyLabelAtlasImage(mode: .solfege)
        super.init()
        name = "PianoKeyboard3D"
        configureSharedKeyMaterials()
        buildPianoBody()
        buildKeys()
        buildWhiteKeyLabelAtlasNode()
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
            ebonyMat.diffuse.contents = UIColor(red: 0.145, green: 0.180, blue: 0.251, alpha: 1.0) // #252e40
            ebonyMat.specular.contents = UIColor(red: 0.46, green: 0.54, blue: 0.68, alpha: 1.0)
            ebonyMat.shininess = 38.0
            ebonyMat.emission.contents = UIColor(red: 0.043, green: 0.063, blue: 0.114, alpha: 1.0) // #0b101d
            ebonyMat.emission.intensity = 0.14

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
            ebonyMat.specular.contents = UIColor(red: 0.46, green: 0.54, blue: 0.68, alpha: 1.0)
            ebonyMat.shininess = 32.0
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
        ledStripsMaterial.blendMode = targetBlend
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

    private var previousContacts: [Int: String] = [:]

    func update(
        dt: Float,
        contacts: HandContactFrame,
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

        // 同键重击即使落在相邻两帧，也按新的音符编号触发波纹。
        for note in contacts.notes {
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
                if !entry.wasPressed || previousContacts[note.midi] != note.id {
                    spawnRipple(
                        midi: note.midi,
                        color: note.hand == .right ? Self.rhBright : Self.lhBright,
                        velocity: pressVel,
                        showDynamics: settings.showDynamics
                    )
                }
            }
        }

        previousContacts = contacts.contactIds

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
        var anyWhiteLabelMoved = false
        var anyWhiteDirty = false
        var anyBlackDirty = false
        var anyStripDirty = false
        var nextStripCount = 0

        for entry in keyEntries {
            let isTargetActive = entry.targetPress > 0
            if !isTargetActive
                && entry.currentPress == 0
                && entry.currentGlow == 0
                && entry.lastAppliedGlow == 0
                && !entry.isLit
                && !entry.stripVisible {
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
            let angleChanged = abs(angle - entry.lastAppliedAngle) > 0.0002
            if angleChanged {
                entry.lastAppliedAngle = angle
                keyDipByMidi[entry.midi] = -sin(angle) * entry.leverArm
                if !entry.spec.isBlack {
                    updateWhiteKeyLabelQuad(spec: entry.spec, angle: angle)
                    anyWhiteLabelMoved = true
                }
                anyStripDirty = true
            }

            let glowDelta = abs(entry.currentGlow - entry.lastAppliedGlow)
            let pressDelta = abs(entry.currentPress - entry.lastAppliedPress)
            let ownerChanged = entry.activeOwner != entry.lastAppliedOwner
            let shouldBeActive = (entry.currentPress > 0.001 || entry.currentGlow > 0.001 || entry.targetOwner != .none)
                && entry.activeOwner != .none
            let lightChanged = glowDelta > 0.006
                || pressDelta > 0.006
                || ownerChanged
                || (entry.currentGlow == 0 && entry.lastAppliedGlow != 0)
                || (shouldBeActive != entry.isLit)

            if lightChanged {
                applyKeyLightingState(entry: entry, isActive: shouldBeActive)
                entry.lastAppliedGlow = entry.currentGlow
                entry.lastAppliedPress = entry.currentPress
                entry.lastAppliedOwner = entry.activeOwner
                anyStripDirty = true
            }

            if angleChanged || lightChanged {
                updateKeySliceInStaging(entry: entry)
                if entry.spec.isBlack {
                    anyBlackDirty = true
                } else {
                    anyWhiteDirty = true
                }
            }

            if entry.stripVisible {
                nextStripCount += 1
            }
        }

        if anyWhiteDirty {
            commitKeyBatch(isBlack: false)
        }
        if anyBlackDirty {
            commitKeyBatch(isBlack: true)
        }
        if anyStripDirty || nextStripCount != lastStripCount {
            lastStripCount = nextStripCount
            rebuildAndCommitLedStrips()
        }

        if anyWhiteLabelMoved {
            labelGeometryDirty = true
            if appliedLabelMode != .none {
                rebuildWhiteKeyLabelGeometry()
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

    private func configureSharedKeyMaterials() {
        idleWhiteKeyMaterial.lightingModel = .phong
        idleWhiteKeyMaterial.diffuse.contents = UIColor.white
        idleWhiteKeyMaterial.specular.contents = UIColor(red: 0.333, green: 0.322, blue: 0.290, alpha: 1.0) // #55524a
        idleWhiteKeyMaterial.shininess = 92.0
        idleWhiteKeyMaterial.emission.contents = UIColor.black
        idleWhiteKeyMaterial.shaderModifiers = [
            .geometry: Self.keyVertexColorGeometryModifier,
            .surface: Self.keyVertexColorSurfaceModifier,
        ]

        idleBlackKeyMaterial.lightingModel = .phong
        idleBlackKeyMaterial.diffuse.contents = UIColor.white
        idleBlackKeyMaterial.specular.contents = UIColor(red: 0.68, green: 0.76, blue: 0.88, alpha: 1.0) // crisp silver Steinway sheen
        idleBlackKeyMaterial.shininess = 56.0
        idleBlackKeyMaterial.emission.contents = UIColor.black
        idleBlackKeyMaterial.shaderModifiers = [
            .geometry: Self.keyVertexColorGeometryModifier,
            .surface: Self.keyVertexColorSurfaceModifier,
        ]

        ledStripsMaterial.lightingModel = .constant
        ledStripsMaterial.blendMode = isDarkTheme ? .add : .alpha
        ledStripsMaterial.writesToDepthBuffer = false
        ledStripsMaterial.readsFromDepthBuffer = true
        ledStripsMaterial.shaderModifiers = [
            .geometry: Self.stripColorGeometryModifier,
            .fragment: Self.stripColorFragmentModifier,
        ]
    }

    private func applyKeyLightingState(entry: KeyEntry, isActive: Bool) {
        entry.isLit = isActive
        let press = entry.currentPress
        let glow = entry.currentGlow
        let isBlack = entry.spec.isBlack
        if isActive && press > 0.015 && glow > 0.004 {
            let stripAlpha = min(0.95, press * (isBlack ? 0.88 : 0.94))
            let stripTint = simd_mix(entry.activeColor, brightColor(for: entry.activeOwner), SIMD3<Float>(repeating: 0.45))
            entry.stripColor = PianoStageMetrics.srgbToLinear(stripTint)
            entry.stripAlpha = stripAlpha
            entry.stripVisible = true
        } else {
            entry.stripVisible = false
            entry.stripAlpha = 0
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
        switch mode {
        case .none:
            labelAtlasNode.isHidden = true
        case .note:
            labelAtlasMaterial.diffuse.contents = noteLabelAtlasImage
            if labelGeometryDirty {
                rebuildWhiteKeyLabelGeometry()
            }
            labelAtlasNode.isHidden = false
        case .solfege:
            labelAtlasMaterial.diffuse.contents = solfegeLabelAtlasImage
            if labelGeometryDirty {
                rebuildWhiteKeyLabelGeometry()
            }
            labelAtlasNode.isHidden = false
        }
    }

    // MARK: - Piano Chassis & Stage Construction

    private func buildPianoBody() {
        let totalW = CGFloat(PianoStageMetrics.keyboardTotalWidth)
        let cheekW: CGFloat = 0.64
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

        // 1. Inner keybed base underneath keys (matching Web PianoKeyboard3D.ts)
        let bedGeo = Self.makeChamferedBoxGeometry(
            width: Float(fullBodyW - 0.08),
            height: 0.27,
            length: 3.04,
            chamferRadius: 0.01,
            material: matteInnerMat
        )
        let bedNode = SCNNode(geometry: bedGeo)
        bedNode.simdPosition = SIMD3<Float>(0, -0.145, -0.66)
        addChildNode(bedNode)

        // 2-3 & 5. Batched static ebony concert cabinet (all lower tiers tucked behind cheek front +0.96)
        let ebonyBoxSpecs: [BoxMeshSpec] = [
            // Front keyslip (front at +0.91)
            BoxMeshSpec(
                width: Float(totalW + 0.12),
                height: 0.25,
                length: 0.16,
                chamferRadius: 0.012,
                transform: Self.translationMatrix(0, -0.01, keyFrontZ + 0.09)
            ),
            // Full-height sealed fallboard wall
            BoxMeshSpec(
                width: Float(totalW + 0.12),
                height: 0.56,
                length: 0.18,
                chamferRadius: 0.012,
                transform: Self.translationMatrix(0, 0.14, -0.85)
            ),
            // Deep rear concert case (top at +0.40, safely under waterfall runway y >= 0.422)
            BoxMeshSpec(
                width: Float(fullBodyW - 0.16),
                height: 0.78,
                length: 1.32,
                chamferRadius: 0.016,
                transform: Self.translationMatrix(0, 0.01, -1.60)
            ),
            // Tiered keybed surround (front at +0.92, tucked behind cheek front +0.96)
            BoxMeshSpec(
                width: Float(fullBodyW + 0.06),
                height: 0.25,
                length: 3.16,
                chamferRadius: 0.016,
                transform: Self.translationMatrix(0, -0.235, -0.66)
            ),
            // Recessed shadow reveal band
            BoxMeshSpec(
                width: Float(fullBodyW - 0.06),
                height: 0.06,
                length: 3.06,
                chamferRadius: 0.008,
                transform: Self.translationMatrix(0, -0.39, -0.66)
            ),
            // Lower concert belly rail (front at +0.89, bottom at -0.59 >= -0.60)
            BoxMeshSpec(
                width: Float(fullBodyW),
                height: 0.17,
                length: 3.10,
                chamferRadius: 0.016,
                transform: Self.translationMatrix(0, -0.505, -0.66)
            ),
            // Rear upper architectural molding
            BoxMeshSpec(
                width: Float(fullBodyW + 0.04),
                height: 0.06,
                length: 0.12,
                chamferRadius: 0.01,
                transform: Self.translationMatrix(0, 0.38, -2.24)
            ),
        ]
        let ebonyNode = SCNNode(geometry: Self.makeMergedChamferedBoxes(ebonyBoxSpecs, material: ebonyMat))
        ebonyNode.name = "PianoCabinetEbony"
        addChildNode(ebonyNode)

        // 4. Sculpted full-depth curved grand-piano cheek blocks (left & right)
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

        // 6. Batched champagne-gold front & rear trim inlays
        let goldBoxSpecs: [BoxMeshSpec] = [
            BoxMeshSpec(
                width: Float(totalW + 0.08),
                height: 0.016,
                length: 0.018,
                chamferRadius: 0.003,
                transform: Self.translationMatrix(0, 0.115, keyFrontZ + 0.165)
            ),
            BoxMeshSpec(
                width: Float(totalW + 0.08),
                height: 0.012,
                length: 0.016,
                chamferRadius: 0.003,
                transform: Self.translationMatrix(0, 0.414, keyBackZ - 0.016)
            ),
        ]
        let goldNode = SCNNode(geometry: Self.makeMergedChamferedBoxes(goldBoxSpecs, material: goldMat))
        goldNode.name = "PianoCabinetGold"
        addChildNode(goldNode)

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
        let feltGeo = Self.makeChamferedBoxGeometry(
            width: Float(totalW + 0.04),
            height: 0.056,
            length: 0.068,
            chamferRadius: 0.010,
            material: feltMat
        )
        let feltNode = SCNNode(geometry: feltGeo)
        feltNode.simdPosition = SIMD3<Float>(0, PianoStageMetrics.whiteKeyTopY + 0.026, keyBackZ - 0.012)
        addChildNode(feltNode)

        // 9. Animated polished brass sustain damper rail + 9 lift brackets (merged into 1 node)
        damperBarNode.name = "SustainDamperBar"
        damperBrassMaterial.lightingModel = .phong
        damperBrassMaterial.diffuse.contents = UIColor(red: 0.902, green: 0.745, blue: 0.388, alpha: 1.0) // #e6be63
        damperBrassMaterial.specular.contents = UIColor(red: 1.0, green: 0.953, blue: 0.769, alpha: 1.0)
        damperBrassMaterial.shininess = 130.0
        damperBrassMaterial.emission.contents = UIColor(red: 0.706, green: 0.482, blue: 0.094, alpha: 1.0)
        damperBrassMaterial.emission.intensity = 0.22

        let bracketCount = 9
        var damperBoxSpecs: [BoxMeshSpec] = [
            BoxMeshSpec(
                width: Float(totalW + 0.04),
                height: 0.028,
                length: 0.024,
                chamferRadius: 0.005,
                transform: Self.translationMatrix(0, PianoStageMetrics.whiteKeyTopY + 0.046, keyBackZ - 0.010)
            ),
        ]
        damperBoxSpecs.reserveCapacity(bracketCount + 1)
        for i in 0..<bracketCount {
            let t = Float(i) / Float(bracketCount - 1) - 0.5
            damperBoxSpecs.append(BoxMeshSpec(
                width: 0.048,
                height: 0.050,
                length: 0.028,
                chamferRadius: 0.005,
                transform: Self.translationMatrix(
                    t * PianoStageMetrics.keyboardTotalWidth * 0.94,
                    PianoStageMetrics.whiteKeyTopY + 0.044,
                    keyBackZ - 0.012
                )
            ))
        }
        let damperMeshNode = SCNNode(geometry: Self.makeMergedChamferedBoxes(damperBoxSpecs, material: damperBrassMaterial))
        damperMeshNode.name = "SustainDamperBrass"
        damperBarNode.addChildNode(damperMeshNode)

        damperGlowMaterial.lightingModel = .constant
        damperGlowMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0)
        damperGlowMaterial.blendMode = .add
        damperGlowMaterial.writesToDepthBuffer = false
        damperGlowMaterial.transparency = 0.0

        let damperLipGeo = Self.makeChamferedBoxGeometry(
            width: Float(totalW + 0.04),
            height: 0.010,
            length: 0.012,
            chamferRadius: 0.003,
            material: damperGlowMaterial
        )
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
        let czBack: CGFloat = -2.26
        let czFront = CGFloat(PianoStageMetrics.keyFrontZ) + 0.22
        let keyBackZ = CGFloat(PianoStageMetrics.keyBackZ)

        let path = UIBezierPath()
        path.move(to: CGPoint(x: czBack, y: -0.36))
        path.addLine(to: CGPoint(x: czFront, y: -0.36))
        path.addLine(to: CGPoint(x: czFront, y: 0.32))
        path.addQuadCurve(to: CGPoint(x: czFront - 0.42, y: 0.44), controlPoint: CGPoint(x: czFront - 0.10, y: 0.44))
        path.addLine(to: CGPoint(x: keyBackZ - 0.08, y: 0.56))
        path.addQuadCurve(to: CGPoint(x: keyBackZ - 0.72, y: 0.46), controlPoint: CGPoint(x: keyBackZ - 0.42, y: 0.58))
        path.addLine(to: CGPoint(x: czBack + 0.18, y: 0.40))
        path.addQuadCurve(to: CGPoint(x: czBack, y: 0.26), controlPoint: CGPoint(x: czBack, y: 0.40))
        path.close()

        let shape = SCNShape(path: path, extrusionDepth: cheekWidth)
        shape.chamferRadius = 0.024
        shape.materials = [material]
        return shape
    }

    // MARK: - 88 Keys, Batched Label Atlas & Ripple Pool Construction

    private func buildKeys() {
        keyEntries.removeAll(keepingCapacity: true)
        keyEntries.reserveCapacity(PianoStageMetrics.totalKeys)
        whiteKeyRestSlices.removeAll(keepingCapacity: true)
        whiteKeyRestSlices.reserveCapacity(PianoStageMetrics.totalWhiteKeys)
        blackKeyRestSlices.removeAll(keepingCapacity: true)
        blackKeyRestSlices.reserveCapacity(PianoStageMetrics.totalKeys - PianoStageMetrics.totalWhiteKeys)

        var whiteIndices: [UInt32] = []
        var blackIndices: [UInt32] = []
        whiteKeyVertCount = 0
        blackKeyVertCount = 0

        var blackCursor = 0
        for spec in PianoStageMetrics.allKeySpecs {
            let pivotY: Float = spec.isBlack
                ? (PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight)
                : PianoStageMetrics.whiteKeyTopY

            var slicePos: [Float] = []
            var sliceNorm: [Float] = []
            var sliceIdx: [UInt32] = []
            let batchSlot: Int
            let vertStart: Int
            let vertCount: Int

            if spec.isBlack {
                batchSlot = blackCursor
                blackCursor += 1
                Self.appendSteinwayBlackKey(
                    ox: spec.x,
                    oy: pivotY,
                    oz: PianoStageMetrics.keyBackZ,
                    positions: &slicePos,
                    normals: &sliceNorm,
                    indices: &sliceIdx
                )
                vertStart = blackKeyVertCount
                vertCount = slicePos.count / 3
                for idx in sliceIdx {
                    blackIndices.append(UInt32(vertStart) + idx)
                }
                blackKeyVertCount += vertCount
                blackKeyRestSlices.append(CachedKeyMeshSlice(positions: slicePos, normals: sliceNorm, indices: sliceIdx))
            } else {
                batchSlot = spec.whiteIndex
                Self.appendChamferedWhiteKey(
                    ox: spec.x,
                    oy: pivotY,
                    oz: PianoStageMetrics.keyBackZ,
                    positions: &slicePos,
                    normals: &sliceNorm,
                    indices: &sliceIdx
                )
                vertStart = whiteKeyVertCount
                vertCount = slicePos.count / 3
                for idx in sliceIdx {
                    whiteIndices.append(UInt32(vertStart) + idx)
                }
                whiteKeyVertCount += vertCount
                whiteKeyRestSlices.append(CachedKeyMeshSlice(positions: slicePos, normals: sliceNorm, indices: sliceIdx))
            }

            let entry = KeyEntry(
                midi: spec.midi,
                spec: spec,
                batchSlotIndex: batchSlot,
                vertexStart: vertStart,
                vertexCount: vertCount
            )
            keyEntries.append(entry)
            keyByMidi[spec.midi] = entry
        }

        whiteKeyTriCount = whiteIndices.count / 3
        blackKeyTriCount = blackIndices.count / 3
        whiteKeyStaging = [Float](repeating: 0, count: whiteKeyVertCount * Self.keyFloatsPerVertex)
        blackKeyStaging = [Float](repeating: 0, count: blackKeyVertCount * Self.keyFloatsPerVertex)

        for entry in keyEntries {
            updateKeySliceInStaging(entry: entry)
        }

        let device = MTLCreateSystemDefaultDevice()
        buildRingKeyBatch(
            node: whiteKeysBatchNode,
            nodeName: "AllWhiteKeysBatch",
            staging: whiteKeyStaging,
            baseIndices: whiteIndices,
            vertCountPerSlot: whiteKeyVertCount,
            triCountPerSlot: whiteKeyTriCount,
            material: idleWhiteKeyMaterial,
            device: device,
            outBuffers: &whiteKeyMetalBuffers,
            outGeometries: &whiteKeyGeometries
        )
        addChildNode(whiteKeysBatchNode)

        buildRingKeyBatch(
            node: blackKeysBatchNode,
            nodeName: "AllBlackKeysBatch",
            staging: blackKeyStaging,
            baseIndices: blackIndices,
            vertCountPerSlot: blackKeyVertCount,
            triCountPerSlot: blackKeyTriCount,
            material: idleBlackKeyMaterial,
            device: device,
            outBuffers: &blackKeyMetalBuffers,
            outGeometries: &blackKeyGeometries
        )
        addChildNode(blackKeysBatchNode)

        buildSingleGeometryLedStripsBatch(device: device)
        addChildNode(ledStripsBatchNode)
    }

    private func buildRingKeyBatch(
        node: SCNNode,
        nodeName: String,
        staging: [Float],
        baseIndices: [UInt32],
        vertCountPerSlot: Int,
        triCountPerSlot: Int,
        material: SCNMaterial,
        device: MTLDevice?,
        outBuffers: inout [MTLBuffer],
        outGeometries: inout [SCNGeometry]
    ) {
        let slots = Self.keyRingSlots
        let floatStride = Self.keyFloatsPerVertex
        let byteStride = floatStride * MemoryLayout<Float>.size
        let slotBytes = vertCountPerSlot * byteStride

        outBuffers.removeAll(keepingCapacity: true)
        outGeometries.removeAll(keepingCapacity: true)
        guard let device else { return }

        let indexData: Data
        let bytesPerIndex: Int
        if vertCountPerSlot <= Int(UInt16.max) {
            let u16 = baseIndices.map { UInt16($0) }
            indexData = u16.withUnsafeBufferPointer { Data(buffer: $0) }
            bytesPerIndex = MemoryLayout<UInt16>.size
        } else {
            indexData = baseIndices.withUnsafeBufferPointer { Data(buffer: $0) }
            bytesPerIndex = MemoryLayout<UInt32>.size
        }

        for _ in 0..<slots {
            guard let buf = device.makeBuffer(length: slotBytes, options: .storageModeShared) else {
                outBuffers.removeAll()
                outGeometries.removeAll()
                return
            }
            staging.withUnsafeBytes { rawBuf in
                if let src = rawBuf.baseAddress {
                    memcpy(buf.contents(), src, rawBuf.count)
                }
            }
            let elem = SCNGeometryElement(
                data: indexData,
                primitiveType: .triangles,
                primitiveCount: triCountPerSlot,
                bytesPerIndex: bytesPerIndex
            )
            let sources = [
                SCNGeometrySource(buffer: buf, vertexFormat: .float3, semantic: .vertex, vertexCount: vertCountPerSlot, dataOffset: 0, dataStride: byteStride),
                SCNGeometrySource(buffer: buf, vertexFormat: .float3, semantic: .normal, vertexCount: vertCountPerSlot, dataOffset: 12, dataStride: byteStride),
                SCNGeometrySource(buffer: buf, vertexFormat: .float4, semantic: .color, vertexCount: vertCountPerSlot, dataOffset: 24, dataStride: byteStride),
            ]
            let geo = SCNGeometry(sources: sources, elements: [elem])
            geo.materials = [material]
            geo.boundingBox = keyBatchBounds
            outBuffers.append(buf)
            outGeometries.append(geo)
        }
        node.name = nodeName
        node.geometry = outGeometries[0]
        node.boundingBox = keyBatchBounds
    }

    private func updateKeySliceInStaging(entry: KeyEntry) {
        let isBlack = entry.spec.isBlack
        let slice = isBlack ? blackKeyRestSlices[entry.batchSlotIndex] : whiteKeyRestSlices[entry.batchSlotIndex]
        let angle = entry.lastAppliedAngle
        let cosA = cos(angle)
        let sinA = sin(angle)
        let pivotY = entry.pivotY
        let keyBackZ = PianoStageMetrics.keyBackZ

        let colorLin: SIMD3<Float>
        let emScale: Float
        if entry.isLit {
            let baseRgb = isBlack ? Self.blackKeyBase : Self.whiteKeyBase
            let tintAmt: Float = isBlack
                ? min(0.70, entry.currentGlow * 0.64)
                : min(0.92, max(entry.currentPress * 0.88, entry.currentGlow * 0.86))
            let diffused = simd_mix(baseRgb, entry.activeColor, SIMD3<Float>(repeating: tintAmt))
            colorLin = PianoStageMetrics.srgbToLinear(diffused)
            emScale = entry.currentGlow > 0.005
                ? (isBlack ? entry.currentGlow * 0.72 : entry.currentGlow * 0.08)
                : 0.0
        } else {
            colorLin = isBlack ? Self.blackKeyBaseLin : Self.whiteKeyBaseLin
            emScale = 0.0
        }

        let posArr = slice.positions
        let normArr = slice.normals
        let vCount = entry.vertexCount
        let vStart = entry.vertexStart
        let floatStride = Self.keyFloatsPerVertex
        let rotated = abs(angle) > 0.0002

        if isBlack {
            for vi in 0..<vCount {
                let pBase = vi * 3
                let px = posArr[pBase]
                let py = posArr[pBase + 1]
                let pz = posArr[pBase + 2]
                let nx = normArr[pBase]
                let ny = normArr[pBase + 1]
                let nz = normArr[pBase + 2]
                let dst = (vStart + vi) * floatStride
                if rotated {
                    let dy = py - pivotY
                    let dz = pz - keyBackZ
                    blackKeyStaging[dst + 0] = px
                    blackKeyStaging[dst + 1] = pivotY + dy * cosA - dz * sinA
                    blackKeyStaging[dst + 2] = keyBackZ + dy * sinA + dz * cosA
                    blackKeyStaging[dst + 3] = nx
                    blackKeyStaging[dst + 4] = ny * cosA - nz * sinA
                    blackKeyStaging[dst + 5] = ny * sinA + nz * cosA
                } else {
                    blackKeyStaging[dst + 0] = px
                    blackKeyStaging[dst + 1] = py
                    blackKeyStaging[dst + 2] = pz
                    blackKeyStaging[dst + 3] = nx
                    blackKeyStaging[dst + 4] = ny
                    blackKeyStaging[dst + 5] = nz
                }
                blackKeyStaging[dst + 6] = colorLin.x
                blackKeyStaging[dst + 7] = colorLin.y
                blackKeyStaging[dst + 8] = colorLin.z
                blackKeyStaging[dst + 9] = emScale
            }
        } else {
            for vi in 0..<vCount {
                let pBase = vi * 3
                let px = posArr[pBase]
                let py = posArr[pBase + 1]
                let pz = posArr[pBase + 2]
                let nx = normArr[pBase]
                let ny = normArr[pBase + 1]
                let nz = normArr[pBase + 2]
                let dst = (vStart + vi) * floatStride
                if rotated {
                    let dy = py - pivotY
                    let dz = pz - keyBackZ
                    whiteKeyStaging[dst + 0] = px
                    whiteKeyStaging[dst + 1] = pivotY + dy * cosA - dz * sinA
                    whiteKeyStaging[dst + 2] = keyBackZ + dy * sinA + dz * cosA
                    whiteKeyStaging[dst + 3] = nx
                    whiteKeyStaging[dst + 4] = ny * cosA - nz * sinA
                    whiteKeyStaging[dst + 5] = ny * sinA + nz * cosA
                } else {
                    whiteKeyStaging[dst + 0] = px
                    whiteKeyStaging[dst + 1] = py
                    whiteKeyStaging[dst + 2] = pz
                    whiteKeyStaging[dst + 3] = nx
                    whiteKeyStaging[dst + 4] = ny
                    whiteKeyStaging[dst + 5] = nz
                }
                whiteKeyStaging[dst + 6] = colorLin.x
                whiteKeyStaging[dst + 7] = colorLin.y
                whiteKeyStaging[dst + 8] = colorLin.z
                whiteKeyStaging[dst + 9] = emScale
            }
        }
    }

    private func commitKeyBatch(isBlack: Bool) {
        if isBlack {
            guard blackKeyMetalBuffers.count == Self.keyRingSlots else { return }
            blackKeyRingSlot = (blackKeyRingSlot + 1) % Self.keyRingSlots
            blackKeyStaging.withUnsafeBytes { rawBuf in
                if let src = rawBuf.baseAddress {
                    memcpy(blackKeyMetalBuffers[blackKeyRingSlot].contents(), src, rawBuf.count)
                }
            }
            blackKeysBatchNode.geometry = blackKeyGeometries[blackKeyRingSlot]
        } else {
            guard whiteKeyMetalBuffers.count == Self.keyRingSlots else { return }
            whiteKeyRingSlot = (whiteKeyRingSlot + 1) % Self.keyRingSlots
            whiteKeyStaging.withUnsafeBytes { rawBuf in
                if let src = rawBuf.baseAddress {
                    memcpy(whiteKeyMetalBuffers[whiteKeyRingSlot].contents(), src, rawBuf.count)
                }
            }
            whiteKeysBatchNode.geometry = whiteKeyGeometries[whiteKeyRingSlot]
        }
    }

    private func buildSingleGeometryLedStripsBatch(device: MTLDevice?) {
        let maxItems = Self.maxActiveLedStrips
        let slots = Self.keyRingSlots
        let vertsPerSlot = maxItems * Self.stripVertsPerItem
        let trisPerSlot = maxItems * Self.stripTrisPerItem
        let byteStride = Self.stripFloatsPerVertex * MemoryLayout<Float>.size
        let slotBytes = vertsPerSlot * byteStride

        stripStaging = [Float](repeating: 0, count: vertsPerSlot * Self.stripFloatsPerVertex)
        stripMetalBuffers.removeAll(keepingCapacity: true)
        stripGeometries.removeAll(keepingCapacity: true)
        stripElements.removeAll(keepingCapacity: true)
        guard let device else { return }

        var baseIdx: [UInt16] = []
        baseIdx.reserveCapacity(trisPerSlot * 3)
        for item in 0..<maxItems {
            let itemBase = item * Self.stripVertsPerItem
            for face in 0..<6 {
                let fb = UInt16(itemBase + face * 4)
                baseIdx.append(contentsOf: [fb, fb + 1, fb + 2, fb, fb + 2, fb + 3])
            }
        }
        let idxData = baseIdx.withUnsafeBufferPointer { Data(buffer: $0) }

        for _ in 0..<slots {
            guard let buf = device.makeBuffer(length: slotBytes, options: .storageModeShared) else {
                stripMetalBuffers.removeAll()
                stripGeometries.removeAll()
                stripElements.removeAll()
                return
            }
            let elem = SCNGeometryElement(
                data: idxData,
                primitiveType: .triangles,
                primitiveCount: trisPerSlot,
                bytesPerIndex: MemoryLayout<UInt16>.size
            )
            elem.primitiveRange = NSRange(location: 0, length: 0)
            let sources = [
                SCNGeometrySource(buffer: buf, vertexFormat: .float3, semantic: .vertex, vertexCount: vertsPerSlot, dataOffset: 0, dataStride: byteStride),
                SCNGeometrySource(buffer: buf, vertexFormat: .float4, semantic: .color, vertexCount: vertsPerSlot, dataOffset: 12, dataStride: byteStride),
            ]
            let geo = SCNGeometry(sources: sources, elements: [elem])
            geo.materials = [ledStripsMaterial]
            geo.boundingBox = keyBatchBounds
            stripMetalBuffers.append(buf)
            stripElements.append(elem)
            stripGeometries.append(geo)
        }
        ledStripsBatchNode.name = "KeyLedStripsBatch"
        ledStripsBatchNode.geometry = stripGeometries[0]
        ledStripsBatchNode.boundingBox = keyBatchBounds
        ledStripsBatchNode.renderingOrder = 2
        ledStripsBatchNode.isHidden = true
    }

    private func rebuildAndCommitLedStrips() {
        guard stripMetalBuffers.count == Self.keyRingSlots else { return }
        var count = 0
        let stride = Self.stripFloatsPerVertex
        let keyBackZ = PianoStageMetrics.keyBackZ

        for entry in keyEntries where entry.stripVisible && count < Self.maxActiveLedStrips {
            let isBlack = entry.spec.isBlack
            let hw: Float = (isBlack ? (PianoStageMetrics.blackKeyWidth - 0.032) : (PianoStageMetrics.whiteKeyWidth - 0.026)) * 0.5
            let hh: Float = (isBlack ? 0.018 : 0.026) * 0.5
            let hd: Float = 0.009
            let localY: Float = isBlack ? -0.012 : -0.014
            let localZ: Float = isBlack ? (PianoStageMetrics.blackKeyDepth - 0.08) : (PianoStageMetrics.whiteKeyDepth + 0.002)
            let cx = entry.spec.x
            let pivotY = entry.pivotY
            let cosA = cos(entry.lastAppliedAngle)
            let sinA = sin(entry.lastAppliedAngle)
            let cr = entry.stripColor.x
            let cg = entry.stripColor.y
            let cb = entry.stripColor.z
            let ca = entry.stripAlpha

            func xform(_ lx: Float, _ ly: Float, _ lz: Float) -> (Float, Float, Float) {
                let py = localY + ly
                let pz = localZ + lz
                return (cx + lx, pivotY + py * cosA - pz * sinA, keyBackZ + py * sinA + pz * cosA)
            }

            let c0 = xform(-hw, -hh,  hd)
            let c1 = xform( hw, -hh,  hd)
            let c2 = xform( hw,  hh,  hd)
            let c3 = xform(-hw,  hh,  hd)
            let c4 = xform(-hw, -hh, -hd)
            let c5 = xform( hw, -hh, -hd)
            let c6 = xform( hw,  hh, -hd)
            let c7 = xform(-hw,  hh, -hd)

            let faces: [((Float, Float, Float), (Float, Float, Float), (Float, Float, Float), (Float, Float, Float))] = [
                (c0, c1, c2, c3), // front
                (c5, c4, c7, c6), // back
                (c3, c2, c6, c7), // top
                (c4, c5, c1, c0), // bottom
                (c1, c5, c6, c2), // right
                (c4, c0, c3, c7), // left
            ]
            var base = count * Self.stripVertsPerItem * stride
            for f in faces {
                let verts = [f.0, f.1, f.2, f.3]
                for v in verts {
                    stripStaging[base + 0] = v.0
                    stripStaging[base + 1] = v.1
                    stripStaging[base + 2] = v.2
                    stripStaging[base + 3] = cr
                    stripStaging[base + 4] = cg
                    stripStaging[base + 5] = cb
                    stripStaging[base + 6] = ca
                    base += stride
                }
            }
            count += 1
        }

        activeStripCount = count
        guard count > 0 else {
            if !ledStripsBatchNode.isHidden { ledStripsBatchNode.isHidden = true }
            return
        }

        stripRingSlot = (stripRingSlot + 1) % Self.keyRingSlots
        let byteStride = stride * MemoryLayout<Float>.size
        let copyBytes = count * Self.stripVertsPerItem * byteStride
        stripStaging.withUnsafeBytes { rawBuf in
            if let src = rawBuf.baseAddress {
                memcpy(stripMetalBuffers[stripRingSlot].contents(), src, copyBytes)
            }
        }
        // Always keep primitiveRange.location == 0 to avoid SceneKit Metal offset bug.
        stripElements[stripRingSlot].primitiveRange = NSRange(location: 0, length: count * Self.stripTrisPerItem)
        if ledStripsBatchNode.geometry !== stripGeometries[stripRingSlot] {
            ledStripsBatchNode.geometry = stripGeometries[stripRingSlot]
        }
        if ledStripsBatchNode.isHidden {
            ledStripsBatchNode.isHidden = false
        }
    }

    private func buildWhiteKeyLabelAtlasNode() {
        let whiteCount = PianoStageMetrics.totalWhiteKeys
        labelPositions = [Float](repeating: 0, count: whiteCount * 4 * 3)
        var texCoords = [Float](repeating: 0, count: whiteCount * 4 * 2)
        var indices = [UInt16](repeating: 0, count: whiteCount * 6)

        let grid = Self.labelAtlasGridSize
        let invGrid = Float(1.0) / Float(grid)
        let uvInset = Float(1.0) / Float(Self.labelAtlasPixels)

        for spec in PianoStageMetrics.allKeySpecs where !spec.isBlack {
            let q = spec.whiteIndex
            updateWhiteKeyLabelQuad(spec: spec, angle: 0)

            let col = q % grid
            let row = q / grid
            let u0 = Float(col) * invGrid + uvInset
            let u1 = Float(col + 1) * invGrid - uvInset
            let v0 = Float(row) * invGrid + uvInset
            let v1 = Float(row + 1) * invGrid - uvInset

            let uvBase = q * 8
            // Vertex 0: back-left (top-left of tile)
            texCoords[uvBase + 0] = u0
            texCoords[uvBase + 1] = v0
            // Vertex 1: back-right (top-right of tile)
            texCoords[uvBase + 2] = u1
            texCoords[uvBase + 3] = v0
            // Vertex 2: front-left (bottom-left of tile)
            texCoords[uvBase + 4] = u0
            texCoords[uvBase + 5] = v1
            // Vertex 3: front-right (bottom-right of tile)
            texCoords[uvBase + 6] = u1
            texCoords[uvBase + 7] = v1

            let vBase = UInt16(q * 4)
            let iBase = q * 6
            indices[iBase + 0] = vBase + 0
            indices[iBase + 1] = vBase + 2
            indices[iBase + 2] = vBase + 1
            indices[iBase + 3] = vBase + 1
            indices[iBase + 4] = vBase + 2
            indices[iBase + 5] = vBase + 3
        }

        let uvData = texCoords.withUnsafeBufferPointer { Data(buffer: $0) }
        labelTexCoordSource = SCNGeometrySource(
            data: uvData,
            semantic: .texcoord,
            vectorCount: whiteCount * 4,
            usesFloatComponents: true,
            componentsPerVector: 2,
            bytesPerComponent: 4,
            dataOffset: 0,
            dataStride: 8
        )

        let idxData = indices.withUnsafeBufferPointer { Data(buffer: $0) }
        labelIndexElement = SCNGeometryElement(
            data: idxData,
            primitiveType: .triangles,
            primitiveCount: whiteCount * 2,
            bytesPerIndex: MemoryLayout<UInt16>.size
        )

        labelAtlasMaterial.lightingModel = .constant
        labelAtlasMaterial.diffuse.contents = noteLabelAtlasImage
        labelAtlasMaterial.diffuse.wrapS = .clamp
        labelAtlasMaterial.diffuse.wrapT = .clamp
        labelAtlasMaterial.diffuse.minificationFilter = .linear
        labelAtlasMaterial.diffuse.magnificationFilter = .linear
        labelAtlasMaterial.diffuse.mipFilter = .linear
        labelAtlasMaterial.writesToDepthBuffer = false
        labelAtlasMaterial.readsFromDepthBuffer = true

        labelGeometryBounds = (
            min: SCNVector3(
                PianoStageMetrics.keyMinX - 0.5,
                PianoStageMetrics.whiteKeyTopY - 0.5,
                PianoStageMetrics.keyBackZ - 0.2
            ),
            max: SCNVector3(
                PianoStageMetrics.keyMaxX + 0.5,
                PianoStageMetrics.whiteKeyTopY + 0.5,
                PianoStageMetrics.keyFrontZ + 0.2
            )
        )

        labelAtlasNode.name = "WhiteKeyLabelsAtlas"
        labelAtlasNode.renderingOrder = 2
        labelAtlasNode.boundingBox = labelGeometryBounds

        // 3 prebuilt MTLBuffers + 3 prebuilt SCNGeometries (primitiveRange.location == 0 always)
        let slots = Self.keyRingSlots
        let vectorCount = PianoStageMetrics.totalWhiteKeys * 4
        let slotPosBytes = vectorCount * 3 * MemoryLayout<Float>.size
        if let device = MTLCreateSystemDefaultDevice(),
           let uvSource = labelTexCoordSource,
           let indexElement = labelIndexElement
        {
            labelPosMetalBuffers.removeAll(keepingCapacity: true)
            labelGeometries.removeAll(keepingCapacity: true)
            for _ in 0..<slots {
                guard let buf = device.makeBuffer(length: slotPosBytes, options: .storageModeShared) else {
                    labelPosMetalBuffers.removeAll()
                    labelGeometries.removeAll()
                    break
                }
                let posSource = SCNGeometrySource(
                    buffer: buf,
                    vertexFormat: .float3,
                    semantic: .vertex,
                    vertexCount: vectorCount,
                    dataOffset: 0,
                    dataStride: 12
                )
                let geo = SCNGeometry(sources: [posSource, uvSource], elements: [indexElement])
                geo.materials = [labelAtlasMaterial]
                geo.boundingBox = labelGeometryBounds
                labelPosMetalBuffers.append(buf)
                labelGeometries.append(geo)
            }
        }

        rebuildWhiteKeyLabelGeometry()
        addChildNode(labelAtlasNode)
    }

    private func updateWhiteKeyLabelQuad(spec: PianoStageMetrics.KeyGeometrySpec, angle: Float) {
        let halfSize = PianoStageMetrics.whiteKeyWidth * 0.86 * 0.5
        let localY: Float = 0.005
        let zCenter = PianoStageMetrics.whiteKeyDepth - 0.175
        let zBack = zCenter - halfSize
        let zFront = zCenter + halfSize

        let cosA = cos(angle)
        let sinA = sin(angle)
        let pivotY = PianoStageMetrics.whiteKeyTopY
        let keyBackZ = PianoStageMetrics.keyBackZ

        let yBack = pivotY + localY * cosA - zBack * sinA
        let zWorldBack = keyBackZ + localY * sinA + zBack * cosA
        let yFront = pivotY + localY * cosA - zFront * sinA
        let zWorldFront = keyBackZ + localY * sinA + zFront * cosA

        let xLeft = spec.x - halfSize
        let xRight = spec.x + halfSize

        let base = spec.whiteIndex * 12
        // Vertex 0: back-left
        labelPositions[base + 0] = xLeft
        labelPositions[base + 1] = yBack
        labelPositions[base + 2] = zWorldBack
        // Vertex 1: back-right
        labelPositions[base + 3] = xRight
        labelPositions[base + 4] = yBack
        labelPositions[base + 5] = zWorldBack
        // Vertex 2: front-left
        labelPositions[base + 6] = xLeft
        labelPositions[base + 7] = yFront
        labelPositions[base + 8] = zWorldFront
        // Vertex 3: front-right
        labelPositions[base + 9] = xRight
        labelPositions[base + 10] = yFront
        labelPositions[base + 11] = zWorldFront
    }

    private func rebuildWhiteKeyLabelGeometry() {
        if labelPosMetalBuffers.count == Self.keyRingSlots && labelGeometries.count == Self.keyRingSlots {
            labelRingSlot = (labelRingSlot + 1) % Self.keyRingSlots
            labelPositions.withUnsafeBytes { rawBuf in
                if let src = rawBuf.baseAddress {
                    memcpy(labelPosMetalBuffers[labelRingSlot].contents(), src, rawBuf.count)
                }
            }
            if labelAtlasNode.geometry !== labelGeometries[labelRingSlot] {
                labelAtlasNode.geometry = labelGeometries[labelRingSlot]
            }
            labelGeometryDirty = false
            return
        }
        guard let uvSource = labelTexCoordSource, let indexElement = labelIndexElement else { return }
        let posData = labelPositions.withUnsafeBufferPointer { Data(buffer: $0) }
        let posSource = SCNGeometrySource(
            data: posData,
            semantic: .vertex,
            vectorCount: PianoStageMetrics.totalWhiteKeys * 4,
            usesFloatComponents: true,
            componentsPerVector: 3,
            bytesPerComponent: 4,
            dataOffset: 0,
            dataStride: 12
        )
        let geo = SCNGeometry(sources: [posSource, uvSource], elements: [indexElement])
        geo.materials = [labelAtlasMaterial]
        geo.boundingBox = labelGeometryBounds
        labelAtlasNode.geometry = geo
        labelAtlasNode.boundingBox = labelGeometryBounds
        labelGeometryDirty = false
    }

    private func buildRipplePool() {
        let templatePlane = SCNPlane(width: 1.0, height: 1.0)
        rippleSlots.reserveCapacity(Self.ripplePoolSize)
        for idx in 0..<Self.ripplePoolSize {
            let plane = (templatePlane.copy() as? SCNPlane) ?? SCNPlane(width: templatePlane.width, height: templatePlane.height)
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

    // MARK: - Procedural Single-Element Chamfered Box Batching

    private struct BoxMeshSpec {
        let width: Float
        let height: Float
        let length: Float
        let chamferRadius: Float
        let transform: simd_float4x4
    }

    private static func translationMatrix(_ x: Float, _ y: Float, _ z: Float) -> simd_float4x4 {
        var m = matrix_identity_float4x4
        m.columns.3 = SIMD4<Float>(x, y, z, 1.0)
        return m
    }

    private static func makeChamferedBoxGeometry(
        width: Float,
        height: Float,
        length: Float,
        chamferRadius: Float,
        material: SCNMaterial
    ) -> SCNGeometry {
        makeMergedChamferedBoxes(
            [BoxMeshSpec(
                width: width,
                height: height,
                length: length,
                chamferRadius: chamferRadius,
                transform: matrix_identity_float4x4
            )],
            material: material
        )
    }

    private static func makeMergedChamferedBoxes(
        _ specs: [BoxMeshSpec],
        material: SCNMaterial
    ) -> SCNGeometry {
        var positions: [Float] = []
        var normals: [Float] = []
        var indices: [UInt32] = []
        positions.reserveCapacity(specs.count * 276 * 3)
        normals.reserveCapacity(specs.count * 276 * 3)
        indices.reserveCapacity(specs.count * 92 * 3)

        for spec in specs {
            appendChamferedBox(
                spec: spec,
                positions: &positions,
                normals: &normals,
                indices: &indices
            )
        }

        let vertexCount = positions.count / 3
        let posData = positions.withUnsafeBufferPointer { Data(buffer: $0) }
        let posSource = SCNGeometrySource(
            data: posData,
            semantic: .vertex,
            vectorCount: vertexCount,
            usesFloatComponents: true,
            componentsPerVector: 3,
            bytesPerComponent: 4,
            dataOffset: 0,
            dataStride: 12
        )

        let normData = normals.withUnsafeBufferPointer { Data(buffer: $0) }
        let normSource = SCNGeometrySource(
            data: normData,
            semantic: .normal,
            vectorCount: vertexCount,
            usesFloatComponents: true,
            componentsPerVector: 3,
            bytesPerComponent: 4,
            dataOffset: 0,
            dataStride: 12
        )

        let triangleCount = indices.count / 3
        let indexElement: SCNGeometryElement
        if vertexCount <= Int(UInt16.max) {
            let shortIndices = indices.map { UInt16($0) }
            let idxData = shortIndices.withUnsafeBufferPointer { Data(buffer: $0) }
            indexElement = SCNGeometryElement(
                data: idxData,
                primitiveType: .triangles,
                primitiveCount: triangleCount,
                bytesPerIndex: MemoryLayout<UInt16>.size
            )
        } else {
            let idxData = indices.withUnsafeBufferPointer { Data(buffer: $0) }
            indexElement = SCNGeometryElement(
                data: idxData,
                primitiveType: .triangles,
                primitiveCount: triangleCount,
                bytesPerIndex: MemoryLayout<UInt32>.size
            )
        }

        let geometry = SCNGeometry(sources: [posSource, normSource], elements: [indexElement])
        geometry.materials = [material]
        return geometry
    }

    private static func appendChamferedWhiteKey(
        ox: Float,
        oy: Float,
        oz: Float,
        positions: inout [Float],
        normals: inout [Float],
        indices: inout [UInt32]
    ) {
        let hw = PianoStageMetrics.whiteKeyWidth * 0.5
        let d = PianoStageMetrics.whiteKeyDepth
        let h = PianoStageMetrics.whiteKeyHeight
        let ch: Float = 0.014
        let c45: Float = 0.7071068

        func emitV(_ x: Float, _ y: Float, _ z: Float, _ nx: Float, _ ny: Float, _ nz: Float) -> UInt32 {
            let idx = UInt32(positions.count / 3)
            positions.append(x + ox); positions.append(y + oy); positions.append(z + oz)
            normals.append(nx); normals.append(ny); normals.append(nz)
            return idx
        }

        func pushTri(
            _ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, _ n: SIMD3<Float>
        ) {
            let v0 = emitV(a.x, a.y, a.z, n.x, n.y, n.z)
            let v1 = emitV(b.x, b.y, b.z, n.x, n.y, n.z)
            let v2 = emitV(c.x, c.y, c.z, n.x, n.y, n.z)
            if simd_dot(simd_cross(b - a, c - a), n) < 0 {
                indices.append(v0); indices.append(v2); indices.append(v1)
            } else {
                indices.append(v0); indices.append(v1); indices.append(v2)
            }
        }

        func pushQuad(
            _ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, _ dPt: SIMD3<Float>, _ n: SIMD3<Float>
        ) {
            pushTri(a, b, c, n)
            pushTri(a, c, dPt, n)
        }

        pushQuad(SIMD3(-hw, 0, 0), SIMD3(-hw, 0, d - ch), SIMD3(hw, 0, d - ch), SIMD3(hw, 0, 0), SIMD3(0, 1, 0))
        pushQuad(SIMD3(-hw, 0, d - ch), SIMD3(-hw, -ch, d), SIMD3(hw, -ch, d), SIMD3(hw, 0, d - ch), SIMD3(0, c45, c45))
        pushQuad(SIMD3(-hw, -ch, d), SIMD3(-hw, -h, d), SIMD3(hw, -h, d), SIMD3(hw, -ch, d), SIMD3(0, 0, 1))
        pushQuad(SIMD3(-hw, 0, 0), SIMD3(-hw, -h, 0), SIMD3(-hw, -h, d), SIMD3(-hw, -ch, d), SIMD3(-1, 0, 0))
        pushTri(SIMD3(-hw, 0, 0), SIMD3(-hw, -ch, d), SIMD3(-hw, 0, d - ch), SIMD3(-1, 0, 0))
        pushQuad(SIMD3(hw, -ch, d), SIMD3(hw, -h, d), SIMD3(hw, -h, 0), SIMD3(hw, 0, 0), SIMD3(1, 0, 0))
        pushTri(SIMD3(hw, 0, d - ch), SIMD3(hw, -ch, d), SIMD3(hw, 0, 0), SIMD3(1, 0, 0))
        pushQuad(SIMD3(hw, 0, 0), SIMD3(hw, -h, 0), SIMD3(-hw, -h, 0), SIMD3(-hw, 0, 0), SIMD3(0, 0, -1))
        pushQuad(SIMD3(-hw, -h, d), SIMD3(-hw, -h, 0), SIMD3(hw, -h, 0), SIMD3(hw, -h, d), SIMD3(0, -1, 0))
    }

    private static func appendSteinwayBlackKey(
        ox: Float,
        oy: Float,
        oz: Float,
        positions: inout [Float],
        normals: inout [Float],
        indices: inout [UInt32]
    ) {
        let hw = PianoStageMetrics.blackKeyWidth * 0.5
        let tw = hw * 0.89
        let d = PianoStageMetrics.blackKeyDepth
        let h = PianoStageMetrics.blackKeyHeight + 0.04
        let frontSlope: Float = 0.13
        let midY: Float = -0.04095
        let midZ = d - frontSlope * 0.5442
        let midW = hw * (1.0 - ((midY + h) / h) * 0.11)

        func emitV(_ p: SIMD3<Float>, _ n: SIMD3<Float>) -> UInt32 {
            let idx = UInt32(positions.count / 3)
            positions.append(p.x + ox); positions.append(p.y + oy); positions.append(p.z + oz)
            normals.append(n.x); normals.append(n.y); normals.append(n.z)
            return idx
        }

        func pushTri(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>) {
            let nRaw = simd_cross(b - a, c - a)
            let len = max(1e-6, simd_length(nRaw))
            let n = nRaw / len
            let v0 = emitV(a, n)
            let v1 = emitV(b, n)
            let v2 = emitV(c, n)
            indices.append(v0); indices.append(v1); indices.append(v2)
        }

        func pushQuad(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, _ dPt: SIMD3<Float>) {
            let nRaw = simd_cross(b - a, c - a)
            let len = max(1e-6, simd_length(nRaw))
            let n = nRaw / len
            let v0 = emitV(a, n)
            let v1 = emitV(b, n)
            let v2 = emitV(c, n)
            let v3 = emitV(dPt, n)
            indices.append(v0); indices.append(v1); indices.append(v2)
            indices.append(v0); indices.append(v2); indices.append(v3)
        }

        pushQuad(SIMD3(-tw, 0, 0), SIMD3(-tw, 0, d - frontSlope), SIMD3(tw, 0, d - frontSlope), SIMD3(tw, 0, 0))
        pushQuad(SIMD3(-tw, 0, d - frontSlope), SIMD3(-midW, midY, midZ), SIMD3(midW, midY, midZ), SIMD3(tw, 0, d - frontSlope))
        pushQuad(SIMD3(-midW, midY, midZ), SIMD3(-hw, -h, d), SIMD3(hw, -h, d), SIMD3(midW, midY, midZ))
        pushQuad(SIMD3(-tw, 0, 0), SIMD3(-hw, -h, 0), SIMD3(-hw, -h, d), SIMD3(-midW, midY, midZ))
        pushTri(SIMD3(-tw, 0, 0), SIMD3(-midW, midY, midZ), SIMD3(-tw, 0, d - frontSlope))
        pushQuad(SIMD3(midW, midY, midZ), SIMD3(hw, -h, d), SIMD3(hw, -h, 0), SIMD3(tw, 0, 0))
        pushTri(SIMD3(tw, 0, d - frontSlope), SIMD3(midW, midY, midZ), SIMD3(tw, 0, 0))
        pushQuad(SIMD3(tw, 0, 0), SIMD3(hw, -h, 0), SIMD3(-hw, -h, 0), SIMD3(-tw, 0, 0))
        pushQuad(SIMD3(-hw, -h, d), SIMD3(-hw, -h, 0), SIMD3(hw, -h, 0), SIMD3(hw, -h, d))
    }

    private static func appendChamferedBox(
        spec: BoxMeshSpec,
        positions: inout [Float],
        normals: inout [Float],
        indices: inout [UInt32]
    ) {
        let hx = spec.width * 0.5
        let hy = spec.height * 0.5
        let hz = spec.length * 0.5
        let outer = SIMD3<Float>(hx, hy, hz)
        let r = max(0, min(spec.chamferRadius, min(hx, min(hy, hz)) * 0.45))
        let inner = SIMD3<Float>(max(0, hx - r), max(0, hy - r), max(0, hz - r))

        let transform = spec.transform
        let upper = simd_float3x3(
            SIMD3<Float>(transform.columns.0.x, transform.columns.0.y, transform.columns.0.z),
            SIMD3<Float>(transform.columns.1.x, transform.columns.1.y, transform.columns.1.z),
            SIMD3<Float>(transform.columns.2.x, transform.columns.2.y, transform.columns.2.z)
        )
        let normalMatrix = simd_transpose(simd_inverse(upper))

        func emitVertex(_ localP: SIMD3<Float>, _ localN: SIMD3<Float>) -> UInt32 {
            let index = UInt32(positions.count / 3)
            let wp = simd_mul(transform, SIMD4<Float>(localP.x, localP.y, localP.z, 1.0))
            positions.append(wp.x)
            positions.append(wp.y)
            positions.append(wp.z)

            let wnRaw = simd_mul(normalMatrix, localN)
            let len = simd_length(wnRaw)
            let wn = len > 1e-6 ? (wnRaw / len) : SIMD3<Float>(0, 1, 0)
            normals.append(wn.x)
            normals.append(wn.y)
            normals.append(wn.z)
            return index
        }

        func emitOutwardTri(
            _ p0: SIMD3<Float>, _ n0: SIMD3<Float>,
            _ p1: SIMD3<Float>, _ n1: SIMD3<Float>,
            _ p2: SIMD3<Float>, _ n2: SIMD3<Float>
        ) {
            let cross = simd_cross(p1 - p0, p2 - p0)
            if simd_length_squared(cross) < 1e-16 { return }
            let outward = n0 + n1 + n2
            let v0 = emitVertex(p0, n0)
            let v1 = emitVertex(p1, n1)
            let v2 = emitVertex(p2, n2)
            if simd_dot(cross, outward) < 0 {
                indices.append(v0)
                indices.append(v2)
                indices.append(v1)
            } else {
                indices.append(v0)
                indices.append(v1)
                indices.append(v2)
            }
        }

        func emitOutwardQuad(
            _ p0: SIMD3<Float>, _ n0: SIMD3<Float>,
            _ p1: SIMD3<Float>, _ n1: SIMD3<Float>,
            _ p2: SIMD3<Float>, _ n2: SIMD3<Float>,
            _ p3: SIMD3<Float>, _ n3: SIMD3<Float>
        ) {
            emitOutwardTri(p0, n0, p1, n1, p2, n2)
            emitOutwardTri(p0, n0, p2, n2, p3, n3)
        }

        func setAxis(_ v: inout SIMD3<Float>, _ axis: Int, _ value: Float) {
            if axis == 0 { v.x = value }
            else if axis == 1 { v.y = value }
            else { v.z = value }
        }

        func getAxis(_ v: SIMD3<Float>, _ axis: Int) -> Float {
            if axis == 0 { return v.x }
            if axis == 1 { return v.y }
            return v.z
        }

        let signs: [Float] = [-1.0, 1.0]

        // 1. Six flat faces with crisp axis-aligned normals
        for axis in 0..<3 {
            let uAxis = (axis + 1) % 3
            let vAxis = (axis + 2) % 3
            let iu = getAxis(inner, uAxis)
            let iv = getAxis(inner, vAxis)
            let oFace = getAxis(outer, axis)
            for s in signs {
                var n = SIMD3<Float>(0, 0, 0)
                setAxis(&n, axis, s)

                var p0 = SIMD3<Float>(0, 0, 0)
                var p1 = SIMD3<Float>(0, 0, 0)
                var p2 = SIMD3<Float>(0, 0, 0)
                var p3 = SIMD3<Float>(0, 0, 0)
                setAxis(&p0, axis, s * oFace); setAxis(&p0, uAxis, -iu); setAxis(&p0, vAxis, -iv)
                setAxis(&p1, axis, s * oFace); setAxis(&p1, uAxis, iu);  setAxis(&p1, vAxis, -iv)
                setAxis(&p2, axis, s * oFace); setAxis(&p2, uAxis, iu);  setAxis(&p2, vAxis, iv)
                setAxis(&p3, axis, s * oFace); setAxis(&p3, uAxis, -iu); setAxis(&p3, vAxis, iv)
                emitOutwardQuad(p0, n, p1, n, p2, n, p3, n)
            }
        }

        if r <= 0.0005 { return }

        // 2. Twelve smooth rounded edge fillets (2 segments per 90-degree arc)
        let edgeSegs = 2
        for eAxis in 0..<3 {
            let aAxis = (eAxis + 1) % 3
            let bAxis = (eAxis + 2) % 3
            let ie = getAxis(inner, eAxis)
            let ia = getAxis(inner, aAxis)
            let ib = getAxis(inner, bAxis)
            for sa in signs {
                for sb in signs {
                    var endNeg = SIMD3<Float>(0, 0, 0)
                    var endPos = SIMD3<Float>(0, 0, 0)
                    setAxis(&endNeg, eAxis, -ie); setAxis(&endNeg, aAxis, sa * ia); setAxis(&endNeg, bAxis, sb * ib)
                    setAxis(&endPos, eAxis, ie);  setAxis(&endPos, aAxis, sa * ia); setAxis(&endPos, bAxis, sb * ib)
                    for step in 0..<edgeSegs {
                        let t0 = (Float(step) / Float(edgeSegs)) * (Float.pi * 0.5)
                        let t1 = (Float(step + 1) / Float(edgeSegs)) * (Float.pi * 0.5)
                        var n0 = SIMD3<Float>(0, 0, 0)
                        var n1 = SIMD3<Float>(0, 0, 0)
                        setAxis(&n0, aAxis, sa * cos(t0))
                        setAxis(&n0, bAxis, sb * sin(t0))
                        setAxis(&n1, aAxis, sa * cos(t1))
                        setAxis(&n1, bAxis, sb * sin(t1))
                        emitOutwardQuad(
                            endNeg + r * n0, n0,
                            endPos + r * n0, n0,
                            endPos + r * n1, n1,
                            endNeg + r * n1, n1
                        )
                    }
                }
            }
        }

        // 3. Eight seamless spherical octant corner patches matching edgeSegs = 2 midpoints
        for sx in signs {
            for sy in signs {
                for sz in signs {
                    let center = SIMD3<Float>(sx * inner.x, sy * inner.y, sz * inner.z)
                    func cornerN(_ i: Int, _ j: Int) -> SIMD3<Float> {
                        let k = edgeSegs - i - j
                        let v = SIMD3<Float>(Float(i) * sx, Float(j) * sy, Float(k) * sz)
                        return simd_normalize(v)
                    }
                    for i in 0..<edgeSegs {
                        for j in 0..<(edgeSegs - i) {
                            let na = cornerN(i, j)
                            let nb = cornerN(i + 1, j)
                            let nc = cornerN(i, j + 1)
                            emitOutwardTri(
                                center + r * na, na,
                                center + r * nb, nb,
                                center + r * nc, nc
                            )
                        }
                    }
                    for i in 0..<(edgeSegs - 1) {
                        for j in 0..<(edgeSegs - 1 - i) {
                            let na = cornerN(i + 1, j)
                            let nb = cornerN(i + 1, j + 1)
                            let nc = cornerN(i, j + 1)
                            emitOutwardTri(
                                center + r * na, na,
                                center + r * nb, nb,
                                center + r * nc, nc
                            )
                        }
                    }
                }
            }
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

    private static func createKeyLabelAtlasImage(mode: KeyLabelMode) -> UIImage {
        let grid = labelAtlasGridSize
        let cell = labelAtlasCellPixels
        let total = labelAtlasPixels
        let size = CGSize(width: total, height: total)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1.0
        format.opaque = false
        format.preferredRange = .standard
        let renderer = UIGraphicsImageRenderer(size: size, format: format)

        let paragraph = NSMutableParagraphStyle()
        paragraph.alignment = .center

        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))

            for spec in PianoStageMetrics.allKeySpecs where !spec.isBlack {
                let q = spec.whiteIndex
                let col = q % grid
                let row = q / grid
                let originX = CGFloat(col * cell)
                let originY = CGFloat(row * cell)
                let isMiddleC = spec.midi == 60
                let text = mode == .solfege
                    ? PianoStageMetrics.solfegeLabel(spec.midi)
                    : PianoStageMetrics.noteLabel(spec.midi)

                if isMiddleC {
                    cg.setFillColor(UIColor(red: 0.784, green: 0.592, blue: 0.196, alpha: 1.0).cgColor)
                    cg.fillEllipse(in: CGRect(x: originX + 54, y: originY + 18, width: 20, height: 20))
                }

                let fontSize: CGFloat = text.count > 2 ? 44 : 54
                let font = UIFont.systemFont(ofSize: fontSize, weight: .heavy)
                let color = isMiddleC
                    ? UIColor(red: 0.431, green: 0.271, blue: 0.024, alpha: 1.0) // #6e4506
                    : UIColor(red: 0.078, green: 0.094, blue: 0.133, alpha: 0.94) // #141822

                let attrs: [NSAttributedString.Key: Any] = [
                    .font: font,
                    .foregroundColor: color,
                    .paragraphStyle: paragraph,
                ]
                let attrStr = NSAttributedString(string: text, attributes: attrs)
                let strSize = attrStr.size()
                let yOffset: CGFloat = isMiddleC ? 54 : (CGFloat(cell) - strSize.height) * 0.5
                attrStr.draw(in: CGRect(x: originX, y: originY + yOffset, width: CGFloat(cell), height: strSize.height))
            }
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
