import Foundation
import SceneKit
import UIKit
import simd

/// Loaded 25-bone hand rig ready for `TranslucentHands3DNode` kinematic control.
final class LoadedHandRig {
    let hand: Hand
    let armatureNode: SCNNode
    let glassNode: SCNNode
    let prepassNode: SCNNode?
    let glassMaterial: SCNMaterial
    let bonesByName: [String: SCNNode]
    let wristRestPosition: SIMD3<Float>
    let wristRestOrientation: simd_quatf
    let restAlignOrientation: simd_quatf
    let isProceduralFallback: Bool
    private let baseEmissionIntensity: CGFloat
    private var lastAppliedOpacity: Float = -1
    private var lastAppliedRimBoost: Float = -1

    init(
        hand: Hand,
        armatureNode: SCNNode,
        glassNode: SCNNode,
        prepassNode: SCNNode?,
        glassMaterial: SCNMaterial,
        bonesByName: [String: SCNNode],
        wristRestPosition: SIMD3<Float>,
        wristRestOrientation: simd_quatf,
        isProceduralFallback: Bool
    ) {
        self.hand = hand
        self.armatureNode = armatureNode
        self.glassNode = glassNode
        self.prepassNode = prepassNode
        self.glassMaterial = glassMaterial
        self.bonesByName = bonesByName
        self.wristRestPosition = wristRestPosition
        self.wristRestOrientation = wristRestOrientation
        self.restAlignOrientation = wristRestOrientation.inverse
        self.isProceduralFallback = isProceduralFallback
        self.baseEmissionIntensity = hand == .right ? 0.17 : 0.20
    }

    func updateGlassUniforms(opacity: Float, rimBoost: Float) {
        // Never mutate `#pragma arguments` uniforms via setValue(_:forKey:) per frame — doing so
        // forces SceneKit to tear down SCNMTLShadable and reallocate Metal sub-buffers every tick.
        if abs(opacity - lastAppliedOpacity) > 0.004 {
            lastAppliedOpacity = opacity
            glassNode.opacity = CGFloat(opacity)
        }
        if abs(rimBoost - lastAppliedRimBoost) > 0.015 {
            lastAppliedRimBoost = rimBoost
            glassMaterial.emission.intensity = baseEmissionIntensity + CGFloat(rimBoost) * 0.20
        }
    }

    func applyTheme(isDark: Bool) {
        let isRight = hand == .right
        let rimSrgb: SIMD3<Float>
        let interiorAlpha: Float
        if isDark {
            rimSrgb = isRight
                ? SIMD3<Float>(1.000, 0.922, 0.675) // #ffebac warm champagne-ivory matching Web
                : SIMD3<Float>(0.761, 0.914, 0.996) // #c2e9fe ice-cyan crystal
            interiorAlpha = 0.36
        } else {
            rimSrgb = isRight
                ? SIMD3<Float>(0.984, 0.859, 0.510) // #fbdb82 luminous warm champagne for light stage
                : SIMD3<Float>(0.549, 0.851, 0.988) // #8cd9fc luminous sky-cyan for light stage
            interiorAlpha = 0.42
        }
        let rimLin = PianoStageMetrics.srgbToLinear(rimSrgb)
        glassMaterial.setValue(
            NSValue(scnVector3: SCNVector3(rimLin.x, rimLin.y, rimLin.z)),
            forKey: "pvRimColor"
        )
        glassMaterial.setValue(
            NSNumber(value: interiorAlpha),
            forKey: "pvInteriorAlpha"
        )
        glassMaterial.setValue(
            NSNumber(value: Float(isDark ? 1.15 : 1.08)),
            forKey: "pvExposure"
        )
    }
}

/// Pure-Swift glTF 2.0 `.glb` loader for PianoVis's 25-bone crystal translucent hands,
/// paired with a clean articulated procedural 25-bone fallback if the GLB is unavailable.
enum GLBHandLoader {
    static let handScale: Float = 11.8

    static let fingerBoneNames: [Int: [String]] = [
        1: ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"],
        2: ["index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"],
        3: ["middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"],
        4: ["ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"],
        5: ["pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"],
    ]

    /// Loads `NativeData/models/hands/{left,right}.glb` from the app bundle, falling back
    /// cleanly to a sculpted 25-bone procedural crystal hand on any parsing or skinning issue.
    static func loadHand(hand: Hand) -> LoadedHandRig {
        let filename = hand == .right ? "right" : "left"
        if let url = locateGLBFile(named: filename),
           let data = try? Data(contentsOf: url),
           let parsed = parseGLBHand(data: data, hand: hand) {
            return parsed
        }
        return buildProceduralFallbackHand(hand: hand)
    }

    // MARK: - Bundle Lookup

    private static func locateGLBFile(named name: String) -> URL? {
        if let nativeRoot = Bundle.main.url(forResource: "NativeData", withExtension: nil) {
            let candidate = nativeRoot
                .appendingPathComponent("models", isDirectory: true)
                .appendingPathComponent("hands", isDirectory: true)
                .appendingPathComponent("\(name).glb")
            if FileManager.default.fileExists(atPath: candidate.path) {
                return candidate
            }
        }
        if let direct = Bundle.main.url(forResource: name, withExtension: "glb", subdirectory: "NativeData/models/hands") {
            return direct
        }
        if let fallback = Bundle.main.url(forResource: name, withExtension: "glb") {
            return fallback
        }
        return nil
    }

    // MARK: - Crystal Fresnel Glass Material (Metal Shading Language)

    /// Creates PianoVis's signature Crystal Fresnel Glass material using SceneKit's Metal
    /// fragment shader modifier matching Web `TranslucentHands3D.ts` (0.42 interior alpha,
    /// Fresnel rim sheen, wrist cuff dissolve, and ACES Filmic tone mapping before alpha premultiply).
    static func createCrystalGlassMaterial(hand: Hand, useBakedWristFade: Bool = true) -> SCNMaterial {
        let isRight = hand == .right
        let brightColor = isRight
            ? UIColor(red: 0.992, green: 0.878, blue: 0.525, alpha: 1.0)  // #fde086 warm champagne-ivory
            : UIColor(red: 0.490, green: 0.827, blue: 0.988, alpha: 1.0)  // #7dd3fc
        let baseColor = isRight
            ? UIColor(red: 0.941, green: 0.702, blue: 0.220, alpha: 1.0)  // #f0b338 warm gold accent
            : UIColor(red: 0.220, green: 0.741, blue: 0.973, alpha: 1.0)  // #38bdf8
        let rimSrgb = isRight
            ? SIMD3<Float>(1.000, 0.922, 0.675)                           // #ffebac warm champagne-ivory
            : SIMD3<Float>(0.761, 0.914, 0.996)                           // #c2e9fe ice-cyan
        let rimLin = PianoStageMetrics.srgbToLinear(rimSrgb)
        let specularColor = isRight
            ? UIColor(red: 1.000, green: 0.937, blue: 0.741, alpha: 1.0)
            : UIColor(red: 0.780, green: 0.925, blue: 1.000, alpha: 1.0)

        let material = SCNMaterial()
        // Blinn-Phong matches Web MeshPhongMaterial shading while avoiding per-light reflect() math.
        material.lightingModel = .blinn
        // Binding a tiny solid texture when wristFade is baked guarantees `_surface.diffuseTexcoord`
        // is generated in SceneKit's Metal pipeline so we can read UV.x without wasting a bind on fallback.
        material.diffuse.contents = useBakedWristFade ? solidTintImage(color: brightColor) : brightColor
        material.emission.contents = baseColor
        material.emission.intensity = isRight ? 0.17 : 0.20
        material.specular.contents = specularColor
        material.shininess = 96.0
        material.isDoubleSided = false
        material.writesToDepthBuffer = false
        material.readsFromDepthBuffer = true
        material.blendMode = .alpha

        let wristFadeExpr = useBakedWristFade
            ? "clamp(_surface.diffuseTexcoord.x, 0.0, 1.0)"
            : "1.0"

        let fragmentModifier = """
        #pragma arguments
        float pvOpacity;
        float pvRimBoost;
        float pvInteriorAlpha;
        float pvExposure;
        float3 pvRimColor;
        #pragma transparent
        #pragma body
        float3 pvNormal = normalize(_surface.normal);
        float3 pvView = normalize(_surface.view);
        float pvNdv = clamp(abs(dot(pvNormal, pvView)), 0.0, 1.0);
        float pvOm = max(1.0 - pvNdv, 0.0001);
        float pvSqrt = sqrt(pvOm);
        float pvFresnel = pvOm * pvSqrt * sqrt(pvSqrt);
        float pvWristFade = \(wristFadeExpr);
        float pvGlassAlpha = mix(pvInteriorAlpha, 0.96, pvFresnel) * pvOpacity * pvWristFade;
        float3 pvRimGlow = pvRimColor * (1.28 + pvRimBoost * 0.68);
        float3 pvBaseLit = mix(_output.color.rgb * 0.88, pvRimGlow, pvFresnel * 0.88);
        float pvF3 = pvFresnel * pvFresnel * pvFresnel;
        float3 pvFinalRgb = pvBaseLit + pvRimColor * pvF3 * (0.38 + pvRimBoost * 0.45);
        float3 pvC = max(pvFinalRgb, float3(0.0)) * (pvExposure / 0.6);
        float3 pvV = float3(
            dot(float3(0.59719, 0.35458, 0.04823), pvC),
            dot(float3(0.07600, 0.90834, 0.01566), pvC),
            dot(float3(0.02840, 0.13383, 0.83777), pvC)
        );
        float3 pvA = pvV * (pvV + 0.0245786) - 0.000090537;
        float3 pvB = pvV * (0.983729 * pvV + 0.4329510) + 0.238081;
        float3 pvR = pvA / pvB;
        float3 pvMapped = clamp(float3(
            dot(float3( 1.60475, -0.53108, -0.07367), pvR),
            dot(float3(-0.10208,  1.10813, -0.00605), pvR),
            dot(float3(-0.00327, -0.07276,  1.07602), pvR)
        ), 0.0, 1.0);
        float pvFinalAlpha = clamp(pvGlassAlpha, 0.0, 0.97);
        _output.color = float4(pvMapped * pvFinalAlpha, pvFinalAlpha);
        """

        material.shaderModifiers = [.fragment: fragmentModifier]
        material.setValue(NSNumber(value: Float(1.0)), forKey: "pvOpacity")
        material.setValue(NSNumber(value: Float(0.10)), forKey: "pvRimBoost")
        material.setValue(NSNumber(value: Float(0.36)), forKey: "pvInteriorAlpha")
        material.setValue(NSNumber(value: Float(1.15)), forKey: "pvExposure")
        material.setValue(NSValue(scnVector3: SCNVector3(rimLin.x, rimLin.y, rimLin.z)), forKey: "pvRimColor")
        return material
    }

    private static let sharedDepthPrepassMaterial: SCNMaterial = {
        let material = SCNMaterial()
        material.lightingModel = .constant
        material.diffuse.contents = UIColor.black
        material.colorBufferWriteMask = []
        material.writesToDepthBuffer = true
        material.readsFromDepthBuffer = true
        material.isDoubleSided = false
        return material
    }()

    private static func solidTintImage(color: UIColor) -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 4, height: 4))
        return renderer.image { ctx in
            color.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 4, height: 4))
        }
    }

    // MARK: - glTF 2.0 Schema Types

    private struct GLTFDocument: Decodable {
        let scenes: [GLTFScene]?
        let nodes: [GLTFNode]
        let meshes: [GLTFMesh]
        let skins: [GLTFSkin]?
        let accessors: [GLTFAccessor]
        let bufferViews: [GLTFBufferView]
    }

    private struct GLTFScene: Decodable {
        let nodes: [Int]?
    }

    private struct GLTFNode: Decodable {
        let name: String?
        let children: [Int]?
        let mesh: Int?
        let skin: Int?
        let translation: [Float]?
        let rotation: [Float]?
        let scale: [Float]?
    }

    private struct GLTFMesh: Decodable {
        let name: String?
        let primitives: [GLTFPrimitive]
    }

    private struct GLTFPrimitive: Decodable {
        let attributes: [String: Int]
        let indices: Int?
    }

    private struct GLTFSkin: Decodable {
        let inverseBindMatrices: Int?
        let joints: [Int]
        let name: String?
    }

    private struct GLTFAccessor: Decodable {
        let bufferView: Int?
        let byteOffset: Int?
        let componentType: Int
        let count: Int
        let type: String
    }

    private struct GLTFBufferView: Decodable {
        let buffer: Int
        let byteOffset: Int?
        let byteLength: Int
        let byteStride: Int?
    }

    // MARK: - Binary GLB Parsing

    private static func parseGLBHand(data: Data, hand: Hand) -> LoadedHandRig? {
        guard data.count >= 20 else { return nil }
        let magic = readUInt32LE(data, at: 0)
        let version = readUInt32LE(data, at: 4)
        let totalLength = Int(readUInt32LE(data, at: 8))
        guard magic == 0x46546C67, version == 2, totalLength <= data.count else { return nil }

        var jsonChunk: Data?
        var binChunk: Data?
        var offset = 12
        while offset + 8 <= totalLength {
            let chunkLen = Int(readUInt32LE(data, at: offset))
            let chunkType = readUInt32LE(data, at: offset + 4)
            offset += 8
            guard offset + chunkLen <= totalLength else { break }
            let slice = data.subdata(in: offset..<(offset + chunkLen))
            if chunkType == 0x4E4F534A {
                jsonChunk = slice
            } else if chunkType == 0x004E4942 {
                binChunk = slice
            }
            offset += chunkLen
        }

        guard let jsonData = jsonChunk, let binData = binChunk else { return nil }
        guard let doc = try? JSONDecoder().decode(GLTFDocument.self, from: jsonData) else { return nil }
        guard let meshDef = doc.meshes.first,
              let primitive = meshDef.primitives.first,
              let skinDef = doc.skins?.first,
              let posIdx = primitive.attributes["POSITION"],
              let normIdx = primitive.attributes["NORMAL"],
              let jointsIdx = primitive.attributes["JOINTS_0"],
              let weightsIdx = primitive.attributes["WEIGHTS_0"],
              let indicesIdx = primitive.indices,
              let ibmIdx = skinDef.inverseBindMatrices else {
            return nil
        }

        guard let positions = readVec3Array(doc: doc, bin: binData, accessorIndex: posIdx),
              let normals = readVec3Array(doc: doc, bin: binData, accessorIndex: normIdx),
              let jointIndices = readJointIndicesUInt16(doc: doc, bin: binData, accessorIndex: jointsIdx),
              let rawWeights = readVec4Array(doc: doc, bin: binData, accessorIndex: weightsIdx),
              let triIndices = readScalarUInt16Array(doc: doc, bin: binData, accessorIndex: indicesIdx),
              let inverseBindMatrices = readMat4Array(doc: doc, bin: binData, accessorIndex: ibmIdx) else {
            return nil
        }

        let vertexCount = positions.count
        guard vertexCount > 0,
              normals.count == vertexCount,
              jointIndices.count == vertexCount,
              rawWeights.count == vertexCount,
              inverseBindMatrices.count == skinDef.joints.count else {
            return nil
        }

        let texcoordsOrig = primitive.attributes["TEXCOORD_0"]
            .flatMap { readVec2Array(doc: doc, bin: binData, accessorIndex: $0) }

        var allNodes: [SCNNode] = []
        allNodes.reserveCapacity(doc.nodes.count)
        var bonesByName: [String: SCNNode] = [:]
        var meshNodeIndex: Int?

        for idx in 0..<doc.nodes.count {
            let def = doc.nodes[idx]
            let node = SCNNode()
            if let nodeName = def.name {
                node.name = nodeName
            }
            if let t = def.translation, t.count == 3 {
                node.simdPosition = SIMD3<Float>(t[0], t[1], t[2])
            }
            if let r = def.rotation, r.count == 4 {
                node.simdOrientation = simd_normalize(simd_quatf(ix: r[0], iy: r[1], iz: r[2], r: r[3]))
            }
            if let s = def.scale, s.count == 3 {
                node.simdScale = SIMD3<Float>(s[0], s[1], s[2])
            }
            if def.mesh != nil {
                meshNodeIndex = idx
            }
            allNodes.append(node)
        }

        let armatureIndex: Int = {
            if let rootIdx = doc.scenes?.first?.nodes?.first, rootIdx < allNodes.count {
                return rootIdx
            }
            if let named = doc.nodes.firstIndex(where: { $0.name == "Armature" }) {
                return named
            }
            return doc.nodes.count - 1
        }()

        for idx in 0..<doc.nodes.count {
            guard let childIndices = doc.nodes[idx].children else { continue }
            for childIdx in childIndices where childIdx < allNodes.count {
                if childIdx == meshNodeIndex { continue }
                allNodes[idx].addChildNode(allNodes[childIdx])
            }
        }

        let armatureNode = allNodes[armatureIndex]
        var jointNodes: [SCNNode] = []
        jointNodes.reserveCapacity(skinDef.joints.count)
        for jIdx in skinDef.joints {
            guard jIdx < allNodes.count else { return nil }
            let boneNode = allNodes[jIdx]
            jointNodes.append(boneNode)
            if let boneName = boneNode.name {
                bonesByName[boneName] = boneNode
            }
        }

        guard let wristBone = bonesByName["wrist"] else { return nil }
        for finger in 1...5 {
            guard let names = fingerBoneNames[finger],
                  names.allSatisfy({ bonesByName[$0] != nil }) else {
                return nil
            }
        }

        let wristRestPos = wristBone.simdPosition
        let wristRestQuat = simd_normalize(wristBone.simdOrientation)
        let wristFwdArm = simd_normalize(wristRestQuat.act(SIMD3<Float>(0, 0, -1)))

        // Smoothly feather the open wrist cuff to zero alpha before its edge (matches Web smoothstep(-0.032, 0.012))
        var encodedUVs = [SIMD2<Float>](repeating: .zero, count: vertexCount)
        for i in 0..<vertexCount {
            let palmDist = simd_dot(positions[i] - wristRestPos, wristFwdArm)
            let wristFade = smoothstep(edge0: -0.026, edge1: 0.024, x: palmDist)
            let origV = (texcoordsOrig != nil && i < texcoordsOrig!.count) ? texcoordsOrig![i].y : 0.5
            encodedUVs[i] = SIMD2<Float>(wristFade, origV)
        }

        var normalizedWeights = [SIMD4<Float>](repeating: SIMD4<Float>(1, 0, 0, 0), count: vertexCount)
        for i in 0..<vertexCount {
            let w = rawWeights[i]
            let sum = w.x + w.y + w.z + w.w
            if sum > 1e-5 {
                normalizedWeights[i] = w / sum
            }
        }

        let posSource = makeFloat3Source(positions, semantic: .vertex)
        let normSource = makeFloat3Source(normals, semantic: .normal)
        let uvSource = makeFloat2Source(encodedUVs, semantic: .texcoord)
        let indexData = triIndices.withUnsafeBufferPointer { Data(buffer: $0) }
        let element = SCNGeometryElement(
            data: indexData,
            primitiveType: .triangles,
            primitiveCount: triIndices.count / 3,
            bytesPerIndex: MemoryLayout<UInt16>.size
        )

        let glassGeometry = SCNGeometry(sources: [posSource, normSource, uvSource], elements: [element])
        let glassMaterial = createCrystalGlassMaterial(hand: hand, useBakedWristFade: true)
        glassGeometry.materials = [glassMaterial]

        // Depth-only prepass omits vertex normals so skinning only transforms positions,
        // and shares one constant material across both hands to prevent self-occlusion overlap.
        let prepassGeometry = SCNGeometry(sources: [posSource], elements: [element])
        prepassGeometry.materials = [sharedDepthPrepassMaterial]

        let weightsSource = makeFloat4Source(normalizedWeights, semantic: .boneWeights)
        let indicesSource = makeUInt16x4Source(jointIndices, semantic: .boneIndices)
        let ibmValues = inverseBindMatrices.map { NSValue(scnMatrix4: $0) }

        let prepassNode = SCNNode(geometry: prepassGeometry)
        prepassNode.name = "HandPrepass_\(hand.rawValue)"
        prepassNode.renderingOrder = 10
        prepassNode.castsShadow = false
        let prepassSkinner = SCNSkinner(
            baseGeometry: prepassGeometry,
            bones: jointNodes,
            boneInverseBindTransforms: ibmValues,
            boneWeights: weightsSource,
            boneIndices: indicesSource
        )
        prepassSkinner.skeleton = armatureNode
        prepassNode.skinner = prepassSkinner
        armatureNode.addChildNode(prepassNode)

        let glassNode = SCNNode(geometry: glassGeometry)
        glassNode.name = "HandGlass_\(hand.rawValue)"
        glassNode.renderingOrder = 11
        glassNode.castsShadow = false
        let glassSkinner = SCNSkinner(
            baseGeometry: glassGeometry,
            bones: jointNodes,
            boneInverseBindTransforms: ibmValues,
            boneWeights: weightsSource,
            boneIndices: indicesSource
        )
        glassSkinner.skeleton = armatureNode
        glassNode.skinner = glassSkinner
        armatureNode.addChildNode(glassNode)

        let restAlignQuat = wristRestQuat.inverse
        armatureNode.simdScale = SIMD3<Float>(repeating: handScale)
        armatureNode.simdOrientation = restAlignQuat
        armatureNode.simdPosition = restAlignQuat.act(-wristRestPos * handScale)

        return LoadedHandRig(
            hand: hand,
            armatureNode: armatureNode,
            glassNode: glassNode,
            prepassNode: prepassNode,
            glassMaterial: glassMaterial,
            bonesByName: bonesByName,
            wristRestPosition: wristRestPos,
            wristRestOrientation: wristRestQuat,
            isProceduralFallback: false
        )
    }

    // MARK: - Procedural 25-Bone Crystal Hand Fallback

    private static func buildProceduralFallbackHand(hand: Hand) -> LoadedHandRig {
        let sign: Float = hand == .right ? 1.0 : -1.0
        let armatureNode = SCNNode()
        armatureNode.name = "ProceduralArmature_\(hand.rawValue)"

        let glassMaterial = createCrystalGlassMaterial(hand: hand, useBakedWristFade: false)

        var bonesByName: [String: SCNNode] = [:]

        let wristNode = SCNNode()
        wristNode.name = "wrist"
        wristNode.simdPosition = SIMD3<Float>(0, 0, 0)
        wristNode.simdOrientation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
        armatureNode.addChildNode(wristNode)
        bonesByName["wrist"] = wristNode

        let palmBox = SCNBox(width: 0.076, height: 0.022, length: 0.078, chamferRadius: 0.010)
        palmBox.materials = [glassMaterial]
        let palmMeshNode = SCNNode(geometry: palmBox)
        palmMeshNode.simdPosition = SIMD3<Float>(sign * 0.002, -0.004, -0.044)
        palmMeshNode.renderingOrder = 11
        armatureNode.addChildNode(palmMeshNode)

        struct FingerDef {
            let finger: Int
            let j0: SIMD3<Float>
            let lengths: (Float, Float, Float)
            let radius: CGFloat
        }

        let defs: [FingerDef] = [
            FingerDef(finger: 1, j0: SIMD3<Float>(-sign * 0.036, -0.008, -0.022), lengths: (0.030, 0.026, 0.020), radius: 0.0085),
            FingerDef(finger: 2, j0: SIMD3<Float>(-sign * 0.024, 0.0, -0.082), lengths: (0.036, 0.024, 0.018), radius: 0.0072),
            FingerDef(finger: 3, j0: SIMD3<Float>(sign * 0.001, 0.002, -0.086), lengths: (0.040, 0.026, 0.019), radius: 0.0075),
            FingerDef(finger: 4, j0: SIMD3<Float>(sign * 0.022, 0.0, -0.082), lengths: (0.036, 0.024, 0.018), radius: 0.0070),
            FingerDef(finger: 5, j0: SIMD3<Float>(sign * 0.039, -0.003, -0.074), lengths: (0.028, 0.020, 0.016), radius: 0.0062),
        ]

        for def in defs {
            guard let names = fingerBoneNames[def.finger] else { continue }
            let segs = [def.lengths.0, def.lengths.1, def.lengths.2]
            var cursor = def.j0
            for idx in 0..<4 {
                let bone = SCNNode()
                bone.name = names[idx]
                bone.simdPosition = cursor
                bone.simdOrientation = simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)

                if idx < 3 {
                    let segLen = CGFloat(segs[idx])
                    let capsule = SCNCapsule(capRadius: def.radius * (1.0 - CGFloat(idx) * 0.12), height: segLen + def.radius * 1.4)
                    capsule.materials = [glassMaterial]
                    let segNode = SCNNode(geometry: capsule)
                    segNode.eulerAngles = SCNVector3(Float.pi * 0.5, 0, 0)
                    segNode.simdPosition = SIMD3<Float>(0, 0, -segs[idx] * 0.5)
                    segNode.renderingOrder = 11
                    bone.addChildNode(segNode)
                    cursor += SIMD3<Float>(0, 0, -segs[idx])
                }

                armatureNode.addChildNode(bone)
                bonesByName[names[idx]] = bone
            }
        }

        armatureNode.simdScale = SIMD3<Float>(repeating: handScale)
        return LoadedHandRig(
            hand: hand,
            armatureNode: armatureNode,
            glassNode: palmMeshNode,
            prepassNode: nil,
            glassMaterial: glassMaterial,
            bonesByName: bonesByName,
            wristRestPosition: .zero,
            wristRestOrientation: simd_quatf(ix: 0, iy: 0, iz: 0, r: 1),
            isProceduralFallback: true
        )
    }

    // MARK: - Binary Buffer Helpers

    private static func smoothstep(edge0: Float, edge1: Float, x: Float) -> Float {
        let t = max(0, min(1, (x - edge0) / max(1e-6, edge1 - edge0)))
        return t * t * (3 - 2 * t)
    }

    private static func readUInt32LE(_ data: Data, at offset: Int) -> UInt32 {
        var value: UInt32 = 0
        _ = withUnsafeMutableBytes(of: &value) { dest in
            data.copyBytes(to: dest, from: offset..<(offset + 4))
        }
        return UInt32(littleEndian: value)
    }

    private static func readUInt16LE(_ data: Data, at offset: Int) -> UInt16 {
        var value: UInt16 = 0
        _ = withUnsafeMutableBytes(of: &value) { dest in
            data.copyBytes(to: dest, from: offset..<(offset + 2))
        }
        return UInt16(littleEndian: value)
    }

    private static func readFloat32LE(_ data: Data, at offset: Int) -> Float {
        Float(bitPattern: readUInt32LE(data, at: offset))
    }

    private static func accessorRange(doc: GLTFDocument, accessorIndex: Int, elementBytes: Int) -> (baseOffset: Int, stride: Int, count: Int)? {
        guard accessorIndex >= 0, accessorIndex < doc.accessors.count else { return nil }
        let acc = doc.accessors[accessorIndex]
        guard let bvIdx = acc.bufferView, bvIdx >= 0, bvIdx < doc.bufferViews.count else { return nil }
        let bv = doc.bufferViews[bvIdx]
        let baseOffset = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0)
        let stride = max(elementBytes, bv.byteStride ?? elementBytes)
        return (baseOffset, stride, acc.count)
    }

    private static func readVec2Array(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [SIMD2<Float>]? {
        guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 8) else { return nil }
        guard info.baseOffset + (info.count - 1) * info.stride + 8 <= bin.count else { return nil }
        var out: [SIMD2<Float>] = []
        out.reserveCapacity(info.count)
        for i in 0..<info.count {
            let off = info.baseOffset + i * info.stride
            out.append(SIMD2<Float>(readFloat32LE(bin, at: off), readFloat32LE(bin, at: off + 4)))
        }
        return out
    }

    private static func readVec3Array(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [SIMD3<Float>]? {
        guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 12) else { return nil }
        guard info.baseOffset + (info.count - 1) * info.stride + 12 <= bin.count else { return nil }
        var out: [SIMD3<Float>] = []
        out.reserveCapacity(info.count)
        for i in 0..<info.count {
            let off = info.baseOffset + i * info.stride
            out.append(SIMD3<Float>(
                readFloat32LE(bin, at: off),
                readFloat32LE(bin, at: off + 4),
                readFloat32LE(bin, at: off + 8)
            ))
        }
        return out
    }

    private static func readVec4Array(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [SIMD4<Float>]? {
        guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 16) else { return nil }
        guard info.baseOffset + (info.count - 1) * info.stride + 16 <= bin.count else { return nil }
        var out: [SIMD4<Float>] = []
        out.reserveCapacity(info.count)
        for i in 0..<info.count {
            let off = info.baseOffset + i * info.stride
            out.append(SIMD4<Float>(
                readFloat32LE(bin, at: off),
                readFloat32LE(bin, at: off + 4),
                readFloat32LE(bin, at: off + 8),
                readFloat32LE(bin, at: off + 12)
            ))
        }
        return out
    }

    private static func readJointIndicesUInt16(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [SIMD4<UInt16>]? {
        guard accessorIndex >= 0, accessorIndex < doc.accessors.count else { return nil }
        let compType = doc.accessors[accessorIndex].componentType
        if compType == 5121 {
            guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 4) else { return nil }
            guard info.baseOffset + (info.count - 1) * info.stride + 4 <= bin.count else { return nil }
            var out: [SIMD4<UInt16>] = []
            out.reserveCapacity(info.count)
            for i in 0..<info.count {
                let off = info.baseOffset + i * info.stride
                out.append(SIMD4<UInt16>(
                    UInt16(bin[off]),
                    UInt16(bin[off + 1]),
                    UInt16(bin[off + 2]),
                    UInt16(bin[off + 3])
                ))
            }
            return out
        } else if compType == 5123 {
            guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 8) else { return nil }
            guard info.baseOffset + (info.count - 1) * info.stride + 8 <= bin.count else { return nil }
            var out: [SIMD4<UInt16>] = []
            out.reserveCapacity(info.count)
            for i in 0..<info.count {
                let off = info.baseOffset + i * info.stride
                out.append(SIMD4<UInt16>(
                    readUInt16LE(bin, at: off),
                    readUInt16LE(bin, at: off + 2),
                    readUInt16LE(bin, at: off + 4),
                    readUInt16LE(bin, at: off + 6)
                ))
            }
            return out
        }
        return nil
    }

    private static func readScalarUInt16Array(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [UInt16]? {
        guard accessorIndex >= 0, accessorIndex < doc.accessors.count else { return nil }
        let compType = doc.accessors[accessorIndex].componentType
        if compType == 5123 {
            guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 2) else { return nil }
            guard info.baseOffset + (info.count - 1) * info.stride + 2 <= bin.count else { return nil }
            var out: [UInt16] = []
            out.reserveCapacity(info.count)
            for i in 0..<info.count {
                out.append(readUInt16LE(bin, at: info.baseOffset + i * info.stride))
            }
            return out
        } else if compType == 5125 {
            guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 4) else { return nil }
            guard info.baseOffset + (info.count - 1) * info.stride + 4 <= bin.count else { return nil }
            var out: [UInt16] = []
            out.reserveCapacity(info.count)
            for i in 0..<info.count {
                out.append(UInt16(truncatingIfNeeded: readUInt32LE(bin, at: info.baseOffset + i * info.stride)))
            }
            return out
        }
        return nil
    }

    private static func readMat4Array(doc: GLTFDocument, bin: Data, accessorIndex: Int) -> [SCNMatrix4]? {
        guard let info = accessorRange(doc: doc, accessorIndex: accessorIndex, elementBytes: 64) else { return nil }
        guard info.baseOffset + (info.count - 1) * info.stride + 64 <= bin.count else { return nil }
        var out: [SCNMatrix4] = []
        out.reserveCapacity(info.count)
        for i in 0..<info.count {
            let off = info.baseOffset + i * info.stride
            let c0 = SIMD4<Float>(
                readFloat32LE(bin, at: off + 0),
                readFloat32LE(bin, at: off + 4),
                readFloat32LE(bin, at: off + 8),
                readFloat32LE(bin, at: off + 12)
            )
            let c1 = SIMD4<Float>(
                readFloat32LE(bin, at: off + 16),
                readFloat32LE(bin, at: off + 20),
                readFloat32LE(bin, at: off + 24),
                readFloat32LE(bin, at: off + 28)
            )
            let c2 = SIMD4<Float>(
                readFloat32LE(bin, at: off + 32),
                readFloat32LE(bin, at: off + 36),
                readFloat32LE(bin, at: off + 40),
                readFloat32LE(bin, at: off + 44)
            )
            let c3 = SIMD4<Float>(
                readFloat32LE(bin, at: off + 48),
                readFloat32LE(bin, at: off + 52),
                readFloat32LE(bin, at: off + 56),
                readFloat32LE(bin, at: off + 60)
            )
            out.append(SCNMatrix4(simd_float4x4(columns: (c0, c1, c2, c3))))
        }
        return out
    }

    // MARK: - Packed SCNGeometrySource Builders

    private static func makeFloat2Source(_ vectors: [SIMD2<Float>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [Float] = []
        packed.reserveCapacity(vectors.count * 2)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: true,
            componentsPerVector: 2,
            bytesPerComponent: MemoryLayout<Float>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<Float>.size * 2
        )
    }

    private static func makeFloat3Source(_ vectors: [SIMD3<Float>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [Float] = []
        packed.reserveCapacity(vectors.count * 3)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
            packed.append(v.z)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: true,
            componentsPerVector: 3,
            bytesPerComponent: MemoryLayout<Float>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<Float>.size * 3
        )
    }

    private static func makeFloat4Source(_ vectors: [SIMD4<Float>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [Float] = []
        packed.reserveCapacity(vectors.count * 4)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
            packed.append(v.z)
            packed.append(v.w)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: true,
            componentsPerVector: 4,
            bytesPerComponent: MemoryLayout<Float>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<Float>.size * 4
        )
    }

    private static func makeUInt16x4Source(_ vectors: [SIMD4<UInt16>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [UInt16] = []
        packed.reserveCapacity(vectors.count * 4)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
            packed.append(v.z)
            packed.append(v.w)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: false,
            componentsPerVector: 4,
            bytesPerComponent: MemoryLayout<UInt16>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<UInt16>.size * 4
        )
    }
}
