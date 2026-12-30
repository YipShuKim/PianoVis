package com.ypw.pianovis.stage3d

import android.content.Context
import android.util.Log
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Pure Kotlin binary glTF 2.0 (`.glb`) loader for PianoVis's 25-bone translucent crystal hands
 * (`assets/NativeData/models/hands/left.glb` & `right.glb`), paired with a clean articulated
 * procedural capsule fallback if an asset is genuinely missing or unreadable.
 */
internal object GLBHandLoader {
    private const val TAG = "GLBHandLoader"
    const val HAND_SCALE: Float = 11.8f
    const val MAX_JOINTS: Int = 25

    val fingerBoneNames: Map<Int, List<String>> = mapOf(
        1 to listOf("thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"),
        2 to listOf("index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"),
        3 to listOf("middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"),
        4 to listOf("ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"),
        5 to listOf("pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip")
    )

    data class BoneRest(
        val name: String,
        val pos: Vec3,
        val quat: Quat,
        val scale: Vec3,
        val inverseBindMatrix: FloatArray
    )

    /**
     * Interleaved vertex format (16 floats = 64 bytes per vertex):
     * pos(3), normal(3), uv(2) where uv.x holds baked wrist fade [0..1],
     * joints(4 as float), weights(4).
     */
    class LoadedHandAsset(
        val hand: StageHandSide,
        val vertices: FloatArray,
        val vertexCount: Int,
        val indices: ShortArray,
        val bones: List<BoneRest>,
        val bonesByName: Map<String, Int>,
        val wristRestPos: Vec3,
        val wristRestQuat: Quat,
        val isProceduralFallback: Boolean
    ) {
        val restAlignQuat: Quat = wristRestQuat.inverse()
    }

    fun loadHand(context: Context, hand: StageHandSide): LoadedHandAsset {
        val filename = if (hand == StageHandSide.RIGHT) "right.glb" else "left.glb"
        val assetPath = "NativeData/models/hands/$filename"
        try {
            val bytes = context.assets.open(assetPath).use { it.readBytes() }
            parseGlb(bytes, hand)?.let { return it }
            Log.w(TAG, "GLB structure invalid for $assetPath; using procedural capsule hand fallback")
        } catch (t: Throwable) {
            Log.w(TAG, "Unable to read $assetPath (${t.message}); using procedural capsule hand fallback")
        }
        return buildProceduralFallback(hand)
    }

    internal fun parseGlb(data: ByteArray, hand: StageHandSide): LoadedHandAsset? {
        if (data.size < 20) return null
        val buf = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN)
        val magic = buf.getInt(0)
        val version = buf.getInt(4)
        val totalLength = buf.getInt(8)
        if (magic != 0x46546C67 || version != 2 || totalLength > data.size || totalLength < 20) {
            return null
        }

        var jsonStart = -1
        var jsonLen = 0
        var binStart = -1
        var binLen = 0
        var offset = 12
        while (offset + 8 <= totalLength) {
            val chunkLen = buf.getInt(offset)
            val chunkType = buf.getInt(offset + 4)
            offset += 8
            if (chunkLen < 0 || offset + chunkLen > totalLength) break
            when (chunkType) {
                0x4E4F534A -> { // JSON
                    jsonStart = offset
                    jsonLen = chunkLen
                }
                0x004E4942 -> { // BIN
                    binStart = offset
                    binLen = chunkLen
                }
            }
            offset += chunkLen
        }
        if (jsonStart < 0 || binStart < 0 || jsonLen <= 0 || binLen <= 0) return null

        val jsonStr = String(data, jsonStart, jsonLen, Charsets.UTF_8)
        val doc = JSONObject(jsonStr)
        val meshes = doc.optJSONArray("meshes") ?: return null
        val skins = doc.optJSONArray("skins") ?: return null
        val nodes = doc.optJSONArray("nodes") ?: return null
        val accessors = doc.optJSONArray("accessors") ?: return null
        val bufferViews = doc.optJSONArray("bufferViews") ?: return null
        if (meshes.length() == 0 || skins.length() == 0) return null

        val primitive = meshes.getJSONObject(0).optJSONArray("primitives")?.optJSONObject(0) ?: return null
        val attrs = primitive.optJSONObject("attributes") ?: return null
        val skinObj = skins.getJSONObject(0)
        val jointsJson = skinObj.optJSONArray("joints") ?: return null
        val ibmIdx = skinObj.optInt("inverseBindMatrices", -1)
        val posIdx = attrs.optInt("POSITION", -1)
        val normIdx = attrs.optInt("NORMAL", -1)
        val uvIdx = attrs.optInt("TEXCOORD_0", -1)
        val jIdx = attrs.optInt("JOINTS_0", -1)
        val wIdx = attrs.optInt("WEIGHTS_0", -1)
        val indicesIdx = primitive.optInt("indices", -1)
        if (posIdx < 0 || normIdx < 0 || jIdx < 0 || wIdx < 0 || indicesIdx < 0 || ibmIdx < 0) return null

        val binSlice = ByteBuffer.wrap(data, binStart, binLen).slice().order(ByteOrder.LITTLE_ENDIAN)

        val positions = readVec3(accessors, bufferViews, binSlice, posIdx) ?: return null
        val normals = readVec3(accessors, bufferViews, binSlice, normIdx) ?: return null
        val joints = readJointIndices4(accessors, bufferViews, binSlice, jIdx) ?: return null
        val weights = readVec4(accessors, bufferViews, binSlice, wIdx) ?: return null
        val triIndices = readIndicesShort(accessors, bufferViews, binSlice, indicesIdx) ?: return null
        val ibms = readMat4List(accessors, bufferViews, binSlice, ibmIdx) ?: return null
        val uvs = if (uvIdx >= 0) readVec2(accessors, bufferViews, binSlice, uvIdx) else null

        val vertexCount = positions.size / 3
        val jointCount = jointsJson.length()
        if (vertexCount <= 0 ||
            normals.size != vertexCount * 3 ||
            joints.size != vertexCount * 4 ||
            weights.size != vertexCount * 4 ||
            ibms.size != jointCount ||
            jointCount > MAX_JOINTS
        ) return null

        val bones = ArrayList<BoneRest>(jointCount)
        val bonesByName = HashMap<String, Int>(jointCount * 2)
        for (i in 0 until jointCount) {
            val nodeIdx = jointsJson.getInt(i)
            if (nodeIdx < 0 || nodeIdx >= nodes.length()) return null
            val node = nodes.getJSONObject(nodeIdx)
            val bName = node.optString("name", "joint_$i")
            val tArr = node.optJSONArray("translation")
            val rArr = node.optJSONArray("rotation")
            val sArr = node.optJSONArray("scale")
            val pos = if (tArr != null && tArr.length() == 3) {
                Vec3(tArr.getDouble(0).toFloat(), tArr.getDouble(1).toFloat(), tArr.getDouble(2).toFloat())
            } else Vec3.ZERO
            val quat = if (rArr != null && rArr.length() == 4) {
                Quat(
                    rArr.getDouble(0).toFloat(),
                    rArr.getDouble(1).toFloat(),
                    rArr.getDouble(2).toFloat(),
                    rArr.getDouble(3).toFloat()
                ).normalized()
            } else Quat.IDENTITY
            val scale = if (sArr != null && sArr.length() == 3) {
                Vec3(sArr.getDouble(0).toFloat(), sArr.getDouble(1).toFloat(), sArr.getDouble(2).toFloat())
            } else Vec3(1f, 1f, 1f)
            bones.add(BoneRest(bName, pos, quat, scale, ibms[i]))
            bonesByName[bName] = i
        }

        val wristBoneIdx = bonesByName["wrist"] ?: return null
        for (f in 1..5) {
            val req = fingerBoneNames[f] ?: return null
            if (!req.all { bonesByName.containsKey(it) }) return null
        }

        val wristPos = bones[wristBoneIdx].pos
        val wristQuat = bones[wristBoneIdx].quat
        val wristFwdArm = wristQuat.rotate(Vec3(0f, 0f, -1f)).normalized()

        // Interleave 16 floats/vertex: pos3 + norm3 + uv2(wristFade, v) + joints4 + weights4
        val packed = FloatArray(vertexCount * 16)
        for (i in 0 until vertexCount) {
            val p3 = i * 3
            val p4 = i * 4
            val o = i * 16
            val px = positions[p3]
            val py = positions[p3 + 1]
            val pz = positions[p3 + 2]
            packed[o + 0] = px
            packed[o + 1] = py
            packed[o + 2] = pz
            packed[o + 3] = normals[p3]
            packed[o + 4] = normals[p3 + 1]
            packed[o + 5] = normals[p3 + 2]

            val palmDist = (px - wristPos.x) * wristFwdArm.x +
                (py - wristPos.y) * wristFwdArm.y +
                (pz - wristPos.z) * wristFwdArm.z
            val wristFade = Mat4.smoothstep(-0.026f, 0.024f, palmDist)
            val origV = if (uvs != null && i * 2 + 1 < uvs.size) uvs[i * 2 + 1] else 0.5f
            packed[o + 6] = wristFade
            packed[o + 7] = origV

            packed[o + 8] = joints[p4].toFloat()
            packed[o + 9] = joints[p4 + 1].toFloat()
            packed[o + 10] = joints[p4 + 2].toFloat()
            packed[o + 11] = joints[p4 + 3].toFloat()

            var w0 = weights[p4]
            var w1 = weights[p4 + 1]
            var w2 = weights[p4 + 2]
            var w3 = weights[p4 + 3]
            val sum = w0 + w1 + w2 + w3
            if (sum > 1e-5f) {
                val inv = 1f / sum
                w0 *= inv; w1 *= inv; w2 *= inv; w3 *= inv
            } else {
                w0 = 1f; w1 = 0f; w2 = 0f; w3 = 0f
            }
            packed[o + 12] = w0
            packed[o + 13] = w1
            packed[o + 14] = w2
            packed[o + 15] = w3
        }

        return LoadedHandAsset(
            hand = hand,
            vertices = packed,
            vertexCount = vertexCount,
            indices = triIndices,
            bones = bones,
            bonesByName = bonesByName,
            wristRestPos = wristPos,
            wristRestQuat = wristQuat,
            isProceduralFallback = false
        )
    }

    private fun accessorInfo(
        accessors: org.json.JSONArray,
        bufferViews: org.json.JSONArray,
        idx: Int,
        elemBytes: Int
    ): Triple<Int, Int, Int>? {
        if (idx < 0 || idx >= accessors.length()) return null
        val acc = accessors.getJSONObject(idx)
        val bvIdx = acc.optInt("bufferView", -1)
        if (bvIdx < 0 || bvIdx >= bufferViews.length()) return null
        val bv = bufferViews.getJSONObject(bvIdx)
        val base = bv.optInt("byteOffset", 0) + acc.optInt("byteOffset", 0)
        val stride = max(elemBytes, bv.optInt("byteStride", elemBytes))
        val count = acc.optInt("count", 0)
        return if (count > 0 && base >= 0) Triple(base, stride, count) else null
    }

    private fun readVec2(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): FloatArray? {
        val (base, stride, count) = accessorInfo(acc, bvs, idx, 8) ?: return null
        if (base + (count - 1) * stride + 8 > bin.capacity()) return null
        val out = FloatArray(count * 2)
        for (i in 0 until count) {
            val o = base + i * stride
            out[i * 2] = bin.getFloat(o)
            out[i * 2 + 1] = bin.getFloat(o + 4)
        }
        return out
    }

    private fun readVec3(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): FloatArray? {
        val (base, stride, count) = accessorInfo(acc, bvs, idx, 12) ?: return null
        if (base + (count - 1) * stride + 12 > bin.capacity()) return null
        val out = FloatArray(count * 3)
        for (i in 0 until count) {
            val o = base + i * stride
            out[i * 3] = bin.getFloat(o)
            out[i * 3 + 1] = bin.getFloat(o + 4)
            out[i * 3 + 2] = bin.getFloat(o + 8)
        }
        return out
    }

    private fun readVec4(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): FloatArray? {
        val (base, stride, count) = accessorInfo(acc, bvs, idx, 16) ?: return null
        if (base + (count - 1) * stride + 16 > bin.capacity()) return null
        val out = FloatArray(count * 4)
        for (i in 0 until count) {
            val o = base + i * stride
            out[i * 4] = bin.getFloat(o)
            out[i * 4 + 1] = bin.getFloat(o + 4)
            out[i * 4 + 2] = bin.getFloat(o + 8)
            out[i * 4 + 3] = bin.getFloat(o + 12)
        }
        return out
    }

    private fun readJointIndices4(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): IntArray? {
        if (idx < 0 || idx >= acc.length()) return null
        val comp = acc.getJSONObject(idx).optInt("componentType", -1)
        return when (comp) {
            5121 -> { // UNSIGNED_BYTE
                val (base, stride, count) = accessorInfo(acc, bvs, idx, 4) ?: return null
                if (base + (count - 1) * stride + 4 > bin.capacity()) return null
                val out = IntArray(count * 4)
                for (i in 0 until count) {
                    val o = base + i * stride
                    out[i * 4] = bin.get(o).toInt() and 0xFF
                    out[i * 4 + 1] = bin.get(o + 1).toInt() and 0xFF
                    out[i * 4 + 2] = bin.get(o + 2).toInt() and 0xFF
                    out[i * 4 + 3] = bin.get(o + 3).toInt() and 0xFF
                }
                out
            }
            5123 -> { // UNSIGNED_SHORT
                val (base, stride, count) = accessorInfo(acc, bvs, idx, 8) ?: return null
                if (base + (count - 1) * stride + 8 > bin.capacity()) return null
                val out = IntArray(count * 4)
                for (i in 0 until count) {
                    val o = base + i * stride
                    out[i * 4] = bin.getShort(o).toInt() and 0xFFFF
                    out[i * 4 + 1] = bin.getShort(o + 2).toInt() and 0xFFFF
                    out[i * 4 + 2] = bin.getShort(o + 4).toInt() and 0xFFFF
                    out[i * 4 + 3] = bin.getShort(o + 6).toInt() and 0xFFFF
                }
                out
            }
            else -> null
        }
    }

    private fun readIndicesShort(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): ShortArray? {
        if (idx < 0 || idx >= acc.length()) return null
        val comp = acc.getJSONObject(idx).optInt("componentType", -1)
        return when (comp) {
            5123 -> { // UNSIGNED_SHORT
                val (base, stride, count) = accessorInfo(acc, bvs, idx, 2) ?: return null
                if (base + (count - 1) * stride + 2 > bin.capacity()) return null
                val out = ShortArray(count)
                for (i in 0 until count) out[i] = bin.getShort(base + i * stride)
                out
            }
            5125 -> { // UNSIGNED_INT
                val (base, stride, count) = accessorInfo(acc, bvs, idx, 4) ?: return null
                if (base + (count - 1) * stride + 4 > bin.capacity()) return null
                val out = ShortArray(count)
                for (i in 0 until count) out[i] = bin.getInt(base + i * stride).toShort()
                out
            }
            else -> null
        }
    }

    private fun readMat4List(acc: org.json.JSONArray, bvs: org.json.JSONArray, bin: ByteBuffer, idx: Int): List<FloatArray>? {
        val (base, stride, count) = accessorInfo(acc, bvs, idx, 64) ?: return null
        if (base + (count - 1) * stride + 64 > bin.capacity()) return null
        val list = ArrayList<FloatArray>(count)
        for (i in 0 until count) {
            val o = base + i * stride
            val m = FloatArray(16)
            for (k in 0 until 16) m[k] = bin.getFloat(o + k * 4)
            list.add(m)
        }
        return list
    }

    /**
     * Clean articulated 25-bone capsule fallback hand used ONLY if GLB asset cannot be read.
     */
    private fun buildProceduralFallback(hand: StageHandSide): LoadedHandAsset {
        val sign = if (hand == StageHandSide.RIGHT) 1f else -1f
        val bones = ArrayList<BoneRest>(MAX_JOINTS)
        val bonesByName = HashMap<String, Int>(MAX_JOINTS * 2)

        fun addBone(name: String, pos: Vec3): Int {
            val inv = FloatArray(16)
            Mat4.setTranslation(inv, -pos.x, -pos.y, -pos.z)
            val idx = bones.size
            bones.add(BoneRest(name, pos, Quat.IDENTITY, Vec3(1f, 1f, 1f), inv))
            bonesByName[name] = idx
            return idx
        }

        val wristIdx = addBone("wrist", Vec3.ZERO)
        val verts = ArrayList<Float>(16 * 600)
        val inds = ArrayList<Short>(1500)

        fun appendBox(cx: Float, cy: Float, cz: Float, hw: Float, hh: Float, hd: Float, boneIdx: Int, fade: Float) {
            val corners = arrayOf(
                Vec3(cx - hw, cy - hh, cz + hd), Vec3(cx + hw, cy - hh, cz + hd),
                Vec3(cx + hw, cy + hh, cz + hd), Vec3(cx - hw, cy + hh, cz + hd),
                Vec3(cx - hw, cy - hh, cz - hd), Vec3(cx + hw, cy - hh, cz - hd),
                Vec3(cx + hw, cy + hh, cz - hd), Vec3(cx - hw, cy + hh, cz - hd)
            )
            val faces = arrayOf(
                Triple(intArrayOf(0, 1, 2, 3), Vec3(0f, 0f, 1f), fade),
                Triple(intArrayOf(5, 4, 7, 6), Vec3(0f, 0f, -1f), fade),
                Triple(intArrayOf(3, 2, 6, 7), Vec3(0f, 1f, 0f), fade),
                Triple(intArrayOf(4, 5, 1, 0), Vec3(0f, -1f, 0f), fade),
                Triple(intArrayOf(1, 5, 6, 2), Vec3(1f, 0f, 0f), fade),
                Triple(intArrayOf(4, 0, 3, 7), Vec3(-1f, 0f, 0f), fade)
            )
            for ((fIdx, n, fVal) in faces) {
                val base = (verts.size / 16).toShort()
                for (ci in fIdx) {
                    val p = corners[ci]
                    verts.add(p.x); verts.add(p.y); verts.add(p.z)
                    verts.add(n.x); verts.add(n.y); verts.add(n.z)
                    verts.add(fVal); verts.add(0.5f)
                    verts.add(boneIdx.toFloat()); verts.add(0f); verts.add(0f); verts.add(0f)
                    verts.add(1f); verts.add(0f); verts.add(0f); verts.add(0f)
                }
                inds.add(base); inds.add((base + 1).toShort()); inds.add((base + 2).toShort())
                inds.add(base); inds.add((base + 2).toShort()); inds.add((base + 3).toShort())
            }
        }

        // Palm body weighted to wrist
        appendBox(sign * 0.002f, -0.004f, -0.044f, 0.038f, 0.011f, 0.039f, wristIdx, 0.92f)

        data class FingerSpec(val finger: Int, val j0: Vec3, val l0: Float, val l1: Float, val l2: Float, val r: Float)
        val specs = listOf(
            FingerSpec(1, Vec3(-sign * 0.036f, -0.008f, -0.022f), 0.030f, 0.026f, 0.020f, 0.0082f),
            FingerSpec(2, Vec3(-sign * 0.024f, 0.000f, -0.082f), 0.036f, 0.024f, 0.018f, 0.0070f),
            FingerSpec(3, Vec3(sign * 0.001f, 0.002f, -0.086f), 0.040f, 0.026f, 0.019f, 0.0072f),
            FingerSpec(4, Vec3(sign * 0.022f, 0.000f, -0.082f), 0.036f, 0.024f, 0.018f, 0.0068f),
            FingerSpec(5, Vec3(sign * 0.039f, -0.003f, -0.074f), 0.028f, 0.020f, 0.016f, 0.0060f)
        )
        for (spec in specs) {
            val names = fingerBoneNames[spec.finger] ?: continue
            val segs = floatArrayOf(spec.l0, spec.l1, spec.l2)
            var cursor = spec.j0
            for (i in 0 until 4) {
                val bIdx = addBone(names[i], cursor)
                if (i < 3) {
                    val segLen = segs[i]
                    val rad = spec.r * (1f - i * 0.12f)
                    appendBox(cursor.x, cursor.y, cursor.z - segLen * 0.5f, rad, rad * 0.9f, segLen * 0.5f, bIdx, 1f)
                    cursor = Vec3(cursor.x, cursor.y, cursor.z - segLen)
                }
            }
        }

        return LoadedHandAsset(
            hand = hand,
            vertices = verts.toFloatArray(),
            vertexCount = verts.size / 16,
            indices = inds.toShortArray(),
            bones = bones,
            bonesByName = bonesByName,
            wristRestPos = Vec3.ZERO,
            wristRestQuat = Quat.IDENTITY,
            isProceduralFallback = true
        )
    }
}

/**
 * Drives a loaded 25-bone hand rig with exact coupled-arch 3-segment analytical finger IK,
 * smooth wrist transport, natural pedal relaxation lift, and zero clipping/overlap.
 */
internal class HandRigController(val asset: GLBHandLoader.LoadedHandAsset) {
    private val sign: Float = if (asset.hand == StageHandSide.RIGHT) 1f else -1f
    private val jointCount: Int = asset.bones.size

    private class FingerChain(
        val finger: Int,
        val boneIndices: IntArray,
        val restPosAligned: Array<Vec3>,
        val restQuatArm: Array<Quat>,
        val restDirAligned: Array<Vec3>,
        val l0: Float,
        val l1: Float,
        val l2: Float,
        val restYaw: Float,
        val gamma: Float,
        val uMax: Float,
        val reachLut: FloatArray,
        var currentTipLocal: Vec3,
        var isActive: Boolean = false
    ) {
        val isThumb: Boolean get() = finger == 1
    }

    private val chains: List<FingerChain>
    private val boneCurPos: Array<Vec3> = Array(jointCount) { asset.bones[it].pos }
    private val boneCurQuat: Array<Quat> = Array(jointCount) { asset.bones[it].quat }
    private val tempBoneMat = FloatArray(16)
    private val tempAlignMat = FloatArray(16)
    private val tempPalmMat = FloatArray(16)
    private val tempScaleMat = FloatArray(16)

    // Exposed flat uniform buffer: 25 * 16 floats (column-major)
    val skinMatricesFlat = FloatArray(GLBHandLoader.MAX_JOINTS * 16)
    val armatureToWorld = FloatArray(16)

    // Smoothed world-space palm position & rotation
    private var palmPos = Vec3(sign * 1.45f, StageMetrics.WHITE_KEY_TOP_Y + 0.56f, StageMetrics.KEY_FRONT_Z + 1.05f)
    private var palmPitch = 0f
    private var palmYaw = 0f
    private var palmRoll = 0f
    private var currentOpacity = 0.92f
    private var currentRimBoost = 0.12f

    var opacity: Float
        get() = currentOpacity
        private set(value) {
            currentOpacity = value
        }
    var rimBoost: Float
        get() = currentRimBoost
        private set(value) {
            currentRimBoost = value
        }

    init {
        for (i in 0 until GLBHandLoader.MAX_JOINTS) {
            Mat4.setIdentity(tempBoneMat)
            System.arraycopy(tempBoneMat, 0, skinMatricesFlat, i * 16, 16)
        }

        val restCurves = mapOf(
            1 to Vec3(0.014f, -0.014f, -0.056f),
            2 to Vec3(0.004f, -0.018f, -0.072f),
            3 to Vec3(0.000f, -0.020f, -0.076f),
            4 to Vec3(-0.003f, -0.018f, -0.070f),
            5 to Vec3(-0.006f, -0.015f, -0.056f)
        )

        val alignQ = asset.restAlignQuat
        val wristP = asset.wristRestPos
        val built = ArrayList<FingerChain>(5)
        for (f in 1..5) {
            val names = GLBHandLoader.fingerBoneNames[f] ?: continue
            val idxs = IntArray(4)
            var ok = true
            for (k in 0 until 4) {
                val bi = asset.bonesByName[names[k]]
                if (bi == null) {
                    ok = false
                    break
                }
                idxs[k] = bi
            }
            if (!ok) continue

            val rPosAligned = Array(4) { k -> alignQ.rotate(asset.bones[idxs[k]].pos - wristP) }
            val rQuatArm = Array(4) { k -> asset.bones[idxs[k]].quat.normalized() }
            val v0 = rPosAligned[1] - rPosAligned[0]
            val v1 = rPosAligned[2] - rPosAligned[1]
            val v2 = rPosAligned[3] - rPosAligned[2]
            val l0 = max(0.001f, v0.length())
            val l1 = max(0.001f, v1.length())
            val l2 = max(0.001f, v2.length())
            val dirs = arrayOf(v0 * (1f / l0), v1 * (1f / l1), v2 * (1f / l2))
            val tipSpan = rPosAligned[3] - rPosAligned[0]
            val restYaw = atan2(tipSpan.x, -tipSpan.z)
            val gamma = if (f == 1) 0.40f else if (f == 5) 0.42f else 0.46f
            val uMax = min(
                (if (f == 1) 52f else 72f) * PI.toFloat() / 180f,
                (PI.toFloat() / (1f + gamma)) * 0.92f
            )
            val lut = FloatArray(65)
            for (k in 0..64) {
                val uk = uMax * k / 64f
                val uk2 = (1f + gamma) * uk
                val ax = l0 + l1 * cos(uk) + l2 * cos(uk2)
                val ay = -(l1 * sin(uk) + l2 * sin(uk2))
                lut[k] = hypot(ax, ay)
            }
            val curve = restCurves[f] ?: Vec3(0f, -0.014f, -0.068f)
            val initTip = Vec3(
                rPosAligned[0].x + curve.x * (-sign),
                rPosAligned[0].y + curve.y,
                rPosAligned[0].z + curve.z
            )
            built.add(
                FingerChain(f, idxs, rPosAligned, rQuatArm, dirs, l0, l1, l2, restYaw, gamma, uMax, lut, initTip)
            )
        }
        chains = built
        commitSkinMatrices()
    }

    fun update(
        dt: Float,
        pose: StageHandPose?,
        activeKeys: List<StageActiveKey>,
        keyDipY: (Int) -> Float,
        otherHandX: Float?,
        pedalActive: Boolean,
        visible: Boolean
    ): Float {
        val targetOpacity = if (visible) 1.0f else 0.0f
        currentOpacity += (targetOpacity - currentOpacity) * (1f - exp(-dt / 0.14f))
        if (!visible && currentOpacity < 0.01f) {
            return palmPos.x
        }

        val scale = GLBHandLoader.HAND_SCALE
        val invScale = 1f / scale

        // Filter active keys belonging to this hand (used when explicit pose is absent)
        val handKeys = activeKeys.filter { it.hand == asset.hand }
        val pedalRelax = (pose?.pedalRelaxed == true) || (pedalActive && handKeys.isEmpty() && pose == null)

        var targetWristX = sign * 1.45f
        var targetWristY = StageMetrics.WHITE_KEY_TOP_Y + if (pedalRelax) 0.64f else 0.56f
        var targetWristZ = StageMetrics.KEY_FRONT_Z + 1.12f
        var targetPitch = if (pedalRelax) 0.06f else 0.0f
        var targetYaw = 0f
        var targetRoll = -sign * 0.05f
        var anyPressed = false

        if (pose != null) {
            targetWristX = pose.wristX
            targetWristY = pose.wristY + if (pose.pedalRelaxed) 0.08f else 0f
            targetWristZ = pose.wristZ
            targetPitch = pose.palmPitch
            targetYaw = pose.palmYaw
            targetRoll = pose.palmRoll
            anyPressed = pose.fingers.any { it.isActive }
        } else if (handKeys.isNotEmpty()) {
            anyPressed = true
            var sumX = 0f
            var blackHits = 0
            for (k in handKeys) {
                val spec = StageMetrics.keySpec(k.midi)
                sumX += spec.x
                if (spec.isBlack) blackHits += 1
            }
            val avgX = sumX / handKeys.size
            val blackBias = blackHits.toFloat() / handKeys.size
            targetWristX = avgX - sign * 0.06f
            targetWristY = StageMetrics.WHITE_KEY_TOP_Y + 0.50f + blackBias * 0.14f
            targetWristZ = StageMetrics.KEY_FRONT_Z + 0.88f - blackBias * 0.44f
            targetPitch = -0.04f
            targetRoll = -sign * 0.04f
        }

        // Prevent two hands from overlapping horizontally
        if (otherHandX != null) {
            val minSep = 1.15f
            if (asset.hand == StageHandSide.LEFT && targetWristX > otherHandX - minSep * 0.5f) {
                targetWristX = otherHandX - minSep * 0.5f
            } else if (asset.hand == StageHandSide.RIGHT && targetWristX < otherHandX + minSep * 0.5f) {
                targetWristX = otherHandX + minSep * 0.5f
            }
        }

        val wristRate = 1f - exp(-dt / (if (anyPressed) 0.045f else 0.10f))
        palmPos = Vec3.lerp(palmPos, Vec3(targetWristX, targetWristY, targetWristZ), wristRate)
        palmPitch += (targetPitch - palmPitch) * wristRate
        palmYaw += (targetYaw - palmYaw) * wristRate
        palmRoll += (targetRoll - palmRoll) * wristRate

        val targetRim = if (anyPressed) 0.36f else 0.10f
        currentRimBoost += (targetRim - currentRimBoost) * (1f - exp(-dt / 0.08f))

        val palmQuat = Quat.fromEulerXYZ(palmPitch, palmYaw, palmRoll)
        val palmInv = palmQuat.inverse()

        // Map explicit finger targets or gracefully assign handKeys to fingers 1..5
        val assignedKeys = arrayOfNulls<StageActiveKey>(6)
        if (pose == null && handKeys.isNotEmpty()) {
            val sorted = handKeys.sortedBy { it.midi }
            val slots = if (asset.hand == StageHandSide.RIGHT) intArrayOf(1, 2, 3, 4, 5) else intArrayOf(5, 4, 3, 2, 1)
            val n = min(sorted.size, 5)
            for (i in 0 until n) {
                val slotIdx = if (n == 1) 2 else (i * 4 / max(1, n - 1))
                assignedKeys[slots[slotIdx.coerceIn(0, 4)]] = sorted[i]
            }
        }

        val explicitTargets = pose?.fingers?.associateBy { it.finger }
        val tipRate = 1f - exp(-dt / 0.032f)
        val restRate = 1f - exp(-dt / 0.085f)

        for (chain in chains) {
            val expT = explicitTargets?.get(chain.finger)
            val autoKey = assignedKeys[chain.finger]
            val restBase = chain.restPosAligned[0]

            val targetLocal: Vec3
            val active: Boolean

            if (expT != null && expT.isActive) {
                active = true
                val worldPt = when {
                    expT.targetX != null && expT.targetY != null && expT.targetZ != null ->
                        Vec3(expT.targetX, expT.targetY, expT.targetZ)
                    expT.midi != null -> {
                        val spec = StageMetrics.keySpec(expT.midi)
                        val yBase = if (spec.isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y
                        val zPos = if (spec.isBlack) StageMetrics.BLACK_KEY_CENTER_Z + 0.14f else StageMetrics.KEY_FRONT_Z - 0.36f
                        Vec3(spec.x, yBase + keyDipY(expT.midi) + 0.045f, zPos)
                    }
                    else -> null
                }
                targetLocal = if (worldPt != null) {
                    palmInv.rotate(worldPt - palmPos) * invScale
                } else {
                    restCurveLocal(chain.finger, restBase, pedalRelax)
                }
            } else if (autoKey != null) {
                active = true
                val spec = StageMetrics.keySpec(autoKey.midi)
                val yBase = if (spec.isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y
                val zPos = if (spec.isBlack) StageMetrics.BLACK_KEY_CENTER_Z + 0.14f else StageMetrics.KEY_FRONT_Z - 0.36f
                val worldPt = Vec3(spec.x, yBase + keyDipY(autoKey.midi) + 0.045f, zPos)
                targetLocal = palmInv.rotate(worldPt - palmPos) * invScale
            } else {
                active = false
                targetLocal = restCurveLocal(chain.finger, restBase, pedalRelax)
            }

            chain.isActive = active
            val rate = if (active) tipRate else restRate
            chain.currentTipLocal = Vec3.lerp(chain.currentTipLocal, targetLocal, rate)
            solveFingerIK(chain, chain.currentTipLocal)
        }

        // Update armatureToWorld = T(palmPos) * R(palmQuat) * R(restAlign) * T(-wristRestPos * scale) * S(scale)
        val alignQ = asset.restAlignQuat
        val armPos = palmPos + palmQuat.rotate(alignQ.rotate(-asset.wristRestPos * scale))
        val armQuat = (palmQuat * alignQ).normalized()
        Mat4.setTRS(armatureToWorld, armPos, armQuat, Vec3(scale, scale, scale))

        commitSkinMatrices()
        return palmPos.x
    }

    private fun restCurveLocal(finger: Int, j0: Vec3, pedalRelax: Boolean): Vec3 {
        val drop = if (pedalRelax) -0.008f else -0.017f
        val xOff = when (finger) {
            1 -> -sign * 0.018f
            2 -> -sign * 0.004f
            3 -> 0f
            4 -> sign * 0.004f
            else -> sign * 0.010f
        }
        val zOff = when (finger) {
            1 -> -0.056f
            2 -> -0.072f
            3 -> -0.076f
            4 -> -0.070f
            else -> -0.056f
        }
        return Vec3(j0.x + xOff, j0.y + drop, j0.z + zOff)
    }

    private fun solveFingerIK(chain: FingerChain, targetTipAligned: Vec3) {
        val j0 = chain.restPosAligned[0]
        var delta = targetTipAligned - j0
        val l0 = chain.l0
        val l1 = chain.l1
        val l2 = chain.l2
        val totalLen = l0 + l1 + l2
        val maxTotal = totalLen * 0.992f
        val minTotal = max(chain.reachLut[64] + 0.0015f, if (chain.isActive) 0.022f else totalLen * 0.72f)

        if (chain.isActive && delta.length() < minTotal) {
            val depth = minTotal * minTotal - delta.x * delta.x - delta.y * delta.y
            if (depth > 1e-6f) delta = Vec3(delta.x, delta.y, -sqrt(depth))
        }

        val horizontal = hypot(delta.x, delta.z)
        val rawYaw = if (horizontal > (if (chain.isActive) 0.0005f else 0.008f)) {
            atan2(delta.x, -delta.z)
        } else {
            if (chain.isActive) 0f else chain.restYaw
        }
        val maxSplay = if (chain.isActive) 0.45f else 0.24f
        val yawDiff = rawYaw - chain.restYaw
        val yaw = chain.restYaw + atan2(sin(yawDiff), cos(yawDiff)).coerceIn(-maxSplay, maxSplay)

        val forwardDir = Vec3(sin(yaw), 0f, -cos(yaw))
        var sFwd = delta.dot(forwardDir)
        if (!chain.isThumb) {
            val minFwd = if (chain.isActive) 0.008f else 0.022f
            if (sFwd < minFwd) sFwd = minFwd
        }
        var sUp = delta.y
        var rTotal = hypot(sFwd, sUp)
        if (rTotal > maxTotal) {
            if (chain.isActive && abs(sUp) < maxTotal * 0.96f && rTotal <= maxTotal * 1.14f) {
                sFwd = (if (sFwd >= 0f) 1f else -1f) * sqrt(max(1e-6f, maxTotal * maxTotal - sUp * sUp))
            } else {
                val k = maxTotal / max(1e-5f, rTotal)
                sFwd *= k; sUp *= k
            }
            rTotal = maxTotal
        } else if (rTotal < minTotal) {
            if ((chain.isActive || sUp < 0f) && abs(sUp) < minTotal * 0.95f) {
                sFwd = sqrt(max(1e-6f, minTotal * minTotal - sUp * sUp))
            } else if (rTotal < 1e-4f) {
                sFwd = minTotal * 0.85f; sUp = -minTotal * 0.52f
            } else {
                val k = minTotal / rTotal
                sFwd *= k; sUp *= k
            }
            rTotal = minTotal
        }

        val uMax = chain.uMax
        val gamma = chain.gamma
        val u: Float = when {
            rTotal >= totalLen * 0.9995f -> 0f
            rTotal <= chain.reachLut[64] -> uMax
            else -> {
                var loI = 0
                var hiI = 64
                while (hiI - loI > 1) {
                    val midI = (loI + hiI) ushr 1
                    if (chain.reachLut[midI] > rTotal) loI = midI else hiI = midI
                }
                val lo = uMax * loI / 64f
                val hi = uMax * hiI / 64f
                val rLo = chain.reachLut[loI]
                val rHi = chain.reachLut[hiI]
                val denom = rLo - rHi
                if (denom > 1e-7f) lo + ((rLo - rTotal) / denom) * (hi - lo) else 0.5f * (lo + hi)
            }
        }
        val u2 = (1f + gamma) * u
        val archX = l0 + l1 * cos(u) + l2 * cos(u2)
        val archY = -(l1 * sin(u) + l2 * sin(u2))

        val psi = atan2(sUp, sFwd)
        var theta0 = psi - atan2(archY, archX)
        val minT0 = -72f * PI.toFloat() / 180f
        val maxT0 = 44f * PI.toFloat() / 180f
        theta0 = if (!chain.isActive) theta0.coerceIn(minT0, maxT0) else max(minT0, theta0)
        val theta1 = theta0 - u
        val theta2 = theta0 - u2

        val j1 = j0 + forwardDir * (l0 * cos(theta0)) + Vec3.UP * (l0 * sin(theta0))
        val j2 = j1 + forwardDir * (l1 * cos(theta1)) + Vec3.UP * (l1 * sin(theta1))
        val tip = j2 + forwardDir * (l2 * cos(theta2)) + Vec3.UP * (l2 * sin(theta2))

        val d0 = Quat.shortestArc(chain.restDirAligned[0], (j1 - j0).normalized())
        val d1 = Quat.shortestArc(chain.restDirAligned[1], (j2 - j1).normalized())
        val d2 = Quat.shortestArc(chain.restDirAligned[2], (tip - j2).normalized())

        applyBone(chain, 0, j0, d0)
        applyBone(chain, 1, j1, d1)
        applyBone(chain, 2, j2, d2)
        applyBone(chain, 3, tip, d2)
    }

    private fun applyBone(chain: FingerChain, localIdx: Int, posAligned: Vec3, deltaAligned: Quat) {
        val bi = chain.boneIndices[localIdx]
        if (localIdx != 0) {
            boneCurPos[bi] = asset.wristRestQuat.rotate(posAligned) + asset.wristRestPos
        }
        boneCurQuat[bi] = (asset.wristRestQuat * deltaAligned * asset.restAlignQuat * chain.restQuatArm[localIdx]).normalized()
    }

    private fun commitSkinMatrices() {
        for (i in 0 until jointCount) {
            val bone = asset.bones[i]
            Mat4.setTRS(tempBoneMat, boneCurPos[i], boneCurQuat[i], bone.scale)
            Mat4.multiply(tempAlignMat, tempBoneMat, bone.inverseBindMatrix)
            System.arraycopy(tempAlignMat, 0, skinMatricesFlat, i * 16, 16)
        }
    }
}
