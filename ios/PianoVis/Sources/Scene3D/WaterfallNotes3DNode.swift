import Foundation
import Metal
import SceneKit
import UIKit
import simd

/// Pre-allocated, auto-growing, zero-churn 3D waterfall cascade matched 1:1 with the 88 piano keys.
/// Collapses all visible chamfered note bars, leading `tip` strips, scrolling measure/beat
/// grid lines, impact `spark` blooms, finger badges (`L|1..5`, `R|1..5`), and dynamic
/// solfege/note/jianpu/chord badges into single dynamic batched `SCNNode`s backed by
/// 3-slot shared `MTLBuffer` rings that grow on demand with no hard upper cap.
final class WaterfallNotes3DNode: SCNNode {
    static let runwayLength: Float = 13.5
    static let runwayTiltX: Float = 0.14
    static let baseSpeedUnit: Float = 1.18

    private static let ringSlotCount: Int = 3
    private static let initialBarCapacity: Int = 256
    private static let initialFingerBadgeCapacity: Int = 256
    private static let initialDynamicBadgeCapacity: Int = 256
    private static let initialGridCapacity: Int = 128
    private static let initialSparkCapacity: Int = 64
    private static let maxGridSafetyIterations: Int = 512

    private static let barFloatsPerVertex: Int = 12      // pos3 + norm3 + uv2 + attr4
    private static let quadFloatsPerVertex: Int = 9      // pos3 + uv2 + color4
    private static let billboardFloatsPerVertex: Int = 12 // center3 + cornerOffset3 + uv2 + color4

    private static let chordBadgeHeight: Float = 0.33
    private static let minChordHeight: Float = 0.21
    private static let atlasCols: Int = 5
    private static let atlasRows: Int = 2
    private static let atlasCellPx: CGFloat = 128

    // Linear-space hand colors matching PianoKeyboard3D.ts (COLOR_RH / COLOR_LH) with deep midnight horizon
    private static let rhBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.961, 0.620, 0.043))   // #f59e0b
    private static let rhBrightLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.988, 0.827, 0.302)) // #fcd34d
    private static let lhBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.220, 0.741, 0.973))   // #38bdf8
    private static let lhBrightLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.490, 0.827, 0.988)) // #7dd3fc
    private static let darkHorizonLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.024, 0.031, 0.055))  // #06080e
    private static let lightHorizonLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.886, 0.906, 0.941)) // #e2e7f0

    private static let darkMeasureLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.996, 0.953, 0.780))  // #fef3c7
    private static let darkBeatLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.580, 0.639, 0.722))     // #94a3b8
    private static let lightMeasureLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.580, 0.639, 0.722)) // #94a3b8
    private static let lightBeatLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.796, 0.835, 0.882))    // #cbd5e1

    // MARK: - Metal Shader Modifiers

    private static let barGeometryModifier = """
    #pragma arguments
    float3 pvRhBaseCol;
    float3 pvRhBrightCol;
    float3 pvLhBaseCol;
    float3 pvLhBrightCol;
    #pragma varyings
    float4 pvDiffAndAct;
    float4 pvEmisData;
    float3 pvSpecTint;
    float4 pvBarMeta;
    float3 pvKeyDirView;
    float3 pvRimDirView;
    #pragma body
    float pvHand = _geometry.color.x;
    float pvVel = _geometry.color.y;
    float pvAct = _geometry.color.z;
    float pvHorizonNorm = _geometry.color.w;
    float3 pvBaseCol = mix(pvLhBaseCol, pvRhBaseCol, pvHand);
    float3 pvBrightCol = mix(pvLhBrightCol, pvRhBrightCol, pvHand);
    float3 pvDiffuseCol = mix(pvBaseCol, pvBrightCol, mix(0.12 + pvVel * 0.30, 0.62, pvAct));
    float3 pvEmisCol = mix(pvBaseCol, pvBrightCol, pvAct);
    float pvEmisInt = mix(0.25 + pvVel * 0.45, 0.95 + pvVel * 0.55, pvAct);
    float pvBaseAlpha = mix(0.72 + pvVel * 0.22, 0.96, pvAct);
    out.pvDiffAndAct = float4(pvDiffuseCol, pvAct);
    out.pvEmisData = float4(pvEmisCol, pvEmisInt * 0.58);
    out.pvSpecTint = mix(pvBrightCol, float3(1.0), 0.68);
    out.pvBarMeta = float4(clamp(_geometry.texcoords[0].x, 0.0, 1.0), clamp(_geometry.texcoords[0].y, 0.0, 1.0), pvHorizonNorm, pvBaseAlpha);
    out.pvKeyDirView = (scn_frame.viewTransform * float4(0.24077, 0.90289, 0.36116, 0.0)).xyz;
    out.pvRimDirView = (scn_frame.viewTransform * float4(-0.68204, 0.44132, -0.58174, 0.0)).xyz;
    """

    private static let barFragmentModifier = """
    #pragma arguments
    float3 pvHorizonCol;
    float pvVisAlpha;
    float pvExposure;
    #pragma transparent
    #pragma body
    float pvHeightFrac = in.pvBarMeta.x;
    float pvZFrac = in.pvBarMeta.y;
    float pvHorizonFade = clamp(in.pvBarMeta.z, 0.0, 1.0);
    float pvBaseAlpha = in.pvBarMeta.w;
    float pvAct = in.pvDiffAndAct.w;

    float3 pvN = normalize(_surface.normal);
    float3 pvViewDir = normalize(_surface.view);
    float3 pvKeyDir = normalize(in.pvKeyDirView);
    float3 pvRimDir = normalize(in.pvRimDirView);

    float pvKeyDiff = max(dot(pvN, pvKeyDir), 0.0);
    float pvRimDiff = max(dot(pvN, pvRimDir), 0.0);

    float3 pvHalfKey = normalize(pvKeyDir + pvViewDir);
    float pvNh = max(dot(pvN, pvHalfKey), 0.0001);
    float pvNh2 = pvNh * pvNh;
    float pvNh4 = pvNh2 * pvNh2;
    float pvNh8 = pvNh4 * pvNh4;
    float pvNh16 = pvNh8 * pvNh8;
    float pvSpec = (pvNh16 * pvNh8 * pvNh4) * 0.58;

    float pvNv = max(1.0 - max(dot(pvN, pvViewDir), 0.0), 0.0);
    float pvFresnel = pvNv * pvNv * (0.5 + 0.5 * pvNv);

    float pvBodyShade = 0.72 + pvHeightFrac * 0.28;
    float pvLeadGlow = (1.0 - smoothstep(0.0, 0.22, pvZFrac)) * mix(0.18, 0.42, pvAct);

    float3 pvLit = in.pvDiffAndAct.xyz * pvBodyShade * (0.36 + pvKeyDiff * 0.78 + pvRimDiff * 0.24);
    pvLit += in.pvEmisData.xyz * (in.pvEmisData.w + pvLeadGlow);
    pvLit += in.pvSpecTint * (pvSpec + pvFresnel * 0.22);

    float3 pvC = max(pvLit, float3(0.0)) * (pvExposure / 0.6);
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

    float3 pvDissolved = mix(pvHorizonCol, pvMapped, pvBaseAlpha * pvHorizonFade);
    _output.color = float4(pvDissolved * pvVisAlpha, pvVisAlpha);
    """

    private static let quadColorGeometryModifier = """
    #pragma varyings
    float4 pvQuadColor;
    #pragma body
    out.pvQuadColor = _geometry.color;
    """

    private static let gridFragmentModifier = """
    #pragma transparent
    #pragma body
    float pvAlpha = in.pvQuadColor.a;
    _output.color = float4(in.pvQuadColor.rgb * pvAlpha, pvAlpha);
    """

    private static let maskTintFragmentModifier = """
    #pragma transparent
    #pragma body
    float pvAlpha = _surface.diffuse.a * in.pvQuadColor.a;
    _output.color = float4(in.pvQuadColor.rgb * pvAlpha, pvAlpha);
    """

    private static let billboardGeometryModifier = """
    #pragma varyings
    float4 pvQuadColor;
    #pragma body
    float4 pvViewCenter = scn_node.modelViewTransform * float4(_geometry.position.xyz, 1.0);
    pvViewCenter.xy += _geometry.normal.xy;
    _geometry.position = scn_node.inverseModelViewTransform * pvViewCenter;
    out.pvQuadColor = _geometry.color;
    """

    private static let atlasBadgeFragmentModifier = """
    #pragma transparent
    #pragma body
    float4 pvTex = _surface.diffuse;
    _output.color = pvTex * in.pvQuadColor.a;
    """

    // MARK: - Precomputed Unit Chamfered Bar Template

    private struct PackedTemplateVertex {
        let px: Float
        let py: Float
        let pz: Float
        let nxW: Float
        let nyW: Float
        let nzW: Float
        let nxB: Float
        let nyB: Float
        let nzB: Float
        let u: Float
        let v: Float
    }

    private struct UnitBarTemplate {
        let packedVertices: [PackedTemplateVertex]
        let indices: [UInt16]
        let vertexCount: Int
        let triangleCount: Int
    }

    // MARK: - 3-Slot Growable Shared Metal Buffer Ring for Zero-Churn Dynamic Batching

    private final class DynamicMeshRing {
        private enum VertexLayout {
            case bar       // 12 floats: pos3 + norm3 + uv2 + color4
            case quad      // 9 floats:  pos3 + uv2 + color4
            case billboard // 12 floats: center3 + offset3 + uv2 + color4
        }

        private let device: MTLDevice?
        private let layout: VertexLayout
        private let material: SCNMaterial
        private let vertsPerItem: Int
        private let trisPerItem: Int
        private let baseIndices: [UInt32]
        private let floatStride: Int
        private let hasNormal: Bool
        private let boundsMin: SCNVector3
        private let boundsMax: SCNVector3

        private var maxItems: Int = 0
        private var maxVertices: Int = 0
        private var maxTriangles: Int = 0
        private var indexData: Data = Data()
        private var bytesPerIndex: Int = MemoryLayout<UInt16>.size

        private var metalBuffers: [MTLBuffer] = []
        private var geometries: [SCNGeometry] = []
        private var elements: [SCNGeometryElement] = []
        private var fallbackDatas: [Data] = []
        private var slotIndex: Int = 0
        private var usesMetalRing: Bool = false

        init(
            device: MTLDevice?,
            material: SCNMaterial,
            initialItems: Int,
            vertsPerItem: Int,
            trisPerItem: Int,
            baseIndices: [UInt32],
            floatStride: Int,
            hasNormal: Bool,
            boundsMin: SCNVector3,
            boundsMax: SCNVector3
        ) {
            self.device = device
            self.material = material
            self.vertsPerItem = vertsPerItem
            self.trisPerItem = trisPerItem
            self.baseIndices = baseIndices
            self.floatStride = floatStride
            self.hasNormal = hasNormal
            self.boundsMin = boundsMin
            self.boundsMax = boundsMax
            if hasNormal {
                self.layout = floatStride == 12 ? .bar : .billboard
            } else {
                self.layout = .quad
            }
            allocateStorage(capacityItems: max(16, initialItems))
        }

        private func allocateStorage(capacityItems: Int) {
            self.maxItems = capacityItems
            self.maxVertices = capacityItems * vertsPerItem
            self.maxTriangles = capacityItems * trisPerItem

            if maxVertices <= Int(UInt16.max) {
                var expanded: [UInt16] = []
                expanded.reserveCapacity(baseIndices.count * capacityItems)
                for i in 0..<capacityItems {
                    let base = UInt16(i * vertsPerItem)
                    for idx in baseIndices {
                        expanded.append(base + UInt16(idx))
                    }
                }
                self.indexData = expanded.withUnsafeBufferPointer { Data(buffer: $0) }
                self.bytesPerIndex = MemoryLayout<UInt16>.size
            } else {
                var expanded: [UInt32] = []
                expanded.reserveCapacity(baseIndices.count * capacityItems)
                for i in 0..<capacityItems {
                    let base = UInt32(i * vertsPerItem)
                    for idx in baseIndices {
                        expanded.append(base + idx)
                    }
                }
                self.indexData = expanded.withUnsafeBufferPointer { Data(buffer: $0) }
                self.bytesPerIndex = MemoryLayout<UInt32>.size
            }

            let slots = WaterfallNotes3DNode.ringSlotCount
            let byteStride = floatStride * MemoryLayout<Float>.size
            let byteCount = maxVertices * byteStride

            metalBuffers.removeAll(keepingCapacity: true)
            geometries.removeAll(keepingCapacity: true)
            elements.removeAll(keepingCapacity: true)
            fallbackDatas.removeAll(keepingCapacity: true)

            if let mtlDevice = device {
                var allAllocated = true
                var bufs: [MTLBuffer] = []
                bufs.reserveCapacity(slots)
                for _ in 0..<slots {
                    guard let buf = mtlDevice.makeBuffer(length: byteCount, options: .storageModeShared) else {
                        allAllocated = false
                        break
                    }
                    bufs.append(buf)
                }
                if allAllocated {
                    self.metalBuffers = bufs
                    self.usesMetalRing = true
                    self.geometries.reserveCapacity(slots)
                    self.elements.reserveCapacity(slots)
                    for slot in 0..<slots {
                        let sources = Self.makeBufferSources(
                            buffer: bufs[slot],
                            vertexCount: maxVertices,
                            byteStride: byteStride,
                            hasNormal: hasNormal
                        )
                        let elem = SCNGeometryElement(
                            data: indexData,
                            primitiveType: .triangles,
                            primitiveCount: maxTriangles,
                            bytesPerIndex: bytesPerIndex
                        )
                        elem.primitiveRange = NSRange(location: 0, length: 0)
                        let geom = SCNGeometry(sources: sources, elements: [elem])
                        geom.materials = [material]
                        geom.boundingBox = (min: boundsMin, max: boundsMax)
                        self.elements.append(elem)
                        self.geometries.append(geom)
                    }
                    return
                }
            }

            self.usesMetalRing = false
            self.fallbackDatas = (0..<slots).map { _ in
                Data(count: byteCount)
            }
        }

        func writeAndCommit(
            node: SCNNode,
            itemCount: Int,
            writer: (UnsafeMutablePointer<Float>) -> Void
        ) {
            guard itemCount > 0 else {
                if !node.isHidden {
                    node.isHidden = true
                }
                return
            }

            if itemCount > maxItems {
                var nextCap = max(maxItems, 16)
                while nextCap < itemCount {
                    nextCap *= 2
                }
                allocateStorage(capacityItems: nextCap)
            }

            slotIndex = (slotIndex + 1) % WaterfallNotes3DNode.ringSlotCount
            let primCount = itemCount * trisPerItem
            let totalFloats = maxVertices * floatStride

            if usesMetalRing {
                let floatPtr = metalBuffers[slotIndex].contents().bindMemory(to: Float.self, capacity: totalFloats)
                writer(floatPtr)
                // Always keep primitiveRange.location == 0 (SceneKit Metal breaks on non-zero location).
                elements[slotIndex].primitiveRange = NSRange(location: 0, length: primCount)
                if node.geometry !== geometries[slotIndex] {
                    node.geometry = geometries[slotIndex]
                }
            } else {
                let useNormal = layout != .quad
                let byteStride = floatStride * MemoryLayout<Float>.size
                fallbackDatas[slotIndex].withUnsafeMutableBytes { rawBuf in
                    if let base = rawBuf.baseAddress {
                        writer(base.bindMemory(to: Float.self, capacity: totalFloats))
                    }
                }
                let dataCopy = fallbackDatas[slotIndex]
                let sources = Self.makeDataSources(
                    data: dataCopy,
                    vertexCount: maxVertices,
                    byteStride: byteStride,
                    hasNormal: useNormal
                )
                let elem = SCNGeometryElement(
                    data: indexData,
                    primitiveType: .triangles,
                    primitiveCount: maxTriangles,
                    bytesPerIndex: bytesPerIndex
                )
                elem.primitiveRange = NSRange(location: 0, length: primCount)
                let geom = SCNGeometry(sources: sources, elements: [elem])
                geom.materials = [material]
                geom.boundingBox = (min: boundsMin, max: boundsMax)
                node.geometry = geom
            }

            if node.isHidden {
                node.isHidden = false
            }
        }

        private static func makeBufferSources(
            buffer: MTLBuffer,
            vertexCount: Int,
            byteStride: Int,
            hasNormal: Bool
        ) -> [SCNGeometrySource] {
            if hasNormal {
                return [
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float3, semantic: .vertex, vertexCount: vertexCount, dataOffset: 0, dataStride: byteStride),
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float3, semantic: .normal, vertexCount: vertexCount, dataOffset: 12, dataStride: byteStride),
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float2, semantic: .texcoord, vertexCount: vertexCount, dataOffset: 24, dataStride: byteStride),
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float4, semantic: .color, vertexCount: vertexCount, dataOffset: 32, dataStride: byteStride),
                ]
            } else {
                return [
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float3, semantic: .vertex, vertexCount: vertexCount, dataOffset: 0, dataStride: byteStride),
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float2, semantic: .texcoord, vertexCount: vertexCount, dataOffset: 12, dataStride: byteStride),
                    SCNGeometrySource(buffer: buffer, vertexFormat: .float4, semantic: .color, vertexCount: vertexCount, dataOffset: 20, dataStride: byteStride),
                ]
            }
        }

        private static func makeDataSources(
            data: Data,
            vertexCount: Int,
            byteStride: Int,
            hasNormal: Bool
        ) -> [SCNGeometrySource] {
            let floatSize = MemoryLayout<Float>.size
            if hasNormal {
                return [
                    SCNGeometrySource(data: data, semantic: .vertex, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 3, bytesPerComponent: floatSize, dataOffset: 0, dataStride: byteStride),
                    SCNGeometrySource(data: data, semantic: .normal, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 3, bytesPerComponent: floatSize, dataOffset: 12, dataStride: byteStride),
                    SCNGeometrySource(data: data, semantic: .texcoord, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 2, bytesPerComponent: floatSize, dataOffset: 24, dataStride: byteStride),
                    SCNGeometrySource(data: data, semantic: .color, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 4, bytesPerComponent: floatSize, dataOffset: 32, dataStride: byteStride),
                ]
            } else {
                return [
                    SCNGeometrySource(data: data, semantic: .vertex, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 3, bytesPerComponent: floatSize, dataOffset: 0, dataStride: byteStride),
                    SCNGeometrySource(data: data, semantic: .texcoord, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 2, bytesPerComponent: floatSize, dataOffset: 12, dataStride: byteStride),
                    SCNGeometrySource(data: data, semantic: .color, vectorCount: vertexCount, usesFloatComponents: true, componentsPerVector: 4, bytesPerComponent: floatSize, dataOffset: 20, dataStride: byteStride),
                ]
            }
        }
    }

    // MARK: - Dynamic Metal Texture Atlas for Single-Draw-Call Solfege / Note / Jianpu / Chord Pills

    private struct AtlasUVEntry {
        let u0: Float
        let u1: Float
        let v0: Float
        let v1: Float
        let aspect: Float
    }

    private final class DynamicBadgeAtlas {
        private let device: MTLDevice?
        private let material: SCNMaterial
        private let atlasWidth: Int = 2048
        private let rowHeight: Int = 80
        private let pad: Int = 4

        private var atlasHeight: Int = 1024
        private var texture: MTLTexture?
        private var cursorX: Int = 4
        private var cursorY: Int = 4
        private var entries: [String: AtlasUVEntry] = [:]
        private var insertedSpecs: [(key: String, hand: Hand, text: String)] = []
        private var pendingPixelScratch: [UInt8] = []

        init(device: MTLDevice?, material: SCNMaterial) {
            self.device = device
            self.material = material
            createTexture(height: atlasHeight)
        }

        private func createTexture(height: Int) {
            atlasHeight = height
            cursorX = pad
            cursorY = pad
            guard let device else {
                texture = nil
                return
            }
            let desc = MTLTextureDescriptor.texture2DDescriptor(
                pixelFormat: .rgba8Unorm,
                width: atlasWidth,
                height: height,
                mipmapped: false
            )
            desc.usage = .shaderRead
            desc.storageMode = .shared
            guard let tex = device.makeTexture(descriptor: desc) else {
                texture = nil
                return
            }
            let zeroRow = [UInt8](repeating: 0, count: atlasWidth * 4)
            let totalBytes = atlasWidth * height * 4
            let zeroBuf = [UInt8](repeating: 0, count: totalBytes)
            zeroBuf.withUnsafeBytes { rawBuf in
                if let base = rawBuf.baseAddress {
                    tex.replace(
                        region: MTLRegionMake2D(0, 0, atlasWidth, height),
                        mipmapLevel: 0,
                        withBytes: base,
                        bytesPerRow: zeroRow.count
                    )
                }
            }
            texture = tex
            material.diffuse.contents = tex
        }

        func reset() {
            guard !entries.isEmpty || cursorX != pad || cursorY != pad else { return }
            entries.removeAll(keepingCapacity: true)
            insertedSpecs.removeAll(keepingCapacity: true)
            cursorX = pad
            cursorY = pad
            if let tex = texture {
                let zeroBuf = [UInt8](repeating: 0, count: atlasWidth * atlasHeight * 4)
                zeroBuf.withUnsafeBytes { rawBuf in
                    if let base = rawBuf.baseAddress {
                        tex.replace(
                            region: MTLRegionMake2D(0, 0, atlasWidth, atlasHeight),
                            mipmapLevel: 0,
                            withBytes: base,
                            bytesPerRow: atlasWidth * 4
                        )
                    }
                }
            } else {
                createTexture(height: atlasHeight)
            }
        }

        func entry(for key: String, hand: Hand, text: String) -> AtlasUVEntry? {
            if let existing = entries[key] {
                return existing
            }
            if texture == nil {
                createTexture(height: atlasHeight)
            }
            guard let uv = rasterizeAndUpload(hand: hand, text: text, allowGrow: true) else {
                return nil
            }
            entries[key] = uv
            insertedSpecs.append((key: key, hand: hand, text: text))
            return uv
        }

        private func growAndRepack() -> Bool {
            let nextHeight = atlasHeight * 2
            guard nextHeight <= 4096 else { return false }
            let saved = insertedSpecs
            entries.removeAll(keepingCapacity: true)
            createTexture(height: nextHeight)
            for item in saved {
                if let uv = rasterizeAndUpload(hand: item.hand, text: item.text, allowGrow: false) {
                    entries[item.key] = uv
                }
            }
            return true
        }

        private func rasterizeAndUpload(hand: Hand, text: String, allowGrow: Bool) -> AtlasUVEntry? {
            let isRight = hand == .right
            let heightPx = rowHeight
            let fontSize: CGFloat = text.count <= 1 ? 44 : (text.count <= 2 ? 36 : 30)
            let font = UIFont.systemFont(ofSize: fontSize, weight: .heavy)
            let attrs: [NSAttributedString.Key: Any] = [
                .font: font,
                .foregroundColor: isRight
                    ? UIColor(red: 0.996, green: 0.953, blue: 0.780, alpha: 1.0) // #fef3c7
                    : UIColor(red: 0.878, green: 0.949, blue: 0.996, alpha: 1.0), // #e0f2fe
            ]
            let textSize = (text as NSString).size(withAttributes: attrs)
            let widthPx = max(heightPx, min(280, Int(ceil(textSize.width + 32))))

            if cursorX + widthPx + pad > atlasWidth {
                cursorX = pad
                cursorY += rowHeight + pad
            }
            if cursorY + heightPx + pad > atlasHeight {
                guard allowGrow, growAndRepack() else { return nil }
                if cursorX + widthPx + pad > atlasWidth {
                    cursorX = pad
                    cursorY += rowHeight + pad
                }
                guard cursorY + heightPx + pad <= atlasHeight else { return nil }
            }

            let px = cursorX
            let py = cursorY
            cursorX += widthPx + pad

            let size = CGSize(width: widthPx, height: heightPx)
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1.0
            format.opaque = false
            format.preferredRange = .standard
            let renderer = UIGraphicsImageRenderer(size: size, format: format)
            let image = renderer.image { ctx in
                let cg = ctx.cgContext
                cg.clear(CGRect(origin: .zero, size: size))

                let insetRect = CGRect(origin: .zero, size: size).insetBy(dx: 5, dy: 5)
                let pillPath = UIBezierPath(roundedRect: insetRect, cornerRadius: insetRect.height * 0.5)

                let fillColor = isRight
                    ? UIColor(red: 28.0 / 255.0, green: 17.0 / 255.0, blue: 3.0 / 255.0, alpha: 0.88)
                    : UIColor(red: 4.0 / 255.0, green: 22.0 / 255.0, blue: 34.0 / 255.0, alpha: 0.88)
                fillColor.setFill()
                pillPath.fill()

                let strokeColor = isRight
                    ? UIColor(red: 253.0 / 255.0, green: 224.0 / 255.0, blue: 71.0 / 255.0, alpha: 0.94)
                    : UIColor(red: 125.0 / 255.0, green: 211.0 / 255.0, blue: 252.0 / 255.0, alpha: 0.94)
                strokeColor.setStroke()
                pillPath.lineWidth = 4.0
                pillPath.stroke()

                let textRect = CGRect(
                    x: (size.width - textSize.width) * 0.5,
                    y: (size.height - textSize.height) * 0.5 + 1.0,
                    width: textSize.width,
                    height: textSize.height
                )
                (text as NSString).draw(in: textRect, withAttributes: attrs)
            }

            if let tex = texture, let cgImage = image.cgImage {
                let bytesPerRow = widthPx * 4
                let needed = bytesPerRow * heightPx
                if pendingPixelScratch.count < needed {
                    pendingPixelScratch = [UInt8](repeating: 0, count: needed)
                }
                let colorSpace = CGColorSpaceCreateDeviceRGB()
                let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
                let drawn = pendingPixelScratch.withUnsafeMutableBytes { rawBuf -> Bool in
                    guard let base = rawBuf.baseAddress,
                          let ctx = CGContext(
                              data: base,
                              width: widthPx,
                              height: heightPx,
                              bitsPerComponent: 8,
                              bytesPerRow: bytesPerRow,
                              space: colorSpace,
                              bitmapInfo: bitmapInfo
                          )
                    else {
                        return false
                    }
                    ctx.clear(CGRect(x: 0, y: 0, width: widthPx, height: heightPx))
                    ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: widthPx, height: heightPx))
                    return true
                }
                if drawn {
                    pendingPixelScratch.withUnsafeBytes { rawBuf in
                        if let base = rawBuf.baseAddress {
                            tex.replace(
                                region: MTLRegionMake2D(px, py, widthPx, heightPx),
                                mipmapLevel: 0,
                                withBytes: base,
                                bytesPerRow: bytesPerRow
                            )
                        }
                    }
                }
            }

            let invW = 1.0 / Float(atlasWidth)
            let invH = 1.0 / Float(atlasHeight)
            return AtlasUVEntry(
                u0: (Float(px) + 0.5) * invW,
                u1: (Float(px + widthPx) - 0.5) * invW,
                v0: (Float(py) + 0.5) * invH,
                v1: (Float(py + heightPx) - 0.5) * invH,
                aspect: Float(widthPx) / Float(heightPx)
            )
        }
    }

    // MARK: - Scene Hierarchy & Shared Materials

    private let runwayNode = SCNNode()

    private let backdropMaterial = SCNMaterial()
    private let darkBackdropImage: UIImage
    private let lightBackdropImage: UIImage
    private let strikeRailMaterial = SCNMaterial()
    private let strikeHaloMaterial = SCNMaterial()
    private let sparkImage: UIImage
    private let tipImage: UIImage
    private let whitePixelImage: UIImage
    private let fingerBadgeAtlasImage: UIImage

    private let barMaterial = SCNMaterial()
    private let tipMaterial = SCNMaterial()
    private let gridMaterial = SCNMaterial()
    private let sparkMaterial = SCNMaterial()
    private let fingerBadgeMaterial = SCNMaterial()
    private let dynamicBadgeMaterial = SCNMaterial()

    private let batchedBarsNode = SCNNode()
    private let batchedTipsNode = SCNNode()
    private let batchedGridNode = SCNNode()
    private let batchedSparksNode = SCNNode()
    private let batchedFingerBadgesNode = SCNNode()
    private let batchedDynamicBadgesNode = SCNNode()

    private let unitBarTemplate: UnitBarTemplate
    private let barRing: DynamicMeshRing
    private let tipRing: DynamicMeshRing
    private let gridRing: DynamicMeshRing
    private let sparkRing: DynamicMeshRing
    private let fingerBadgeRing: DynamicMeshRing
    private let dynamicBadgeRing: DynamicMeshRing
    private let dynamicBadgeAtlas: DynamicBadgeAtlas

    // Scratch arrays reused across frames with zero steady-state allocations
    private struct PendingQuad {
        var cx: Float
        var cy: Float
        var cz: Float
        var halfW: Float
        var halfH: Float
        var u0: Float
        var u1: Float
        var v0: Float
        var v1: Float
        var alpha: Float
    }

    private struct PendingBar {
        var x: Float
        var baseY: Float
        var distFromStrike: Float
        var barWidth: Float
        var barHeight: Float
        var barLength: Float
        var handF: Float
        var vel: Float
        var isActiveF: Float
        var isBlack: Bool
    }

    private struct PendingTip {
        var x: Float
        var y: Float
        var z: Float
        var halfW: Float
        var halfD: Float
        var r: Float
        var g: Float
        var b: Float
        var a: Float
    }

    private struct PendingGridLine {
        var y: Float
        var z: Float
        var halfD: Float
        var r: Float
        var g: Float
        var b: Float
        var a: Float
    }

    private struct PendingSpark {
        var x: Float
        var y: Float
        var z: Float
        var halfW: Float
        var halfH: Float
        var r: Float
        var g: Float
        var b: Float
        var a: Float
    }

    private var pendingBars: [PendingBar] = []
    private var pendingTips: [PendingTip] = []
    private var pendingGridLines: [PendingGridLine] = []
    private var pendingSparks: [PendingSpark] = []
    private var pendingFingerBadges: [PendingQuad] = []
    private var pendingDynamicBadges: [PendingQuad] = []

    private var lastRailPulse: Float = -1
    private var lastHaloAlpha: Float = -1
    private var lastBarVisAlpha: Float = -1
    private(set) var isAnimatingFade: Bool = false

    // Chord symbol lookup & atlas context cache (recomputed only when song/mode changes)
    private var lastChordSongId: String = ""
    private var lastChordHandBoth: Bool?
    private var lastBadgeMode: NoteBadgeMode?
    private var lastSolfegeSystem: SolfegeSystem?
    private var songMaxNoteDuration: Double = 12.0
    private var chordLookup: ChordSymbolLookup = .empty
    private var activeChordsByNoteId: [String: ChordSymbolGroup] = [:]
    private var chordGapsByNoteId: [String: Double] = [:]

    private var pulsePhase: Float = 0
    private var currentOpacity: Float = 1.0
    private var isDarkTheme: Bool = true
    private var measureColorLin: SIMD3<Float> = darkMeasureLin
    private var beatColorLin: SIMD3<Float> = darkBeatLin

    override init() {
        let sparkImg = Self.createSparkImage()
        let tipImg = Self.createTipImage()
        let whiteImg = Self.createWhitePixelImage()
        let atlasImg = Self.createFingerBadgeAtlasImage()
        let darkBg = Self.createBackdropImage(isDark: true)
        let lightBg = Self.createBackdropImage(isDark: false)
        let template = Self.createUnitRibbonBarTemplate()

        self.sparkImage = sparkImg
        self.tipImage = tipImg
        self.whitePixelImage = whiteImg
        self.fingerBadgeAtlasImage = atlasImg
        self.darkBackdropImage = darkBg
        self.lightBackdropImage = lightBg
        self.unitBarTemplate = template

        let halfW = PianoStageMetrics.keyboardTotalWidth * 0.5 + 1.5
        let boundsMin = SCNVector3(-halfW, -0.5, -Self.runwayLength - 1.5)
        let boundsMax = SCNVector3(halfW, 2.5, 1.5)
        let device = MTLCreateSystemDefaultDevice()

        // Configure shared batched materials
        Self.configureBarMaterial(barMaterial, whitePixelImage: whiteImg)
        Self.configureTipMaterial(tipMaterial, tipImage: tipImg)
        Self.configureGridMaterial(gridMaterial)
        Self.configureSparkMaterial(sparkMaterial, sparkImage: sparkImg)
        Self.configureFingerBadgeMaterial(fingerBadgeMaterial, atlasImage: atlasImg)
        Self.configureDynamicBadgeMaterial(dynamicBadgeMaterial)

        let barBaseIndices = template.indices.map { UInt32($0) }
        let quadBaseIndices: [UInt32] = [0, 1, 2, 0, 2, 3]

        self.dynamicBadgeAtlas = DynamicBadgeAtlas(device: device, material: dynamicBadgeMaterial)
        self.barRing = DynamicMeshRing(
            device: device,
            material: barMaterial,
            initialItems: Self.initialBarCapacity,
            vertsPerItem: template.vertexCount,
            trisPerItem: template.triangleCount,
            baseIndices: barBaseIndices,
            floatStride: Self.barFloatsPerVertex,
            hasNormal: true,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )
        self.tipRing = DynamicMeshRing(
            device: device,
            material: tipMaterial,
            initialItems: Self.initialBarCapacity,
            vertsPerItem: 4,
            trisPerItem: 2,
            baseIndices: quadBaseIndices,
            floatStride: Self.quadFloatsPerVertex,
            hasNormal: false,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )
        self.gridRing = DynamicMeshRing(
            device: device,
            material: gridMaterial,
            initialItems: Self.initialGridCapacity,
            vertsPerItem: 4,
            trisPerItem: 2,
            baseIndices: quadBaseIndices,
            floatStride: Self.quadFloatsPerVertex,
            hasNormal: false,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )
        self.sparkRing = DynamicMeshRing(
            device: device,
            material: sparkMaterial,
            initialItems: Self.initialSparkCapacity,
            vertsPerItem: 4,
            trisPerItem: 2,
            baseIndices: quadBaseIndices,
            floatStride: Self.billboardFloatsPerVertex,
            hasNormal: true,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )
        self.fingerBadgeRing = DynamicMeshRing(
            device: device,
            material: fingerBadgeMaterial,
            initialItems: Self.initialFingerBadgeCapacity,
            vertsPerItem: 4,
            trisPerItem: 2,
            baseIndices: quadBaseIndices,
            floatStride: Self.billboardFloatsPerVertex,
            hasNormal: true,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )
        self.dynamicBadgeRing = DynamicMeshRing(
            device: device,
            material: dynamicBadgeMaterial,
            initialItems: Self.initialDynamicBadgeCapacity,
            vertsPerItem: 4,
            trisPerItem: 2,
            baseIndices: quadBaseIndices,
            floatStride: Self.billboardFloatsPerVertex,
            hasNormal: true,
            boundsMin: boundsMin,
            boundsMax: boundsMax
        )

        super.init()
        name = "WaterfallNotes3D"

        pendingBars.reserveCapacity(Self.initialBarCapacity)
        pendingTips.reserveCapacity(Self.initialBarCapacity)
        pendingGridLines.reserveCapacity(Self.initialGridCapacity)
        pendingSparks.reserveCapacity(Self.initialSparkCapacity)
        pendingFingerBadges.reserveCapacity(Self.initialFingerBadgeCapacity)
        pendingDynamicBadges.reserveCapacity(Self.initialDynamicBadgeCapacity)

        runwayNode.name = "WaterfallRunway"
        runwayNode.simdPosition = SIMD3<Float>(0, 0.43, PianoStageMetrics.keyBackZ - 0.03)
        runwayNode.eulerAngles = SCNVector3(Self.runwayTiltX, 0, 0)
        addChildNode(runwayNode)

        buildBackdrop()
        buildBatchedNodes(boundsMin: boundsMin, boundsMax: boundsMax)
        buildStrikeLine()
        setTheme(isDark: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    // MARK: - Theme Sync

    func setTheme(isDark: Bool) {
        isDarkTheme = isDark
        backdropMaterial.diffuse.contents = isDark ? darkBackdropImage : lightBackdropImage

        let horizonLin = isDark ? Self.darkHorizonLin : Self.lightHorizonLin
        barMaterial.setValue(
            NSValue(scnVector3: SCNVector3(horizonLin.x, horizonLin.y, horizonLin.z)),
            forKey: "pvHorizonCol"
        )
        barMaterial.setValue(
            NSNumber(value: Float(isDark ? 1.15 : 1.08)),
            forKey: "pvExposure"
        )

        if isDark {
            measureColorLin = Self.darkMeasureLin
            beatColorLin = Self.darkBeatLin
            strikeRailMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0) // #fde68a
            strikeRailMaterial.blendMode = .add
            strikeHaloMaterial.blendMode = .add
        } else {
            measureColorLin = Self.lightMeasureLin
            beatColorLin = Self.lightBeatLin
            strikeRailMaterial.diffuse.contents = UIColor(red: 0.851, green: 0.467, blue: 0.024, alpha: 1.0) // #d97706
            strikeRailMaterial.blendMode = .alpha
            strikeHaloMaterial.blendMode = .alpha
        }

        let effectBlend: SCNBlendMode = isDark ? .add : .alpha
        tipMaterial.blendMode = effectBlend
        sparkMaterial.blendMode = effectBlend
    }

    // MARK: - Frame Update (Zero Allocations on Steady-State Playback)

    var currentSongId: String { lastChordSongId }

    func update(
        dt: Float,
        currentBeat: Double,
        isPlaying: Bool,
        song: SongDefinition,
        notes: [NoteEvent],
        activeNotes: [NoteEvent],
        settings: VisualizerSettings
    ) {
        let targetVisible = settings.mode == .waterfall
        let targetOpacity: Float = targetVisible ? 1.0 : 0.0
        let fadeRate = 1.0 - exp(-dt / 0.14)
        currentOpacity += (targetOpacity - currentOpacity) * fadeRate
        if abs(targetOpacity - currentOpacity) <= 0.002 {
            currentOpacity = targetOpacity
        }
        isAnimatingFade = abs(targetOpacity - currentOpacity) > 0.002
        if currentOpacity < 0.015 && !targetVisible {
            if !isHidden {
                isHidden = true
            }
            if !batchedBarsNode.isHidden {
                batchedBarsNode.isHidden = true
            }
            if !batchedTipsNode.isHidden {
                batchedTipsNode.isHidden = true
            }
            if !batchedGridNode.isHidden {
                batchedGridNode.isHidden = true
            }
            if !batchedSparksNode.isHidden {
                batchedSparksNode.isHidden = true
            }
            if !batchedFingerBadgesNode.isHidden {
                batchedFingerBadgesNode.isHidden = true
            }
            if !batchedDynamicBadgesNode.isHidden {
                batchedDynamicBadgesNode.isHidden = true
            }
            isAnimatingFade = false
            return
        }
        if isHidden {
            isHidden = false
        }
        opacity = CGFloat(currentOpacity)

        if abs(currentOpacity - lastBarVisAlpha) > 0.002 {
            lastBarVisAlpha = currentOpacity
            barMaterial.setValue(NSNumber(value: currentOpacity), forKey: "pvVisAlpha")
        }

        if isPlaying {
            pulsePhase += dt * 7.5
        }

        // Rebuild chord lookup & max note duration only on song or hand-mode context change
        let isBothHands = settings.handMode == .both
        let songChanged = song.id != lastChordSongId
        if songChanged {
            lastChordSongId = song.id
            lastChordHandBoth = nil
            var maxDur = 12.0
            for note in notes where note.durationBeats > maxDur {
                maxDur = note.durationBeats
            }
            songMaxNoteDuration = maxDur + 0.5
            chordLookup = ChordSymbolDetector.buildLookup(
                notes: notes,
                keySignature: song.meta.keySignature,
                pedalEvents: song.pedalEvents
            )
        }
        if songChanged || lastBadgeMode != settings.noteBadgeMode || lastSolfegeSystem != settings.solfegeSystem {
            lastBadgeMode = settings.noteBadgeMode
            lastSolfegeSystem = settings.solfegeSystem
            dynamicBadgeAtlas.reset()
        }
        if lastChordHandBoth != isBothHands {
            lastChordHandBoth = isBothHands
            syncActiveChords(notes: notes, isBothHands: isBothHands)
        }

        let speedScale = max(0.4, min(3.0, Float(settings.waterfallSpeed)))
        let speedUnit = Self.baseSpeedUnit * speedScale
        let maxLookaheadBeats = Double(Self.runwayLength / speedUnit)
        let lookaheadEnd = currentBeat + maxLookaheadBeats

        // 1. Dynamic strike rail pulse (halo boosted slightly on dark stage to match bloom removal)
        let activeCount = Float(min(10, activeNotes.count))
        let railBase: Float = isDarkTheme ? 0.74 : 0.82
        let railPulse = min(1.0, railBase + 0.06 * sin(pulsePhase * 0.5) + min(0.20, activeCount * 0.03))
        if abs(railPulse - lastRailPulse) > 0.006 {
            lastRailPulse = railPulse
            strikeRailMaterial.transparency = CGFloat(railPulse)
        }
        let haloAlpha = min(0.54, (isDarkTheme ? 0.28 : 0.22) + activeCount * 0.036)
        if abs(haloAlpha - lastHaloAlpha) > 0.006 {
            lastHaloAlpha = haloAlpha
            strikeHaloMaterial.transparency = CGFloat(haloAlpha)
        }

        // 2. Gather and batch scrolling measure & beat horizontal guide lines
        updateGridLines(currentBeat: currentBeat, speedUnit: speedUnit, songMeta: song.meta)

        // 3. O(log N) binary search for first potentially visible note (covers full max note duration)
        let firstIdx = firstIndexWhereStartAtLeast(notes: notes, targetBeat: currentBeat - songMaxNoteDuration)

        pendingBars.removeAll(keepingCapacity: true)
        pendingTips.removeAll(keepingCapacity: true)
        pendingFingerBadges.removeAll(keepingCapacity: true)
        pendingDynamicBadges.removeAll(keepingCapacity: true)

        let showBadges = settings.noteBadgeMode != .none
        let isFingerBadgeMode = settings.noteBadgeMode == .finger
        let preferFlats = song.meta.keySignature.sharps < 0
        let movableRoot = settings.solfegeSystem == .movable
            ? PianoStageMetrics.movableRootPc(for: song.meta.keySignature)
            : 0

        let count = notes.count
        var idx = firstIdx
        while idx < count {
            let note = notes[idx]
            idx += 1

            let startBeat = note.startBeat
            if startBeat > lookaheadEnd {
                break
            }
            let endBeat = startBeat + max(0.05, note.durationBeats)
            if endBeat <= currentBeat {
                continue
            }
            if settings.handMode == .left && note.hand != .left { continue }
            if settings.handMode == .right && note.hand != .right { continue }
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }

            let spec = PianoStageMetrics.keySpec(for: note.midi)
            let isActive = startBeat <= currentBeat && endBeat > currentBeat
            let vel = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(note.velocity) : 0.72

            let visibleStartBeat = max(currentBeat, startBeat)
            let visibleEndBeat = min(lookaheadEnd, endBeat)
            let distFromStrike = Float((visibleStartBeat - currentBeat) * Double(speedUnit))
            if distFromStrike >= Self.runwayLength {
                continue
            }
            let rawLength = Float((visibleEndBeat - visibleStartBeat) * Double(speedUnit))
            let gap: Float = endBeat <= lookaheadEnd ? min(0.06, rawLength * 0.16) : 0.0
            let barLength = max(0.06, rawLength - gap)
            let barWidth = spec.width * (spec.isBlack ? 0.88 : 0.86)
            let barHeight = (spec.isBlack ? 0.11 : 0.095) + (settings.showDynamics ? vel * 0.048 : 0.025)
            let baseY: Float = spec.isBlack ? 0.05 : 0.015

            let horizonFade = distFromStrike > (Self.runwayLength - 2.2)
                ? max(0.0, (Self.runwayLength - distFromStrike) / 2.2)
                : 1.0
            let isRight = note.hand == .right
            let handF: Float = isRight ? 1.0 : 0.0

            pendingBars.append(PendingBar(
                x: spec.x,
                baseY: baseY,
                distFromStrike: distFromStrike,
                barWidth: barWidth,
                barHeight: barHeight,
                barLength: barLength,
                handF: handF,
                vel: vel,
                isActiveF: isActive ? 1.0 : 0.0,
                isBlack: spec.isBlack
            ))

            // Independent glowing leading-edge tip strip (culled beyond horizonFade <= 0.22)
            if horizonFade > 0.22 {
                let tipOpacity = (isActive ? 1.0 : (0.52 + vel * 0.28)) * horizonFade
                if tipOpacity > 0.025 {
                    let tipLength = min(0.11, barLength * 0.92)
                    let tipCenterZ = -distFromStrike - min(0.06, barLength * 0.5)
                    let baseTipColor = isRight ? Self.rhBrightLin : Self.lhBrightLin
                    let tipColor = isDarkTheme ? simd_mix(baseTipColor, SIMD3<Float>(repeating: 1.0), SIMD3<Float>(repeating: isActive ? 0.48 : 0.24)) : baseTipColor
                    pendingTips.append(PendingTip(
                        x: spec.x,
                        y: baseY + barHeight + 0.008,
                        z: tipCenterZ,
                        halfW: barWidth * 0.827 * 0.5,
                        halfD: tipLength * 0.5,
                        r: tipColor.x,
                        g: tipColor.y,
                        b: tipColor.z,
                        a: tipOpacity
                    ))
                }
            }

            // Finger badges and dynamic chord/solfege/note/jianpu badges both batch into single-draw-call atlases with no cap
            if showBadges {
                let pinActiveOnWaterfall = isActive && !settings.showHands
                if isFingerBadgeMode {
                    if distFromStrike < Self.runwayLength - 1.5
                        && horizonFade > 0.35
                        && (pinActiveOnWaterfall || distFromStrike >= 0.08)
                    {
                        let badgeAlpha = pinActiveOnWaterfall ? 0.96 : (horizonFade * 0.94)
                        if badgeAlpha > 0.02 {
                            let fingerIdx = max(0, min(4, note.finger - 1))
                            let row = isRight ? 1 : 0
                            let u0 = Float(fingerIdx) / Float(Self.atlasCols)
                            let u1 = Float(fingerIdx + 1) / Float(Self.atlasCols)
                            let v0 = Float(row) / Float(Self.atlasRows)
                            let v1 = Float(row + 1) / Float(Self.atlasRows)
                            let badgeH: Float = (pinActiveOnWaterfall ? 0.195 : 0.165) * 0.91
                            let halfSize: Float = badgeH * 0.5
                            pendingFingerBadges.append(PendingQuad(
                                cx: spec.x,
                                cy: baseY + barHeight + (pinActiveOnWaterfall ? 0.14 : 0.115),
                                cz: pinActiveOnWaterfall ? -0.18 : -(distFromStrike + 0.16),
                                halfW: halfSize,
                                halfH: halfSize,
                                u0: u0,
                                u1: u1,
                                v0: v0,
                                v1: v1,
                                alpha: badgeAlpha
                            ))
                        }
                    }
                } else {
                    let chord = activeChordsByNoteId[note.id]
                    let badgeText: String
                    let cacheKey: String
                    if let chordGroup = chord {
                        if note.id == chordGroup.anchorId {
                            badgeText = chordGroup.symbol
                            cacheKey = (isRight ? "R|" : "L|") + badgeText
                        } else {
                            badgeText = ""
                            cacheKey = ""
                        }
                    } else {
                        badgeText = formatBadgeText(
                            note: note,
                            mode: settings.noteBadgeMode,
                            preferFlats: preferFlats,
                            rootPc: movableRoot
                        )
                        cacheKey = badgeText.isEmpty ? "" : ((isRight ? "R|" : "L|") + badgeText)
                    }

                    if !badgeText.isEmpty {
                        let pinDynamic = isActive && !settings.showHands && chord == nil
                        if distFromStrike < Self.runwayLength - 1.5
                            && horizonFade > 0.35
                            && (pinDynamic || distFromStrike >= 0.08)
                        {
                            let badgeAlpha = pinDynamic ? 0.96 : (horizonFade * 0.94)
                            if badgeAlpha > 0.02,
                               let badgeEntry = dynamicBadgeAtlas.entry(for: cacheKey, hand: note.hand, text: badgeText)
                            {
                                let badgeH: Float
                                if chord != nil {
                                    let gapBeats = chordGapsByNoteId[note.id] ?? Double.infinity
                                    let maxByGap = gapBeats.isFinite ? Float(gapBeats) * speedUnit * 0.75 : Self.chordBadgeHeight
                                    badgeH = max(Self.minChordHeight, min(Self.chordBadgeHeight, maxByGap)) * 0.91
                                } else {
                                    badgeH = (pinDynamic ? 0.195 : 0.165) * 0.91
                                }
                                pendingDynamicBadges.append(PendingQuad(
                                    cx: chord?.centerX ?? spec.x,
                                    cy: baseY + barHeight + (pinDynamic ? 0.14 : 0.115),
                                    cz: pinDynamic ? -0.18 : -(distFromStrike + 0.16),
                                    halfW: badgeH * badgeEntry.aspect * 0.5,
                                    halfH: badgeH * 0.5,
                                    u0: badgeEntry.u0,
                                    u1: badgeEntry.u1,
                                    v0: badgeEntry.v0,
                                    v1: badgeEntry.v1,
                                    alpha: badgeAlpha
                                ))
                            }
                        }
                    }
                }
            }
        }

        // Commit batched note bars (1 draw call, pre-normalized normals — zero per-vertex sqrt/div)
        let vPerBar = unitBarTemplate.vertexCount
        let runwayLen = Self.runwayLength
        let packedVerts = unitBarTemplate.packedVertices
        barRing.writeAndCommit(node: batchedBarsNode, itemCount: pendingBars.count) { outPtr in
            var ptr = outPtr
            packedVerts.withUnsafeBufferPointer { vBuf in
                guard let vBase = vBuf.baseAddress else { return }
                for bar in pendingBars {
                    let bx = bar.x
                    let by = bar.baseY
                    let bDist = bar.distFromStrike
                    let bw = bar.barWidth
                    let bh = bar.barHeight
                    let bl = bar.barLength
                    let hFront = (runwayLen - bDist) * (1.0 / 2.2)
                    let hBack = (runwayLen - (bDist + bl)) * (1.0 / 2.2)
                    let handF = bar.handF
                    let vel = bar.vel
                    let activeF = bar.isActiveF
                    let isBlack = bar.isBlack
                    for vi in 0..<vPerBar {
                        let tv = vBase[vi]
                        ptr[0] = bx + tv.px * bw
                        ptr[1] = by + tv.py * bh
                        ptr[2] = -bDist + tv.pz * bl
                        if isBlack {
                            ptr[3] = tv.nxB
                            ptr[4] = tv.nyB
                            ptr[5] = tv.nzB
                        } else {
                            ptr[3] = tv.nxW
                            ptr[4] = tv.nyW
                            ptr[5] = tv.nzW
                        }
                        ptr[6] = tv.u
                        ptr[7] = tv.v
                        ptr[8] = handF
                        ptr[9] = vel
                        ptr[10] = activeF
                        ptr[11] = tv.v == 0.0 ? hFront : hBack
                        ptr += 12
                    }
                }
            }
        }

        // Commit batched leading tip strips (1 draw call)
        tipRing.writeAndCommit(node: batchedTipsNode, itemCount: pendingTips.count) { outPtr in
            var ptr = outPtr
            for tip in pendingTips {
                let x0 = tip.x - tip.halfW
                let x1 = tip.x + tip.halfW
                let zFront = tip.z + tip.halfD
                let zBack = tip.z - tip.halfD
                ptr = Self.writeXZQuad(ptr, x0: x0, x1: x1, y: tip.y, zFront: zFront, zBack: zBack, r: tip.r, g: tip.g, b: tip.b, a: tip.a)
            }
        }

        // Commit batched finger badges from shared atlas (1 draw call)
        fingerBadgeRing.writeAndCommit(node: batchedFingerBadgesNode, itemCount: pendingFingerBadges.count) { outPtr in
            var ptr = outPtr
            for q in pendingFingerBadges {
                ptr = Self.writeBillboardQuad(
                    ptr,
                    cx: q.cx, cy: q.cy, cz: q.cz,
                    halfW: q.halfW, halfH: q.halfH,
                    u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1,
                    r: 1.0, g: 1.0, b: 1.0, a: q.alpha
                )
            }
        }

        // Commit batched dynamic chord/solfege/note/jianpu badges from shared atlas (1 draw call)
        dynamicBadgeRing.writeAndCommit(node: batchedDynamicBadgesNode, itemCount: pendingDynamicBadges.count) { outPtr in
            var ptr = outPtr
            for q in pendingDynamicBadges {
                ptr = Self.writeBillboardQuad(
                    ptr,
                    cx: q.cx, cy: q.cy, cz: q.cz,
                    halfW: q.halfW, halfH: q.halfH,
                    u0: q.u0, u1: q.u1, v0: q.v0, v1: q.v1,
                    r: 1.0, g: 1.0, b: 1.0, a: q.alpha
                )
            }
        }

        // 4. Gather & batch luminous impact sparks at the exact strike rail (z = 0.02)
        pendingSparks.removeAll(keepingCapacity: true)
        for note in activeNotes {
            if settings.handMode == .left && note.hand != .left { continue }
            if settings.handMode == .right && note.hand != .right { continue }
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }

            let spec = PianoStageMetrics.keySpec(for: note.midi)
            let vel = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(note.velocity) : 0.72
            let baseY: Float = spec.isBlack ? 0.05 : 0.015
            let pulse = 0.88 + sin(pulsePhase + Float(note.midi)) * 0.12
            let size = (0.48 + vel * 0.48) * pulse
            let baseSparkColor = note.hand == .right ? Self.rhBrightLin : Self.lhBrightLin
            let sparkColor = isDarkTheme ? simd_mix(baseSparkColor, SIMD3<Float>(repeating: 1.0), SIMD3<Float>(repeating: 0.42)) : baseSparkColor
            pendingSparks.append(PendingSpark(
                x: spec.x,
                y: baseY + 0.08,
                z: 0.02,
                halfW: size * 0.5,
                halfH: size * 0.36,
                r: sparkColor.x,
                g: sparkColor.y,
                b: sparkColor.z,
                a: min(1.0, 0.62 + vel * 0.42)
            ))
        }

        sparkRing.writeAndCommit(node: batchedSparksNode, itemCount: pendingSparks.count) { outPtr in
            var ptr = outPtr
            for s in pendingSparks {
                ptr = Self.writeBillboardQuad(
                    ptr,
                    cx: s.x, cy: s.y, cz: s.z,
                    halfW: s.halfW, halfH: s.halfH,
                    u0: 0.0, u1: 1.0, v0: 0.0, v1: 1.0,
                    r: s.r, g: s.g, b: s.b, a: s.a
                )
            }
        }
    }

    // MARK: - Chord Sync

    private func syncActiveChords(notes: [NoteEvent], isBothHands: Bool) {
        activeChordsByNoteId = isBothHands ? chordLookup.byNoteId : chordLookup.singleHandByNoteId
        var gaps: [String: Double] = [:]
        var prevLeft: ChordSymbolGroup?
        var prevRight: ChordSymbolGroup?
        let overlapWidth: Float = Self.chordBadgeHeight * (360.0 / 128.0)

        for note in notes {
            guard let chord = activeChordsByNoteId[note.id], chord.anchorId == note.id else { continue }
            let prior = note.hand == .left ? prevLeft : prevRight
            if let priorChord = prior, abs(chord.centerX - priorChord.centerX) < overlapWidth {
                let delta = max(0.05, chord.startBeat - priorChord.startBeat)
                gaps[note.id] = delta
                let priorExisting = gaps[priorChord.anchorId] ?? Double.infinity
                gaps[priorChord.anchorId] = min(priorExisting, delta)
            }
            if note.hand == .left {
                prevLeft = chord
            } else {
                prevRight = chord
            }
        }
        chordGapsByNoteId = gaps
    }

    // MARK: - Batched Grid Lines

    private func updateGridLines(currentBeat: Double, speedUnit: Float, songMeta: SongCatalogEntry) {
        let beatsPerMeasure = max(
            1.0,
            Double(songMeta.timeSignature.numerator) * (4.0 / Double(max(1, songMeta.timeSignature.denominator)))
        )
        let pickup = max(0.0, songMeta.pickupBeats ?? 0.0)
        let beatStep = songMeta.timeSignature.denominator == 8 ? 0.5 : 1.0
        let maxLookahead = Double(Self.runwayLength / speedUnit)
        let endBeat = min(songMeta.totalBeats + 1.0, currentBeat + maxLookahead)

        let measureAlphaBase: Float = isDarkTheme ? 0.28 : 0.58
        let beatAlphaBase: Float = isDarkTheme ? 0.12 : 0.65

        pendingGridLines.removeAll(keepingCapacity: true)

        var step = Int(ceil((currentBeat - pickup) / beatStep))
        var beatIters = 0
        while beatIters < Self.maxGridSafetyIterations {
            let sBeat = pickup + Double(step) * beatStep
            step += 1
            beatIters += 1
            if sBeat < currentBeat - 0.01 { continue }
            if sBeat > endBeat { break }
            let rel = sBeat - pickup
            if rel >= 0 && abs(rel - (rel / beatsPerMeasure).rounded() * beatsPerMeasure) < 0.01 {
                continue
            }
            let dist = Float((sBeat - currentBeat) * Double(speedUnit))
            if dist <= Self.runwayLength {
                let fade = min(1.0, max(0.0, (Self.runwayLength - dist) / 2.2))
                let lineAlpha = beatAlphaBase * fade
                if lineAlpha > 0.005 {
                    pendingGridLines.append(PendingGridLine(
                        y: 0.002,
                        z: -dist,
                        halfD: 0.007,
                        r: beatColorLin.x,
                        g: beatColorLin.y,
                        b: beatColorLin.z,
                        a: lineAlpha
                    ))
                }
            }
        }

        var m = max(0, Int(floor((currentBeat - pickup) / beatsPerMeasure)))
        var measureIters = 0
        while measureIters < Self.maxGridSafetyIterations {
            let mBeat = pickup + Double(m) * beatsPerMeasure
            m += 1
            measureIters += 1
            if mBeat < currentBeat - 0.01 { continue }
            if mBeat > endBeat { break }
            let dist = Float((mBeat - currentBeat) * Double(speedUnit))
            if dist <= Self.runwayLength {
                let fade = min(1.0, max(0.0, (Self.runwayLength - dist) / 2.2))
                let lineAlpha = measureAlphaBase * fade
                if lineAlpha > 0.005 {
                    pendingGridLines.append(PendingGridLine(
                        y: 0.004,
                        z: -dist,
                        halfD: 0.016,
                        r: measureColorLin.x,
                        g: measureColorLin.y,
                        b: measureColorLin.z,
                        a: lineAlpha
                    ))
                }
            }
        }

        let halfLineW = (PianoStageMetrics.keyboardTotalWidth + 0.10) * 0.5
        gridRing.writeAndCommit(node: batchedGridNode, itemCount: pendingGridLines.count) { outPtr in
            var ptr = outPtr
            for line in pendingGridLines {
                ptr = Self.writeXZQuad(
                    ptr,
                    x0: -halfLineW,
                    x1: halfLineW,
                    y: line.y,
                    zFront: line.z + line.halfD,
                    zBack: line.z - line.halfD,
                    r: line.r,
                    g: line.g,
                    b: line.b,
                    a: line.a
                )
            }
        }
    }

    // MARK: - Vertex Writers

    private static func writeXZQuad(
        _ ptr: UnsafeMutablePointer<Float>,
        x0: Float,
        x1: Float,
        y: Float,
        zFront: Float,
        zBack: Float,
        r: Float,
        g: Float,
        b: Float,
        a: Float
    ) -> UnsafeMutablePointer<Float> {
        // CCW looking down from +Y: v0(BL) -> v1(BR) -> v2(TR) -> v3(TL)
        ptr[0] = x0; ptr[1] = y; ptr[2] = zFront; ptr[3] = 0.0; ptr[4] = 0.0; ptr[5] = r; ptr[6] = g; ptr[7] = b; ptr[8] = a
        ptr[9] = x1; ptr[10] = y; ptr[11] = zFront; ptr[12] = 1.0; ptr[13] = 0.0; ptr[14] = r; ptr[15] = g; ptr[16] = b; ptr[17] = a
        ptr[18] = x1; ptr[19] = y; ptr[20] = zBack; ptr[21] = 1.0; ptr[22] = 1.0; ptr[23] = r; ptr[24] = g; ptr[25] = b; ptr[26] = a
        ptr[27] = x0; ptr[28] = y; ptr[29] = zBack; ptr[30] = 0.0; ptr[31] = 1.0; ptr[32] = r; ptr[33] = g; ptr[34] = b; ptr[35] = a
        return ptr + 36
    }

    private static func writeBillboardQuad(
        _ ptr: UnsafeMutablePointer<Float>,
        cx: Float,
        cy: Float,
        cz: Float,
        halfW: Float,
        halfH: Float,
        u0: Float,
        u1: Float,
        v0: Float,
        v1: Float,
        r: Float,
        g: Float,
        b: Float,
        a: Float
    ) -> UnsafeMutablePointer<Float> {
        // CCW facing viewer (+Z in view space): BL -> BR -> TR -> TL
        // Note: UIKit/Metal image origin is top-left (v0 = top, v1 = bottom).
        ptr[0] = cx; ptr[1] = cy; ptr[2] = cz; ptr[3] = -halfW; ptr[4] = -halfH; ptr[5] = 0.0; ptr[6] = u0; ptr[7] = v1; ptr[8] = r; ptr[9] = g; ptr[10] = b; ptr[11] = a
        ptr[12] = cx; ptr[13] = cy; ptr[14] = cz; ptr[15] = halfW; ptr[16] = -halfH; ptr[17] = 0.0; ptr[18] = u1; ptr[19] = v1; ptr[20] = r; ptr[21] = g; ptr[22] = b; ptr[23] = a
        ptr[24] = cx; ptr[25] = cy; ptr[26] = cz; ptr[27] = halfW; ptr[28] = halfH; ptr[29] = 0.0; ptr[30] = u1; ptr[31] = v0; ptr[32] = r; ptr[33] = g; ptr[34] = b; ptr[35] = a
        ptr[36] = cx; ptr[37] = cy; ptr[38] = cz; ptr[39] = -halfW; ptr[40] = halfH; ptr[41] = 0.0; ptr[42] = u0; ptr[43] = v0; ptr[44] = r; ptr[45] = g; ptr[46] = b; ptr[47] = a
        return ptr + 48
    }

    // MARK: - Binary Search & Badge Formatting

    private func firstIndexWhereStartAtLeast(notes: [NoteEvent], targetBeat: Double) -> Int {
        var lo = 0
        var hi = notes.count
        while lo < hi {
            let mid = (lo + hi) >> 1
            if notes[mid].startBeat < targetBeat {
                lo = mid + 1
            } else {
                hi = mid
            }
        }
        return lo
    }

    private func formatBadgeText(
        note: NoteEvent,
        mode: NoteBadgeMode,
        preferFlats: Bool,
        rootPc: Int
    ) -> String {
        switch mode {
        case .finger:
            let clamped = max(1, min(5, note.finger))
            return "\(clamped)"
        case .solfege:
            return PianoStageMetrics.solfegeLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
        case .note:
            return PianoStageMetrics.noteLabel(note.midi, preferFlats: preferFlats)
        case .jianpu:
            return PianoStageMetrics.jianpuLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
        case .none:
            return ""
        }
    }

    // MARK: - Material Configuration

    private static func configureBarMaterial(_ mat: SCNMaterial, whitePixelImage: UIImage) {
        mat.lightingModel = .constant
        mat.diffuse.contents = whitePixelImage
        mat.writesToDepthBuffer = true
        mat.readsFromDepthBuffer = true
        mat.blendMode = .alpha
        mat.shaderModifiers = [
            .geometry: barGeometryModifier,
            .fragment: barFragmentModifier,
        ]
        mat.setValue(NSValue(scnVector3: SCNVector3(rhBaseLin.x, rhBaseLin.y, rhBaseLin.z)), forKey: "pvRhBaseCol")
        mat.setValue(NSValue(scnVector3: SCNVector3(rhBrightLin.x, rhBrightLin.y, rhBrightLin.z)), forKey: "pvRhBrightCol")
        mat.setValue(NSValue(scnVector3: SCNVector3(lhBaseLin.x, lhBaseLin.y, lhBaseLin.z)), forKey: "pvLhBaseCol")
        mat.setValue(NSValue(scnVector3: SCNVector3(lhBrightLin.x, lhBrightLin.y, lhBrightLin.z)), forKey: "pvLhBrightCol")
        mat.setValue(NSValue(scnVector3: SCNVector3(darkHorizonLin.x, darkHorizonLin.y, darkHorizonLin.z)), forKey: "pvHorizonCol")
        mat.setValue(NSNumber(value: Float(1.0)), forKey: "pvVisAlpha")
        mat.setValue(NSNumber(value: Float(1.15)), forKey: "pvExposure")
    }

    private static func configureTipMaterial(_ mat: SCNMaterial, tipImage: UIImage) {
        mat.lightingModel = .constant
        mat.diffuse.contents = tipImage
        mat.blendMode = .add
        mat.writesToDepthBuffer = false
        mat.readsFromDepthBuffer = true
        mat.isDoubleSided = false
        mat.shaderModifiers = [
            .geometry: quadColorGeometryModifier,
            .fragment: maskTintFragmentModifier,
        ]
    }

    private static func configureGridMaterial(_ mat: SCNMaterial) {
        mat.lightingModel = .constant
        mat.diffuse.contents = UIColor.white
        mat.blendMode = .alpha
        mat.writesToDepthBuffer = false
        mat.readsFromDepthBuffer = true
        mat.isDoubleSided = false
        mat.shaderModifiers = [
            .geometry: quadColorGeometryModifier,
            .fragment: gridFragmentModifier,
        ]
    }

    private static func configureSparkMaterial(_ mat: SCNMaterial, sparkImage: UIImage) {
        mat.lightingModel = .constant
        mat.diffuse.contents = sparkImage
        mat.blendMode = .add
        mat.writesToDepthBuffer = false
        mat.isDoubleSided = false
        mat.shaderModifiers = [
            .geometry: billboardGeometryModifier,
            .fragment: maskTintFragmentModifier,
        ]
    }

    private static func configureFingerBadgeMaterial(_ mat: SCNMaterial, atlasImage: UIImage) {
        mat.lightingModel = .constant
        mat.diffuse.contents = atlasImage
        mat.blendMode = .alpha
        mat.writesToDepthBuffer = false
        mat.readsFromDepthBuffer = true
        mat.isDoubleSided = false
        mat.shaderModifiers = [
            .geometry: billboardGeometryModifier,
            .fragment: atlasBadgeFragmentModifier,
        ]
    }

    private static func configureDynamicBadgeMaterial(_ mat: SCNMaterial) {
        mat.lightingModel = .constant
        mat.blendMode = .alpha
        mat.writesToDepthBuffer = false
        mat.readsFromDepthBuffer = true
        mat.isDoubleSided = false
        mat.diffuse.wrapS = .clamp
        mat.diffuse.wrapT = .clamp
        mat.diffuse.minificationFilter = .linear
        mat.diffuse.magnificationFilter = .linear
        mat.shaderModifiers = [
            .geometry: billboardGeometryModifier,
            .fragment: atlasBadgeFragmentModifier,
        ]
    }

    // MARK: - Scene Hierarchy Construction

    private func buildBackdrop() {
        let runwayW = CGFloat(PianoStageMetrics.keyboardTotalWidth + 0.30)
        let plane = SCNPlane(width: runwayW, height: CGFloat(Self.runwayLength))
        backdropMaterial.lightingModel = .constant
        backdropMaterial.diffuse.contents = darkBackdropImage
        backdropMaterial.isDoubleSided = true
        backdropMaterial.blendMode = .replace
        backdropMaterial.writesToDepthBuffer = true
        plane.materials = [backdropMaterial]

        let node = SCNNode(geometry: plane)
        node.name = "WaterfallBackdrop"
        node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
        node.simdPosition = SIMD3<Float>(0, -0.02, -Self.runwayLength * 0.5)
        node.renderingOrder = 0
        runwayNode.addChildNode(node)
    }

    private func buildBatchedNodes(boundsMin: SCNVector3, boundsMax: SCNVector3) {
        batchedGridNode.name = "WaterfallGridBatch"
        batchedGridNode.isHidden = true
        batchedGridNode.castsShadow = false
        batchedGridNode.renderingOrder = 1
        batchedGridNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedGridNode)

        batchedBarsNode.name = "WaterfallBarsBatch"
        batchedBarsNode.isHidden = true
        batchedBarsNode.castsShadow = false
        batchedBarsNode.renderingOrder = 1
        batchedBarsNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedBarsNode)

        batchedTipsNode.name = "WaterfallTipsBatch"
        batchedTipsNode.isHidden = true
        batchedTipsNode.castsShadow = false
        batchedTipsNode.renderingOrder = 4
        batchedTipsNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedTipsNode)

        batchedFingerBadgesNode.name = "WaterfallFingerBadgesBatch"
        batchedFingerBadgesNode.isHidden = true
        batchedFingerBadgesNode.castsShadow = false
        batchedFingerBadgesNode.renderingOrder = 6
        batchedFingerBadgesNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedFingerBadgesNode)

        batchedDynamicBadgesNode.name = "WaterfallDynamicBadgesBatch"
        batchedDynamicBadgesNode.isHidden = true
        batchedDynamicBadgesNode.castsShadow = false
        batchedDynamicBadgesNode.renderingOrder = 6
        batchedDynamicBadgesNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedDynamicBadgesNode)

        batchedSparksNode.name = "WaterfallSparksBatch"
        batchedSparksNode.isHidden = true
        batchedSparksNode.castsShadow = false
        batchedSparksNode.renderingOrder = 7
        batchedSparksNode.boundingBox = (min: boundsMin, max: boundsMax)
        runwayNode.addChildNode(batchedSparksNode)
    }

    private func buildStrikeLine() {
        let totalW = CGFloat(PianoStageMetrics.keyboardTotalWidth)
        let railGeo = SCNBox(width: totalW + 0.12, height: 0.022, length: 0.036, chamferRadius: 0.005)
        strikeRailMaterial.lightingModel = .constant
        strikeRailMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0)
        strikeRailMaterial.blendMode = .add
        strikeRailMaterial.writesToDepthBuffer = false
        strikeRailMaterial.transparency = 0.72
        railGeo.materials = [strikeRailMaterial]

        let railNode = SCNNode(geometry: railGeo)
        railNode.simdPosition = SIMD3<Float>(0, 0.020, 0.0)
        railNode.renderingOrder = 3
        runwayNode.addChildNode(railNode)

        let haloGeo = SCNPlane(width: totalW + 0.25, height: 0.24)
        strikeHaloMaterial.lightingModel = .constant
        strikeHaloMaterial.diffuse.contents = sparkImage
        strikeHaloMaterial.multiply.contents = UIColor(red: 0.961, green: 0.620, blue: 0.043, alpha: 1.0) // #f59e0b
        strikeHaloMaterial.blendMode = .add
        strikeHaloMaterial.writesToDepthBuffer = false
        strikeHaloMaterial.transparency = 0.24
        haloGeo.materials = [strikeHaloMaterial]

        let haloNode = SCNNode(geometry: haloGeo)
        haloNode.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
        haloNode.simdPosition = SIMD3<Float>(0, 0.008, -0.02)
        haloNode.renderingOrder = 2
        runwayNode.addChildNode(haloNode)
    }

    // MARK: - Unit Bar Template

    private static func createUnitRibbonBarTemplate() -> UnitBarTemplate {
        let hw: Float = 0.5
        let b: Float = 0.12
        let shoulderY: Float = 1.0 - b * 1.4

        var profile: [SIMD2<Float>] = []
        profile.append(SIMD2<Float>(-hw, 0.0))
        profile.append(SIMD2<Float>(hw, 0.0))
        profile.append(SIMD2<Float>(hw, shoulderY))

        let curveSteps = 2
        for step in 1...curveSteps {
            let t = Float(step) / Float(curveSteps)
            let omt = 1.0 - t
            let px = omt * omt * hw + 2.0 * omt * t * hw + t * t * (hw - b)
            let py = omt * omt * shoulderY + 2.0 * omt * t * 1.0 + t * t * 1.0
            profile.append(SIMD2<Float>(px, py))
        }
        profile.append(SIMD2<Float>(-hw + b, 1.0))
        for step in 1...curveSteps {
            let t = Float(step) / Float(curveSteps)
            let omt = 1.0 - t
            let px = omt * omt * (-hw + b) + 2.0 * omt * t * (-hw) + t * t * (-hw)
            let py = omt * omt * 1.0 + 2.0 * omt * t * 1.0 + t * t * shoulderY
            profile.append(SIMD2<Float>(px, py))
        }

        let nPts = profile.count
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var uvs: [SIMD2<Float>] = []
        var indices: [UInt16] = []

        func appendQuad(
            p0: SIMD3<Float>, n0: SIMD3<Float>, uv0: SIMD2<Float>,
            p1: SIMD3<Float>, n1: SIMD3<Float>, uv1: SIMD2<Float>,
            p2: SIMD3<Float>, n2: SIMD3<Float>, uv2: SIMD2<Float>,
            p3: SIMD3<Float>, n3: SIMD3<Float>, uv3: SIMD2<Float>
        ) {
            let base = UInt16(positions.count)
            positions.append(contentsOf: [p0, p1, p2, p3])
            normals.append(contentsOf: [n0, n1, n2, n3])
            uvs.append(contentsOf: [uv0, uv1, uv2, uv3])
            indices.append(contentsOf: [base, base + 1, base + 2, base, base + 2, base + 3])
        }

        var edgeNormals: [SIMD2<Float>] = []
        edgeNormals.reserveCapacity(nPts)
        for i in 0..<nPts {
            let a = profile[i]
            let c = profile[(i + 1) % nPts]
            let edge = c - a
            let len = max(1e-6, simd_length(edge))
            edgeNormals.append(SIMD2<Float>(edge.y / len, -edge.x / len))
        }

        for i in 0..<nPts {
            let j = (i + 1) % nPts
            let a = profile[i]
            let c = profile[j]
            let prevEdgeN = edgeNormals[(i - 1 + nPts) % nPts]
            let currEdgeN = edgeNormals[i]
            let nextEdgeN = edgeNormals[j]

            let smoothA = simd_dot(prevEdgeN, currEdgeN) > 0.65
                ? simd_normalize(prevEdgeN + currEdgeN)
                : currEdgeN
            let smoothC = simd_dot(currEdgeN, nextEdgeN) > 0.65
                ? simd_normalize(currEdgeN + nextEdgeN)
                : currEdgeN

            let na = SIMD3<Float>(smoothA.x, smoothA.y, 0.0)
            let nc = SIMD3<Float>(smoothC.x, smoothC.y, 0.0)

            // Front z = 0 (zFrac = 0), Back z = -1 (zFrac = 1), CCW outward winding
            appendQuad(
                p0: SIMD3<Float>(a.x, a.y, 0.0), n0: na, uv0: SIMD2<Float>(a.y, 0.0),
                p1: SIMD3<Float>(a.x, a.y, -1.0), n1: na, uv1: SIMD2<Float>(a.y, 1.0),
                p2: SIMD3<Float>(c.x, c.y, -1.0), n2: nc, uv2: SIMD2<Float>(c.y, 1.0),
                p3: SIMD3<Float>(c.x, c.y, 0.0), n3: nc, uv3: SIMD2<Float>(c.y, 0.0)
            )
        }

        // Front cap (Z = 0, normal +Z, zFrac = 0)
        let frontCenterIdx = UInt16(positions.count)
        positions.append(SIMD3<Float>(0.0, 0.5, 0.0))
        normals.append(SIMD3<Float>(0.0, 0.0, 1.0))
        uvs.append(SIMD2<Float>(0.5, 0.0))
        let frontRingStart = UInt16(positions.count)
        for pt in profile {
            positions.append(SIMD3<Float>(pt.x, pt.y, 0.0))
            normals.append(SIMD3<Float>(0.0, 0.0, 1.0))
            uvs.append(SIMD2<Float>(pt.y, 0.0))
        }
        for i in 0..<nPts {
            let next = (i + 1) % nPts
            indices.append(contentsOf: [frontCenterIdx, frontRingStart + UInt16(i), frontRingStart + UInt16(next)])
        }

        // Back cap (Z = -1, normal -Z, zFrac = 1)
        let backCenterIdx = UInt16(positions.count)
        positions.append(SIMD3<Float>(0.0, 0.5, -1.0))
        normals.append(SIMD3<Float>(0.0, 0.0, -1.0))
        uvs.append(SIMD2<Float>(0.5, 1.0))
        let backRingStart = UInt16(positions.count)
        for pt in profile {
            positions.append(SIMD3<Float>(pt.x, pt.y, -1.0))
            normals.append(SIMD3<Float>(0.0, 0.0, -1.0))
            uvs.append(SIMD2<Float>(pt.y, 1.0))
        }
        for i in 0..<nPts {
            let next = (i + 1) % nPts
            indices.append(contentsOf: [backCenterIdx, backRingStart + UInt16(next), backRingStart + UInt16(i)])
        }

        func scaledNormal(_ n: SIMD3<Float>, width: Float, height: Float) -> SIMD3<Float> {
            let sx = n.x / max(1e-5, width)
            let sy = n.y / max(1e-5, height)
            let sz = n.z
            let lenSq = sx * sx + sy * sy + sz * sz
            if lenSq > 1e-12 {
                let inv = 1.0 / lenSq.squareRoot()
                return SIMD3<Float>(sx * inv, sy * inv, sz * inv)
            }
            return n
        }

        var packedVertices: [PackedTemplateVertex] = []
        packedVertices.reserveCapacity(positions.count)
        for i in 0..<positions.count {
            let p = positions[i]
            let n = normals[i]
            let uv = uvs[i]
            // Side normals have nz == 0 and cap normals are (0, 0, ±1), so barLength never changes normals.
            let nw = scaledNormal(n, width: 0.198, height: 0.130)
            let nb = scaledNormal(n, width: 0.125, height: 0.145)
            packedVertices.append(PackedTemplateVertex(
                px: p.x, py: p.y, pz: p.z,
                nxW: nw.x, nyW: nw.y, nzW: nw.z,
                nxB: nb.x, nyB: nb.y, nzB: nb.z,
                u: uv.x, v: uv.y
            ))
        }

        return UnitBarTemplate(
            packedVertices: packedVertices,
            indices: indices,
            vertexCount: positions.count,
            triangleCount: indices.count / 3
        )
    }

    // MARK: - Procedural Textures & Finger Badge Atlas

    private static func createFingerBadgeAtlasImage() -> UIImage {
        let cell = atlasCellPx
        let size = CGSize(width: cell * CGFloat(atlasCols), height: cell * CGFloat(atlasRows))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1.0
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))

            let font = UIFont.systemFont(ofSize: 68, weight: .heavy)
            for row in 0..<atlasRows {
                let isRight = row == 1
                let fillColor = isRight
                    ? UIColor(red: 28.0 / 255.0, green: 17.0 / 255.0, blue: 3.0 / 255.0, alpha: 0.88)
                    : UIColor(red: 4.0 / 255.0, green: 22.0 / 255.0, blue: 34.0 / 255.0, alpha: 0.88)
                let strokeColor = isRight
                    ? UIColor(red: 253.0 / 255.0, green: 224.0 / 255.0, blue: 71.0 / 255.0, alpha: 0.94)
                    : UIColor(red: 125.0 / 255.0, green: 211.0 / 255.0, blue: 252.0 / 255.0, alpha: 0.94)
                let textColor = isRight
                    ? UIColor(red: 0.996, green: 0.953, blue: 0.780, alpha: 1.0) // #fef3c7
                    : UIColor(red: 0.878, green: 0.949, blue: 0.996, alpha: 1.0) // #e0f2fe
                let attrs: [NSAttributedString.Key: Any] = [
                    .font: font,
                    .foregroundColor: textColor,
                ]

                for col in 0..<atlasCols {
                    let origin = CGPoint(x: CGFloat(col) * cell, y: CGFloat(row) * cell)
                    let cellRect = CGRect(origin: origin, size: CGSize(width: cell, height: cell))
                    let insetRect = cellRect.insetBy(dx: 8, dy: 8)
                    let pillPath = UIBezierPath(roundedRect: insetRect, cornerRadius: insetRect.height * 0.5)
                    fillColor.setFill()
                    pillPath.fill()
                    strokeColor.setStroke()
                    pillPath.lineWidth = 6.0
                    pillPath.stroke()

                    let text = "\(col + 1)"
                    let textSize = (text as NSString).size(withAttributes: attrs)
                    let textRect = CGRect(
                        x: cellRect.minX + (cell - textSize.width) * 0.5,
                        y: cellRect.minY + (cell - textSize.height) * 0.5 + 1.0,
                        width: textSize.width,
                        height: textSize.height
                    )
                    (text as NSString).draw(in: textRect, withAttributes: attrs)
                }
            }
        }
    }

    private static func createBackdropImage(isDark: Bool) -> UIImage {
        let size = CGSize(width: 2048, height: 256)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let colorSpace = CGColorSpaceCreateDeviceRGB()

            let colors: [CGColor]
            if isDark {
                colors = [
                    UIColor(red: 0.024, green: 0.031, blue: 0.055, alpha: 1.0).cgColor, // #06080e
                    UIColor(red: 0.024, green: 0.031, blue: 0.055, alpha: 1.0).cgColor, // #06080e
                    UIColor(red: 0.020, green: 0.027, blue: 0.047, alpha: 1.0).cgColor, // #05070c
                    UIColor(red: 0.016, green: 0.020, blue: 0.035, alpha: 1.0).cgColor, // #040509
                ]
            } else {
                colors = [
                    UIColor(red: 0.902, green: 0.918, blue: 0.949, alpha: 1.0).cgColor, // #e6eaf2
                    UIColor(red: 0.886, green: 0.906, blue: 0.941, alpha: 1.0).cgColor, // #e2e7f0
                    UIColor(red: 0.867, green: 0.890, blue: 0.933, alpha: 1.0).cgColor, // #dde3ee
                    UIColor(red: 0.847, green: 0.875, blue: 0.922, alpha: 1.0).cgColor, // #d8dfeb
                ]
            }
            if let gradient = CGGradient(colorsSpace: colorSpace, colors: colors as CFArray, locations: [0.0, 0.22, 0.85, 1.0]) {
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: 0, y: size.height),
                    options: []
                )
            }

            let runwayW = PianoStageMetrics.keyboardTotalWidth + 0.30
            let halfW = runwayW * 0.5
            func toPxX(_ worldX: Float) -> CGFloat {
                CGFloat((worldX + halfW) / runwayW) * size.width
            }

            // 36 black-key lane tints
            let laneColor = isDark
                ? UIColor(red: 0.012, green: 0.020, blue: 0.039, alpha: 0.38).cgColor
                : UIColor(red: 0.773, green: 0.808, blue: 0.867, alpha: 0.62).cgColor
            cg.setFillColor(laneColor)
            for spec in PianoStageMetrics.allKeySpecs where spec.isBlack {
                let laneW = spec.width * 0.98
                let x0 = toPxX(spec.x - laneW * 0.5)
                let x1 = toPxX(spec.x + laneW * 0.5)
                cg.fill(CGRect(x: x0, y: 0, width: max(1.0, x1 - x0), height: size.height))
            }

            // 8 C-octave vertical dividers
            let dividerColor = isDark
                ? UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 0.16).cgColor
                : UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 0.42).cgColor
            cg.setFillColor(dividerColor)
            for spec in PianoStageMetrics.allKeySpecs where !spec.isBlack && (spec.midi % 12 == 0) {
                let cx = spec.x - spec.width * 0.5 - 0.006
                let x0 = toPxX(cx - 0.007)
                let pw = max(1.5, toPxX(cx + 0.007) - x0)
                cg.fill(CGRect(x: x0, y: 0, width: pw, height: size.height))
            }
        }
    }

    private static func createTipImage() -> UIImage {
        let w = 128
        let h = 32
        var rgba = [UInt8](repeating: 0, count: w * h * 4)
        func smoothstep(_ e0: Float, _ e1: Float, _ x: Float) -> Float {
            let t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
            return t * t * (3.0 - 2.0 * t)
        }
        for py in 0..<h {
            let v = (Float(py) + 0.5) / Float(h)
            let softY = smoothstep(0.0, 0.35, v) * smoothstep(1.0, 0.65, v)
            for px in 0..<w {
                let u = (Float(px) + 0.5) / Float(w)
                let softX = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u)
                let a = UInt8(max(0, min(255, Int((softX * softY * 255.0).rounded()))))
                let off = (py * w + px) * 4
                rgba[off] = 255
                rgba[off + 1] = 255
                rgba[off + 2] = 255
                rgba[off + 3] = a
            }
        }
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue)
        guard let provider = CGDataProvider(data: Data(rgba) as CFData),
              let cgImage = CGImage(
                  width: w,
                  height: h,
                  bitsPerComponent: 8,
                  bitsPerPixel: 32,
                  bytesPerRow: w * 4,
                  space: colorSpace,
                  bitmapInfo: bitmapInfo,
                  provider: provider,
                  decode: nil,
                  shouldInterpolate: true,
                  intent: .defaultIntent
              ) else {
            return createWhitePixelImage()
        }
        return UIImage(cgImage: cgImage)
    }

    private static func createWhitePixelImage() -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 4, height: 4))
        return renderer.image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 4, height: 4))
        }
    }

    private static func createSparkImage() -> UIImage {
        let size = CGSize(width: 128, height: 128)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))
            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let colors = [
                UIColor(white: 1.0, alpha: 1.0).cgColor,
                UIColor(white: 1.0, alpha: 0.74).cgColor,
                UIColor(white: 1.0, alpha: 0.20).cgColor,
                UIColor(white: 1.0, alpha: 0.0).cgColor,
            ] as CFArray
            if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 0.32, 0.68, 1.0]) {
                let center = CGPoint(x: 64, y: 64)
                cg.drawRadialGradient(grad, startCenter: center, startRadius: 2, endCenter: center, endRadius: 64, options: [])
            }
        }
    }
}
