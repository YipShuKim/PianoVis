package com.ypw.pianovis.stage3d

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Procedural tabletop 88-key grand piano geometry builder (NO legs, NO bottom pedal lyre),
 * matching iOS `PianoKeyboard3DNode.swift` & Web v2026.12.28.5 1:1.
 */
internal object PianoGeometry {
    class StaticMesh(
        val vertexData: FloatArray, // pos3 + norm3 (6 floats/vert)
        val indices: ShortArray
    ) {
        val indexCount: Int get() = indices.size
    }

    class KeyRestSlice(
        val spec: StageMetrics.KeySpec,
        val batchSlot: Int,
        val vertexStart: Int,
        val vertexCount: Int,
        val positions: FloatArray,
        val normals: FloatArray,
        val pivotY: Float,
        val maxDipAngle: Float,
        val leverArm: Float
    )

    class KeyBatchTemplate(
        val slices: List<KeyRestSlice>,
        val totalVertices: Int,
        val indices: ShortArray
    )

    class UnitBarTemplate(
        val px: FloatArray,
        val py: FloatArray,
        val pz: FloatArray,
        val nxW: FloatArray,
        val nyW: FloatArray,
        val nzW: FloatArray,
        val nxB: FloatArray,
        val nyB: FloatArray,
        val nzB: FloatArray,
        val u: FloatArray,
        val v: FloatArray,
        val indices: ShortArray
    ) {
        val vertexCount: Int get() = px.size
        val indexCount: Int get() = indices.size
    }

    private class BoxSpec(
        val width: Float,
        val height: Float,
        val length: Float,
        val chamfer: Float,
        val tx: Float,
        val ty: Float,
        val tz: Float
    )

    fun buildKeybedMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        val fullBodyW = totalW + 0.56f * 2f + 0.08f
        return buildMergedBoxes(
            listOf(
                BoxSpec(fullBodyW, 0.26f, StageMetrics.WHITE_KEY_DEPTH + 0.62f, 0.01f, 0f, -0.14f, 0.04f)
            )
        )
    }

    /**
     * Tabletop grand piano ebony cabinet: apron, front keyslip, rear fallboard, and curved cheek blocks.
     * Deliberately excludes legs and pedal lyre to match iOS & Web tabletop grand styling.
     */
    fun buildEbonyCabinetMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        val cheekW = 0.56f
        val fullBodyW = totalW + cheekW * 2f + 0.08f
        val keyBackZ = StageMetrics.KEY_BACK_Z
        val keyFrontZ = StageMetrics.KEY_FRONT_Z

        val posList = ArrayList<Float>(8000)
        val normList = ArrayList<Float>(8000)
        val idxList = ArrayList<Int>(4000)

        // Apron, front keyslip, rear fallboard
        val boxes = listOf(
            BoxSpec(fullBodyW + 0.08f, 0.34f, StageMetrics.WHITE_KEY_DEPTH + 0.72f, 0.02f, 0f, -0.42f, 0.06f),
            BoxSpec(totalW + 0.08f, 0.22f, 0.14f, 0.015f, 0f, 0.005f, keyFrontZ + 0.08f),
            BoxSpec(totalW + 0.10f, 0.22f, 0.16f, 0.018f, 0f, 0.31f, keyBackZ - 0.10f)
        )
        for (b in boxes) appendChamferedBox(b, posList, normList, idxList)

        // Sculpted curved left & right cheek blocks
        val cheekOffsetX = totalW * 0.5f + cheekW * 0.5f + 0.04f
        appendCheekBlock(-cheekOffsetX, cheekW, posList, normList, idxList)
        appendCheekBlock(cheekOffsetX, cheekW, posList, normList, idxList)

        return packStaticMesh(posList, normList, idxList)
    }

    fun buildGoldTrimMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        return buildMergedBoxes(
            listOf(
                BoxSpec(totalW + 0.08f, 0.016f, 0.018f, 0.003f, 0f, 0.115f, StageMetrics.KEY_FRONT_Z + 0.145f),
                BoxSpec(totalW + 0.08f, 0.012f, 0.016f, 0.003f, 0f, 0.414f, StageMetrics.KEY_BACK_Z - 0.016f)
            )
        )
    }

    fun buildCrimsonFeltMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        return buildMergedBoxes(
            listOf(
                BoxSpec(
                    totalW + 0.04f,
                    0.056f,
                    0.068f,
                    0.010f,
                    0f,
                    StageMetrics.WHITE_KEY_TOP_Y + 0.026f,
                    StageMetrics.KEY_BACK_Z - 0.012f
                )
            )
        )
    }

    fun buildDamperRailMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        val keyBackZ = StageMetrics.KEY_BACK_Z
        val baseY = StageMetrics.WHITE_KEY_TOP_Y
        val boxes = ArrayList<BoxSpec>(10)
        boxes.add(BoxSpec(totalW + 0.04f, 0.028f, 0.024f, 0.005f, 0f, baseY + 0.046f, keyBackZ - 0.010f))
        val bracketCount = 9
        for (i in 0 until bracketCount) {
            val t = i.toFloat() / (bracketCount - 1) - 0.5f
            boxes.add(
                BoxSpec(0.048f, 0.050f, 0.028f, 0.005f, t * totalW * 0.94f, baseY + 0.044f, keyBackZ - 0.012f)
            )
        }
        return buildMergedBoxes(boxes)
    }

    fun buildDamperGlowLipMesh(): StaticMesh {
        val totalW = StageMetrics.KEYBOARD_TOTAL_WIDTH
        return buildMergedBoxes(
            listOf(
                BoxSpec(
                    totalW + 0.04f,
                    0.010f,
                    0.012f,
                    0.003f,
                    0f,
                    StageMetrics.WHITE_KEY_TOP_Y + 0.058f,
                    StageMetrics.KEY_BACK_Z + 0.002f
                )
            )
        )
    }

    fun buildKeyBatchTemplate(isBlack: Boolean): KeyBatchTemplate {
        val specs = StageMetrics.allKeySpecs.filter { it.isBlack == isBlack }
        val slices = ArrayList<KeyRestSlice>(specs.size)
        val idxList = ArrayList<Short>(specs.size * 300)
        var vertCursor = 0

        for ((slot, spec) in specs.withIndex()) {
            val pList = ArrayList<Float>(300)
            val nList = ArrayList<Float>(300)
            val localIdx = ArrayList<Int>(300)
            val pivotY = if (isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y
            val box = if (isBlack) {
                BoxSpec(
                    StageMetrics.BLACK_KEY_WIDTH,
                    StageMetrics.BLACK_KEY_HEIGHT + 0.04f,
                    StageMetrics.BLACK_KEY_DEPTH,
                    0.013f,
                    spec.x,
                    pivotY - (StageMetrics.BLACK_KEY_HEIGHT + 0.04f) * 0.5f,
                    StageMetrics.KEY_BACK_Z + StageMetrics.BLACK_KEY_DEPTH * 0.5f
                )
            } else {
                BoxSpec(
                    StageMetrics.WHITE_KEY_WIDTH,
                    StageMetrics.WHITE_KEY_HEIGHT,
                    StageMetrics.WHITE_KEY_DEPTH,
                    0.011f,
                    spec.x,
                    pivotY - StageMetrics.WHITE_KEY_HEIGHT * 0.5f,
                    StageMetrics.KEY_BACK_Z + StageMetrics.WHITE_KEY_DEPTH * 0.5f
                )
            }
            appendChamferedBox(box, pList, nList, localIdx)
            val vCount = pList.size / 3
            for (li in localIdx) idxList.add((vertCursor + li).toShort())
            val maxDip = if (isBlack) 0.076f else 0.082f
            val lever = if (isBlack) {
                StageMetrics.BLACK_KEY_CENTER_Z + 0.24f - StageMetrics.KEY_BACK_Z
            } else {
                StageMetrics.KEY_FRONT_Z - 0.34f - StageMetrics.KEY_BACK_Z
            }
            slices.add(
                KeyRestSlice(
                    spec = spec,
                    batchSlot = slot,
                    vertexStart = vertCursor,
                    vertexCount = vCount,
                    positions = pList.toFloatArray(),
                    normals = nList.toFloatArray(),
                    pivotY = pivotY,
                    maxDipAngle = maxDip,
                    leverArm = lever
                )
            )
            vertCursor += vCount
        }
        return KeyBatchTemplate(slices, vertCursor, idxList.toShortArray())
    }

    /**
     * Exact curved-shoulder chamfered glass waterfall note bar template matching iOS `WaterfallNotes3DNode`.
     */
    fun buildUnitBarTemplate(): UnitBarTemplate {
        val hw = 0.5f
        val b = 0.12f
        val shoulderY = 1.0f - b * 1.4f
        val profile = ArrayList<Pair<Float, Float>>(8)
        profile.add(-hw to 0f)
        profile.add(hw to 0f)
        profile.add(hw to shoulderY)
        val steps = 2
        for (s in 1..steps) {
            val t = s.toFloat() / steps
            val omt = 1f - t
            profile.add(
                (omt * omt * hw + 2f * omt * t * hw + t * t * (hw - b)) to
                    (omt * omt * shoulderY + 2f * omt * t * 1f + t * t * 1f)
            )
        }
        profile.add((-hw + b) to 1f)
        for (s in 1..steps) {
            val t = s.toFloat() / steps
            val omt = 1f - t
            profile.add(
                (omt * omt * (-hw + b) + 2f * omt * t * (-hw) + t * t * (-hw)) to
                    (omt * omt * 1f + 2f * omt * t * 1f + t * t * shoulderY)
            )
        }

        val nPts = profile.size
        val pos = ArrayList<Vec3>()
        val norm = ArrayList<Vec3>()
        val uvs = ArrayList<Pair<Float, Float>>()
        val inds = ArrayList<Short>()

        fun addQuad(
            p0: Vec3, n0: Vec3, uv0: Pair<Float, Float>,
            p1: Vec3, n1: Vec3, uv1: Pair<Float, Float>,
            p2: Vec3, n2: Vec3, uv2: Pair<Float, Float>,
            p3: Vec3, n3: Vec3, uv3: Pair<Float, Float>
        ) {
            val base = pos.size.toShort()
            pos.add(p0); pos.add(p1); pos.add(p2); pos.add(p3)
            norm.add(n0); norm.add(n1); norm.add(n2); norm.add(n3)
            uvs.add(uv0); uvs.add(uv1); uvs.add(uv2); uvs.add(uv3)
            inds.add(base); inds.add((base + 1).toShort()); inds.add((base + 2).toShort())
            inds.add(base); inds.add((base + 2).toShort()); inds.add((base + 3).toShort())
        }

        val edgeNorms = Array(nPts) { i ->
            val a = profile[i]
            val c = profile[(i + 1) % nPts]
            val dx = c.first - a.first
            val dy = c.second - a.second
            val len = max(1e-6f, hypot(dx, dy))
            (dy / len) to (-dx / len)
        }

        for (i in 0 until nPts) {
            val j = (i + 1) % nPts
            val a = profile[i]
            val c = profile[j]
            val prevE = edgeNorms[(i - 1 + nPts) % nPts]
            val currE = edgeNorms[i]
            val nextE = edgeNorms[j]

            fun smooth(e1: Pair<Float, Float>, e2: Pair<Float, Float>): Vec3 {
                val d = e1.first * e2.first + e1.second * e2.second
                return if (d > 0.65f) {
                    Vec3(e1.first + e2.first, e1.second + e2.second, 0f).normalized()
                } else {
                    Vec3(e2.first, e2.second, 0f)
                }
            }
            val na = smooth(prevE, currE)
            val nc = smooth(currE, nextE)

            addQuad(
                Vec3(a.first, a.second, 0f), na, a.second to 0f,
                Vec3(a.first, a.second, -1f), na, a.second to 1f,
                Vec3(c.first, c.second, -1f), nc, c.second to 1f,
                Vec3(c.first, c.second, 0f), nc, c.second to 0f
            )
        }

        // Front cap (z = 0, normal +Z)
        val fCenter = pos.size.toShort()
        pos.add(Vec3(0f, 0.5f, 0f)); norm.add(Vec3(0f, 0f, 1f)); uvs.add(0.5f to 0f)
        val fRing = pos.size.toShort()
        for (pt in profile) {
            pos.add(Vec3(pt.first, pt.second, 0f)); norm.add(Vec3(0f, 0f, 1f)); uvs.add(pt.second to 0f)
        }
        for (i in 0 until nPts) {
            val next = (i + 1) % nPts
            inds.add(fCenter); inds.add((fRing + i).toShort()); inds.add((fRing + next).toShort())
        }

        // Back cap (z = -1, normal -Z)
        val bCenter = pos.size.toShort()
        pos.add(Vec3(0f, 0.5f, -1f)); norm.add(Vec3(0f, 0f, -1f)); uvs.add(0.5f to 1f)
        val bRing = pos.size.toShort()
        for (pt in profile) {
            pos.add(Vec3(pt.first, pt.second, -1f)); norm.add(Vec3(0f, 0f, -1f)); uvs.add(pt.second to 1f)
        }
        for (i in 0 until nPts) {
            val next = (i + 1) % nPts
            inds.add(bCenter); inds.add((bRing + next).toShort()); inds.add((bRing + i).toShort())
        }

        fun scaleNorm(n: Vec3, w: Float, h: Float): Vec3 {
            val sx = n.x / max(1e-5f, w)
            val sy = n.y / max(1e-5f, h)
            val lenSq = sx * sx + sy * sy + n.z * n.z
            return if (lenSq > 1e-12f) {
                val inv = 1f / sqrt(lenSq)
                Vec3(sx * inv, sy * inv, n.z * inv)
            } else n
        }

        val count = pos.size
        val px = FloatArray(count); val py = FloatArray(count); val pz = FloatArray(count)
        val nxW = FloatArray(count); val nyW = FloatArray(count); val nzW = FloatArray(count)
        val nxB = FloatArray(count); val nyB = FloatArray(count); val nzB = FloatArray(count)
        val uArr = FloatArray(count); val vArr = FloatArray(count)
        for (i in 0 until count) {
            px[i] = pos[i].x; py[i] = pos[i].y; pz[i] = pos[i].z
            val nw = scaleNorm(norm[i], 0.198f, 0.130f)
            val nb = scaleNorm(norm[i], 0.125f, 0.145f)
            nxW[i] = nw.x; nyW[i] = nw.y; nzW[i] = nw.z
            nxB[i] = nb.x; nyB[i] = nb.y; nzB[i] = nb.z
            uArr[i] = uvs[i].first; vArr[i] = uvs[i].second
        }
        return UnitBarTemplate(px, py, pz, nxW, nyW, nzW, nxB, nyB, nzB, uArr, vArr, inds.toShortArray())
    }

    private fun appendCheekBlock(
        centerX: Float,
        widthX: Float,
        posList: MutableList<Float>,
        normList: MutableList<Float>,
        idxList: MutableList<Int>
    ) {
        val czBack = StageMetrics.KEY_BACK_Z - 0.32f
        val czFront = StageMetrics.KEY_FRONT_Z + 0.16f
        val hx = widthX * 0.5f

        // Smooth curved side profile (z, y) matching iOS UIBezierPath cheek block
        val pts = ArrayList<Pair<Float, Float>>(24)
        pts.add(czBack to -0.26f)
        pts.add(czFront to -0.26f)
        pts.add(czFront to 0.28f)
        // Front rounded shoulder quad curve: (czFront, 0.28) -> (czFront-0.08, 0.40) -> (czFront-0.38, 0.42)
        for (s in 1..6) {
            val t = s / 6f
            val omt = 1f - t
            val z = omt * omt * czFront + 2f * omt * t * (czFront - 0.08f) + t * t * (czFront - 0.38f)
            val y = omt * omt * 0.28f + 2f * omt * t * 0.40f + t * t * 0.42f
            pts.add(z to y)
        }
        pts.add((czBack + 0.65f) to 0.56f)
        // Rear graceful arc: (czBack+0.65, 0.56) -> (czBack+0.30, 0.64) -> (czBack, 0.64)
        for (s in 1..5) {
            val t = s / 5f
            val omt = 1f - t
            val z = omt * omt * (czBack + 0.65f) + 2f * omt * t * (czBack + 0.30f) + t * t * czBack
            val y = omt * omt * 0.56f + 2f * omt * t * 0.64f + t * t * 0.64f
            pts.add(z to y)
        }

        val xL = centerX - hx
        val xR = centerX + hx
        val n = pts.size

        fun emitV(x: Float, y: Float, z: Float, nx: Float, ny: Float, nz: Float): Int {
            val i = posList.size / 3
            posList.add(x); posList.add(y); posList.add(z)
            normList.add(nx); normList.add(ny); normList.add(nz)
            return i
        }

        // Left & right side caps (fan around polygon centroid)
        var czMean = 0f
        var cyMean = 0f
        for (p in pts) { czMean += p.first; cyMean += p.second }
        czMean /= n; cyMean /= n

        val cR = emitV(xR, cyMean, czMean, 1f, 0f, 0f)
        val ringR = IntArray(n) { k -> emitV(xR, pts[k].second, pts[k].first, 1f, 0f, 0f) }
        for (k in 0 until n) {
            val nk = (k + 1) % n
            idxList.add(cR); idxList.add(ringR[nk]); idxList.add(ringR[k])
        }

        val cL = emitV(xL, cyMean, czMean, -1f, 0f, 0f)
        val ringL = IntArray(n) { k -> emitV(xL, pts[k].second, pts[k].first, -1f, 0f, 0f) }
        for (k in 0 until n) {
            val nk = (k + 1) % n
            idxList.add(cL); idxList.add(ringL[k]); idxList.add(ringL[nk])
        }

        // Perimeter quads with outward normals in YZ plane
        for (k in 0 until n) {
            val nk = (k + 1) % n
            val a = pts[k]
            val b = pts[nk]
            val dz = b.first - a.first
            val dy = b.second - a.second
            val len = max(1e-6f, hypot(dz, dy))
            // Outward normal for CCW in (z,y): (dy, -dz)
            val ny = dz / len
            val nz = -dy / len
            val v0 = emitV(xL, a.second, a.first, 0f, ny, nz)
            val v1 = emitV(xR, a.second, a.first, 0f, ny, nz)
            val v2 = emitV(xR, b.second, b.first, 0f, ny, nz)
            val v3 = emitV(xL, b.second, b.first, 0f, ny, nz)
            idxList.add(v0); idxList.add(v2); idxList.add(v1)
            idxList.add(v0); idxList.add(v3); idxList.add(v2)
        }
    }

    private fun buildMergedBoxes(specs: List<BoxSpec>): StaticMesh {
        val posList = ArrayList<Float>(specs.size * 300)
        val normList = ArrayList<Float>(specs.size * 300)
        val idxList = ArrayList<Int>(specs.size * 300)
        for (s in specs) appendChamferedBox(s, posList, normList, idxList)
        return packStaticMesh(posList, normList, idxList)
    }

    private fun packStaticMesh(posList: List<Float>, normList: List<Float>, idxList: List<Int>): StaticMesh {
        val vCount = posList.size / 3
        val vd = FloatArray(vCount * 6)
        for (i in 0 until vCount) {
            val s = i * 3
            val d = i * 6
            vd[d + 0] = posList[s + 0]
            vd[d + 1] = posList[s + 1]
            vd[d + 2] = posList[s + 2]
            vd[d + 3] = normList[s + 0]
            vd[d + 4] = normList[s + 1]
            vd[d + 5] = normList[s + 2]
        }
        val idxs = ShortArray(idxList.size) { idxList[it].toShort() }
        return StaticMesh(vd, idxs)
    }

    private fun appendChamferedBox(
        spec: BoxSpec,
        positions: MutableList<Float>,
        normals: MutableList<Float>,
        indices: MutableList<Int>
    ) {
        val hx = spec.width * 0.5f
        val hy = spec.height * 0.5f
        val hz = spec.length * 0.5f
        val r = max(0f, min(spec.chamfer, min(hx, min(hy, hz)) * 0.45f))
        val ix = max(0f, hx - r)
        val iy = max(0f, hy - r)
        val iz = max(0f, hz - r)

        fun emitV(p: Vec3, n: Vec3): Int {
            val idx = positions.size / 3
            positions.add(p.x + spec.tx)
            positions.add(p.y + spec.ty)
            positions.add(p.z + spec.tz)
            val nn = n.normalized()
            normals.add(nn.x); normals.add(nn.y); normals.add(nn.z)
            return idx
        }

        fun emitTri(p0: Vec3, n0: Vec3, p1: Vec3, n1: Vec3, p2: Vec3, n2: Vec3) {
            val cross = (p1 - p0).cross(p2 - p0)
            if (cross.lengthSq() < 1e-16f) return
            val outward = n0 + n1 + n2
            val v0 = emitV(p0, n0)
            val v1 = emitV(p1, n1)
            val v2 = emitV(p2, n2)
            if (cross.dot(outward) < 0f) {
                indices.add(v0); indices.add(v2); indices.add(v1)
            } else {
                indices.add(v0); indices.add(v1); indices.add(v2)
            }
        }

        fun emitQuad(p0: Vec3, n0: Vec3, p1: Vec3, n1: Vec3, p2: Vec3, n2: Vec3, p3: Vec3, n3: Vec3) {
            emitTri(p0, n0, p1, n1, p2, n2)
            emitTri(p0, n0, p2, n2, p3, n3)
        }

        val innerArr = floatArrayOf(ix, iy, iz)
        val outerArr = floatArrayOf(hx, hy, hz)
        fun vecWith(a: Int, av: Float, b: Int, bv: Float, c: Int, cv: Float): Vec3 {
            val f = floatArrayOf(0f, 0f, 0f)
            f[a] = av; f[b] = bv; f[c] = cv
            return Vec3(f[0], f[1], f[2])
        }

        val signs = floatArrayOf(-1f, 1f)
        // 1. Six flat faces
        for (axis in 0..2) {
            val u = (axis + 1) % 3
            val v = (axis + 2) % 3
            val iu = innerArr[u]; val iv = innerArr[v]; val oF = outerArr[axis]
            for (s in signs) {
                val n = vecWith(axis, s, u, 0f, v, 0f)
                val p0 = vecWith(axis, s * oF, u, -iu, v, -iv)
                val p1 = vecWith(axis, s * oF, u, iu, v, -iv)
                val p2 = vecWith(axis, s * oF, u, iu, v, iv)
                val p3 = vecWith(axis, s * oF, u, -iu, v, iv)
                emitQuad(p0, n, p1, n, p2, n, p3, n)
            }
        }

        if (r <= 0.0005f) return

        // 2. Twelve rounded edge fillets (1 segment per 90° for clean beveled sheen with low vertex overhead)
        val edgeSegs = 2
        for (eAxis in 0..2) {
            val aAxis = (eAxis + 1) % 3
            val bAxis = (eAxis + 2) % 3
            val ie = innerArr[eAxis]; val ia = innerArr[aAxis]; val ib = innerArr[bAxis]
            for (sa in signs) {
                for (sb in signs) {
                    val endNeg = vecWith(eAxis, -ie, aAxis, sa * ia, bAxis, sb * ib)
                    val endPos = vecWith(eAxis, ie, aAxis, sa * ia, bAxis, sb * ib)
                    for (step in 0 until edgeSegs) {
                        val t0 = (step.toFloat() / edgeSegs) * (PI.toFloat() * 0.5f)
                        val t1 = ((step + 1).toFloat() / edgeSegs) * (PI.toFloat() * 0.5f)
                        val n0 = vecWith(eAxis, 0f, aAxis, sa * cos(t0), bAxis, sb * sin(t0))
                        val n1 = vecWith(eAxis, 0f, aAxis, sa * cos(t1), bAxis, sb * sin(t1))
                        emitQuad(
                            endNeg + n0 * r, n0,
                            endPos + n0 * r, n0,
                            endPos + n1 * r, n1,
                            endNeg + n1 * r, n1
                        )
                    }
                }
            }
        }

        // 3. Eight seamless spherical octant corners
        for (sx in signs) {
            for (sy in signs) {
                for (sz in signs) {
                    val center = Vec3(sx * ix, sy * iy, sz * iz)
                    fun cornerN(i: Int, j: Int): Vec3 {
                        val k = edgeSegs - i - j
                        return Vec3(i * sx, j * sy, k * sz).normalized()
                    }
                    for (i in 0 until edgeSegs) {
                        for (j in 0 until (edgeSegs - i)) {
                            val na = cornerN(i, j)
                            val nb = cornerN(i + 1, j)
                            val nc = cornerN(i, j + 1)
                            emitTri(center + na * r, na, center + nb * r, nb, center + nc * r, nc)
                        }
                    }
                    for (i in 0 until (edgeSegs - 1)) {
                        for (j in 0 until (edgeSegs - 1 - i)) {
                            val na = cornerN(i + 1, j)
                            val nb = cornerN(i + 1, j + 1)
                            val nc = cornerN(i, j + 1)
                            emitTri(center + na * r, na, center + nb * r, nb, center + nc * r, nc)
                        }
                    }
                }
            }
        }
    }
}
