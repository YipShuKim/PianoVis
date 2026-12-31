package com.ypw.pianovis

import com.ypw.pianovis.stage3d.GLBHandLoader
import com.ypw.pianovis.stage3d.HandRigController
import com.ypw.pianovis.stage3d.Mat4
import com.ypw.pianovis.stage3d.Quat
import com.ypw.pianovis.stage3d.StageActiveKey
import com.ypw.pianovis.stage3d.StageHandFingerTarget
import com.ypw.pianovis.stage3d.StageHandPose
import com.ypw.pianovis.stage3d.StageHandSide
import com.ypw.pianovis.stage3d.StageMetrics
import com.ypw.pianovis.stage3d.Vec3
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * Deterministic CPU-skinning geometry & key-clearance tests against the real
 * `public/models/hands/{left,right}.glb` assets. Uses a minimal pure-JVM JSON parser
 * (since Android's unit-test stub `org.json.JSONObject` returns defaults on host JVM).
 */
class HandRigGeometryTest {

    private class MiniJson(private val s: String) {
        private var i = 0
        private fun skipWs() { while (i < s.length && s[i].isWhitespace()) i++ }
        fun parse(): Any? {
            skipWs()
            return when (s[i]) {
                '{' -> parseObj()
                '[' -> parseArr()
                '"' -> parseStr()
                't' -> { i += 4; true }
                'f' -> { i += 5; false }
                'n' -> { i += 4; null }
                else -> parseNum()
            }
        }
        private fun parseObj(): Map<String, Any?> {
            i++; skipWs()
            val m = LinkedHashMap<String, Any?>()
            if (s[i] == '}') { i++; return m }
            while (true) {
                skipWs(); val k = parseStr(); skipWs(); i++ // ':'
                m[k] = parse(); skipWs()
                if (s[i] == '}') { i++; return m }
                i++ // ','
            }
        }
        private fun parseArr(): List<Any?> {
            i++; skipWs()
            val a = ArrayList<Any?>()
            if (s[i] == ']') { i++; return a }
            while (true) {
                a.add(parse()); skipWs()
                if (s[i] == ']') { i++; return a }
                i++ // ','
            }
        }
        private fun parseStr(): String {
            i++ // '"'
            val sb = StringBuilder()
            while (s[i] != '"') {
                if (s[i] == '\\') { i++; sb.append(s[i++]) } else sb.append(s[i++])
            }
            i++; return sb.toString()
        }
        private fun parseNum(): Double {
            val st = i
            while (i < s.length && (s[i].isDigit() || s[i] in "-+.eE")) i++
            return s.substring(st, i).toDouble()
        }
    }

    @Suppress("UNCHECKED_CAST")
    private fun loadRealGlb(hand: StageHandSide): GLBHandLoader.LoadedHandAsset {
        val fileName = if (hand == StageHandSide.RIGHT) "right.glb" else "left.glb"
        val candidates = listOf(
            File("../public/models/hands/$fileName"),
            File("public/models/hands/$fileName"),
            File("../../public/models/hands/$fileName")
        )
        val file = candidates.firstOrNull { it.isFile }
            ?: error("Could not locate $fileName from ${File(".").absolutePath}")
        val data = file.readBytes()
        val buf = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN)
        assertEquals(0x46546C67, buf.getInt(0))
        val jsonLen = buf.getInt(12)
        val jsonStr = String(data, 20, jsonLen, Charsets.UTF_8)
        val binStart = 20 + jsonLen + 8
        val binLen = buf.getInt(20 + jsonLen)
        val bin = ByteBuffer.wrap(data, binStart, binLen).slice().order(ByteOrder.LITTLE_ENDIAN)

        val doc = MiniJson(jsonStr).parse() as Map<String, Any?>
        val accessors = doc["accessors"] as List<Map<String, Any?>>
        val bvs = doc["bufferViews"] as List<Map<String, Any?>>
        val nodes = doc["nodes"] as List<Map<String, Any?>>
        val skin = (doc["skins"] as List<Map<String, Any?>>)[0]
        val prim = ((doc["meshes"] as List<Map<String, Any?>>)[0]["primitives"] as List<Map<String, Any?>>)[0]
        val attrs = prim["attributes"] as Map<String, Any?>

        fun accInfo(idx: Int, elemBytes: Int): Triple<Int, Int, Int> {
            val acc = accessors[idx]
            val bv = bvs[(acc["bufferView"] as Double).toInt()]
            val base = ((bv["byteOffset"] as? Double)?.toInt() ?: 0) + ((acc["byteOffset"] as? Double)?.toInt() ?: 0)
            val stride = maxOf(elemBytes, (bv["byteStride"] as? Double)?.toInt() ?: elemBytes)
            return Triple(base, stride, (acc["count"] as Double).toInt())
        }
        fun readFloats(idx: Int, comps: Int): FloatArray {
            val (base, stride, cnt) = accInfo(idx, comps * 4)
            return FloatArray(cnt * comps) { k ->
                val v = k / comps; val c = k % comps
                bin.getFloat(base + v * stride + c * 4)
            }
        }
        fun readJoints(idx: Int): IntArray {
            val comp = (accessors[idx]["componentType"] as Double).toInt()
            val (base, stride, cnt) = accInfo(idx, if (comp == 5121) 4 else 8)
            val out = IntArray(cnt * 4)
            for (v in 0 until cnt) {
                val o = base + v * stride
                for (c in 0 until 4) {
                    out[v * 4 + c] = if (comp == 5121) (bin.get(o + c).toInt() and 0xFF) else (bin.getShort(o + c * 2).toInt() and 0xFFFF)
                }
            }
            return out
        }
        fun readIdx(idx: Int): ShortArray {
            val (base, stride, cnt) = accInfo(idx, 2)
            return ShortArray(cnt) { v -> bin.getShort(base + v * stride) }
        }

        val positions = readFloats((attrs["POSITION"] as Double).toInt(), 3)
        val normals = readFloats((attrs["NORMAL"] as Double).toInt(), 3)
        val joints = readJoints((attrs["JOINTS_0"] as Double).toInt())
        val weights = readFloats((attrs["WEIGHTS_0"] as Double).toInt(), 4)
        val indices = readIdx((prim["indices"] as Double).toInt())
        val ibmsFlat = readFloats((skin["inverseBindMatrices"] as Double).toInt(), 16)
        val jointNodeIdxs = (skin["joints"] as List<Double>).map { it.toInt() }
        val vCount = positions.size / 3

        val bones = ArrayList<GLBHandLoader.BoneRest>(jointNodeIdxs.size)
        val bonesByName = HashMap<String, Int>()
        for ((ji, ni) in jointNodeIdxs.withIndex()) {
            val nd = nodes[ni]
            val name = nd["name"] as String
            val t = (nd["translation"] as? List<Double>)?.let { Vec3(it[0].toFloat(), it[1].toFloat(), it[2].toFloat()) } ?: Vec3.ZERO
            val r = (nd["rotation"] as? List<Double>)?.let { Quat(it[0].toFloat(), it[1].toFloat(), it[2].toFloat(), it[3].toFloat()).normalized() } ?: Quat.IDENTITY
            val sc = (nd["scale"] as? List<Double>)?.let { Vec3(it[0].toFloat(), it[1].toFloat(), it[2].toFloat()) } ?: Vec3(1f, 1f, 1f)
            val ibm = FloatArray(16) { k -> ibmsFlat[ji * 16 + k] }
            bones.add(GLBHandLoader.BoneRest(name, t, r, sc, ibm))
            bonesByName[name] = ji
        }
        val wrist = bones[bonesByName["wrist"]!!]
        val packed = FloatArray(vCount * 16)
        for (v in 0 until vCount) {
            val o = v * 16
            packed[o + 0] = positions[v * 3 + 0]
            packed[o + 1] = positions[v * 3 + 1]
            packed[o + 2] = positions[v * 3 + 2]
            packed[o + 3] = normals[v * 3 + 0]
            packed[o + 4] = normals[v * 3 + 1]
            packed[o + 5] = normals[v * 3 + 2]
            packed[o + 6] = 1f; packed[o + 7] = 0.5f
            for (c in 0 until 4) packed[o + 8 + c] = joints[v * 4 + c].toFloat()
            var ws = 0f; for (c in 0 until 4) ws += weights[v * 4 + c]
            val inv = if (ws > 1e-5f) 1f / ws else 1f
            for (c in 0 until 4) packed[o + 12 + c] = weights[v * 4 + c] * inv
        }
        val asset = GLBHandLoader.LoadedHandAsset(
            hand = hand,
            vertices = packed,
            vertexCount = vCount,
            indices = indices,
            bones = bones,
            bonesByName = bonesByName,
            wristRestPos = wrist.pos,
            wristRestQuat = wrist.quat,
            isProceduralFallback = false
        )
        assertFalse("Real GLB $fileName must not fall back to procedural", asset.isProceduralFallback)
        assertEquals(1360, asset.vertexCount)
        assertEquals(25, asset.bones.size)
        return asset
    }

    private fun assertValidEnvelopeAndClearance(
        label: String,
        ctrl: HandRigController,
        idleHand: Boolean,
        activeMidis: Set<Int> = emptySet()
    ) {
        val verts = ctrl.sampleSkinnedVerticesWorld()
        val palm = ctrl.currentPalmPos
        assertTrue("$label: wristZ=${palm.z} out of natural range", palm.z in 1.30f..2.05f)
        assertTrue("$label: wristY=${palm.y} too low", palm.y >= StageMetrics.WHITE_KEY_TOP_Y + 0.36f)

        var minX = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY
        var minY = Float.POSITIVE_INFINITY
        var maxY = Float.NEGATIVE_INFINITY
        var minZ = Float.POSITIVE_INFINITY
        var maxZ = Float.NEGATIVE_INFINITY
        var maxDist = 0f
        var minIdleBlackZoneY = Float.POSITIVE_INFINITY

        for (i in 0 until ctrl.asset.vertexCount) {
            val x = verts[i * 3 + 0]
            val y = verts[i * 3 + 1]
            val z = verts[i * 3 + 2]
            assertTrue("$label: non-finite vertex $i ($x,$y,$z)", x.isFinite() && y.isFinite() && z.isFinite())
            if (x < minX) minX = x; if (x > maxX) maxX = x
            if (y < minY) minY = y; if (y > maxY) maxY = y
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
            val dx = x - palm.x; val dy = y - palm.y; val dz = z - palm.z
            val d = sqrt(dx * dx + dy * dy + dz * dz)
            if (d > maxDist) maxDist = d
            if (idleHand && z in (StageMetrics.KEY_BACK_Z - 0.05f)..(StageMetrics.BLACK_KEY_FRONT_Z + 0.02f)) {
                if (y < minIdleBlackZoneY) minIdleBlackZoneY = y
            }
        }

        assertTrue("$label: spiky vertex detected maxDist=$maxDist", maxDist < 2.50f)
        assertTrue("$label: hand pokes behind fallboard minZ=$minZ", minZ > StageMetrics.KEY_BACK_Z - 0.15f)
        if (idleHand && minIdleBlackZoneY.isFinite()) {
            assertTrue(
                "$label: idle hand sinks into black keys (minY=$minIdleBlackZoneY < ${StageMetrics.BLACK_KEY_TOP_Y - 0.03f})",
                minIdleBlackZoneY >= StageMetrics.BLACK_KEY_TOP_Y - 0.03f
            )
        }

        for (midi in activeMidis) {
            val spec = StageMetrics.keySpec(midi)
            val expectedTopY = if (spec.isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y
            val closestTip = (1..5).map { ctrl.currentFingerTipWorld[it] }
                .minByOrNull { abs(it.x - spec.x) }!!
            assertTrue(
                "$label: active midi=$midi closest tip x=${closestTip.x} far from key x=${spec.x}",
                abs(closestTip.x - spec.x) < 0.08f
            )
            assertTrue(
                "$label: active midi=$midi tip y=${closestTip.y} out of [$expectedTopY, ${expectedTopY + 0.14f}]",
                closestTip.y in expectedTopY..(expectedTopY + 0.14f)
            )
        }
    }

    @Test
    fun idleRestPoseIsSymmetricSmoothAndClearsBlackKeys() {
        val leftCtrl = HandRigController(loadRealGlb(StageHandSide.LEFT))
        val rightCtrl = HandRigController(loadRealGlb(StageHandSide.RIGHT))

        val rX = rightCtrl.update(1f / 60f, null, emptyList(), { 0f }, null, pedalActive = false, visible = true)
        leftCtrl.update(1f / 60f, null, emptyList(), { 0f }, rX, pedalActive = false, visible = true)

        assertValidEnvelopeAndClearance("LeftIdle", leftCtrl, idleHand = true)
        assertValidEnvelopeAndClearance("RightIdle", rightCtrl, idleHand = true)

        val lVerts = leftCtrl.sampleSkinnedVerticesWorld()
        val rVerts = rightCtrl.sampleSkinnedVerticesWorld()
        val lMinY = (0 until leftCtrl.asset.vertexCount).minOf { lVerts[it * 3 + 1] }
        val rMinY = (0 until rightCtrl.asset.vertexCount).minOf { rVerts[it * 3 + 1] }
        val lMaxY = (0 until leftCtrl.asset.vertexCount).maxOf { lVerts[it * 3 + 1] }
        val rMaxY = (0 until rightCtrl.asset.vertexCount).maxOf { rVerts[it * 3 + 1] }
        assertTrue("Left/Right idle height mismatch minY ($lMinY vs $rMinY)", abs(lMinY - rMinY) < 0.05f)
        assertTrue("Left/Right idle height mismatch maxY ($lMaxY vs $rMaxY)", abs(lMaxY - rMaxY) < 0.05f)
    }

    @Test
    fun furEliseOpeningPositionsRightE5AndIdleLeftCleanly() {
        val leftCtrl = HandRigController(loadRealGlb(StageHandSide.LEFT))
        val rightCtrl = HandRigController(loadRealGlb(StageHandSide.RIGHT))

        val rhPose = StageHandPose(
            hand = StageHandSide.RIGHT,
            wristX = StageMetrics.keySpec(76).x - 0.15f,
            wristY = StageMetrics.WHITE_KEY_TOP_Y + 0.40f,
            wristZ = StageMetrics.KEY_FRONT_Z + 1.20f,
            palmPitch = 0.02f,
            palmRoll = 0f,
            fingers = listOf(StageHandFingerTarget(finger = 4, midi = 76, isActive = true))
        )
        val lhPose = StageHandPose(
            hand = StageHandSide.LEFT,
            wristX = StageMetrics.keySpec(45).x + 0.25f,
            wristY = StageMetrics.WHITE_KEY_TOP_Y + 0.50f,
            wristZ = StageMetrics.KEY_FRONT_Z + 1.20f,
            palmPitch = 0.06f,
            palmRoll = 0f
        )

        val rX = rightCtrl.update(1f / 60f, rhPose, listOf(StageActiveKey(76, StageHandSide.RIGHT)), { 0f }, null, false, true)
        leftCtrl.update(1f / 60f, lhPose, emptyList(), { 0f }, rX, false, true)

        assertValidEnvelopeAndClearance("FurEliseRH", rightCtrl, idleHand = false, activeMidis = setOf(76))
        assertValidEnvelopeAndClearance("FurEliseLH", leftCtrl, idleHand = true)
    }

    @Test
    fun blackKeyChordsWithThumbOnBlackKeepNaturalEnvelope() {
        val leftCtrl = HandRigController(loadRealGlb(StageHandSide.LEFT))
        val rightCtrl = HandRigController(loadRealGlb(StageHandSide.RIGHT))

        // RH F#4(66)-A#4(70)-C#5(73), LH F#2(42)-C#3(49)-F#3(54)
        val rhMidis = mapOf(1 to 66, 3 to 70, 5 to 73)
        val lhMidis = mapOf(5 to 42, 2 to 49, 1 to 54)
        val rhPose = StageHandPose(
            hand = StageHandSide.RIGHT,
            wristX = StageMetrics.keySpec(70).x,
            wristY = StageMetrics.WHITE_KEY_TOP_Y + 0.40f + StageMetrics.BLACK_KEY_HEIGHT * 0.72f,
            wristZ = StageMetrics.KEY_FRONT_Z + 1.20f - 0.50f,
            palmPitch = 0.06f,
            palmRoll = 0.05f,
            spreadX = 1.08f,
            blackShift = -0.50f,
            fingers = rhMidis.map { (f, m) -> StageHandFingerTarget(finger = f, midi = m, isActive = true, isBlack = true) }
        )
        val lhPose = StageHandPose(
            hand = StageHandSide.LEFT,
            wristX = StageMetrics.keySpec(49).x,
            wristY = StageMetrics.WHITE_KEY_TOP_Y + 0.40f + StageMetrics.BLACK_KEY_HEIGHT * 0.72f,
            wristZ = StageMetrics.KEY_FRONT_Z + 1.20f - 0.50f,
            palmPitch = 0.06f,
            palmRoll = -0.05f,
            spreadX = 1.12f,
            blackShift = -0.50f,
            fingers = lhMidis.map { (f, m) -> StageHandFingerTarget(finger = f, midi = m, isActive = true, isBlack = true) }
        )

        val rX = rightCtrl.update(1f / 60f, rhPose, emptyList(), { 0f }, null, false, true)
        leftCtrl.update(1f / 60f, lhPose, emptyList(), { 0f }, rX, false, true)

        assertValidEnvelopeAndClearance("BlackChordRH", rightCtrl, idleHand = false, activeMidis = rhMidis.values.toSet())
        assertValidEnvelopeAndClearance("BlackChordLH", leftCtrl, idleHand = false, activeMidis = lhMidis.values.toSet())
    }

    @Test
    fun wideOctaveChordMaintainsNaturalSpreadAndContact() {
        val rightCtrl = HandRigController(loadRealGlb(StageHandSide.RIGHT))
        val rhPose = StageHandPose(
            hand = StageHandSide.RIGHT,
            wristX = (StageMetrics.keySpec(60).x + StageMetrics.keySpec(72).x) * 0.5f,
            wristY = StageMetrics.WHITE_KEY_TOP_Y + 0.37f,
            wristZ = StageMetrics.KEY_FRONT_Z + 1.10f,
            palmPitch = 0.02f,
            palmRoll = 0.05f,
            spreadX = 1.20f,
            fingers = listOf(
                StageHandFingerTarget(finger = 1, midi = 60, isActive = true),
                StageHandFingerTarget(finger = 5, midi = 72, isActive = true)
            )
        )
        rightCtrl.update(1f / 60f, rhPose, emptyList(), { 0f }, null, false, true)
        assertValidEnvelopeAndClearance("WideOctaveRH", rightCtrl, idleHand = false, activeMidis = setOf(60, 72))
    }
}
