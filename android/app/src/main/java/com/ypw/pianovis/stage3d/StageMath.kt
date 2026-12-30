package com.ypw.pianovis.stage3d

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Lightweight zero-dependency 3D math utilities for GLES 3.0 stage rendering and hand IK.
 * All 4x4 matrices use OpenGL / glTF column-major layout (`m[col * 4 + row]`).
 */
internal data class Vec3(val x: Float = 0f, val y: Float = 0f, val z: Float = 0f) {
    operator fun plus(o: Vec3) = Vec3(x + o.x, y + o.y, z + o.z)
    operator fun minus(o: Vec3) = Vec3(x - o.x, y - o.y, z - o.z)
    operator fun times(s: Float) = Vec3(x * s, y * s, z * s)
    operator fun unaryMinus() = Vec3(-x, -y, -z)

    fun dot(o: Vec3): Float = x * o.x + y * o.y + z * o.z
    fun cross(o: Vec3): Vec3 = Vec3(
        y * o.z - z * o.y,
        z * o.x - x * o.z,
        x * o.y - y * o.x
    )

    fun lengthSq(): Float = x * x + y * y + z * z
    fun length(): Float = sqrt(lengthSq())
    fun normalized(): Vec3 {
        val len = length()
        return if (len > 1e-6f) Vec3(x / len, y / len, z / len) else Vec3(0f, 1f, 0f)
    }

    companion object {
        val ZERO = Vec3(0f, 0f, 0f)
        val UP = Vec3(0f, 1f, 0f)
        fun distSq(a: Vec3, b: Vec3): Float {
            val dx = a.x - b.x
            val dy = a.y - b.y
            val dz = a.z - b.z
            return dx * dx + dy * dy + dz * dz
        }

        fun lerp(a: Vec3, b: Vec3, t: Float): Vec3 = Vec3(
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t,
            a.z + (b.z - a.z) * t
        )
    }
}

internal data class Quat(val x: Float = 0f, val y: Float = 0f, val z: Float = 0f, val w: Float = 1f) {
    operator fun times(o: Quat): Quat = Quat(
        w * o.x + x * o.w + y * o.z - z * o.y,
        w * o.y - x * o.z + y * o.w + z * o.x,
        w * o.z + x * o.y - y * o.x + z * o.w,
        w * o.w - x * o.x - y * o.y - z * o.z
    )

    fun normalized(): Quat {
        val len = sqrt(x * x + y * y + z * z + w * w)
        return if (len > 1e-6f) Quat(x / len, y / len, z / len, w / len) else IDENTITY
    }

    fun inverse(): Quat = Quat(-x, -y, -z, w).normalized()

    fun rotate(v: Vec3): Vec3 {
        val tx = 2f * (y * v.z - z * v.y)
        val ty = 2f * (z * v.x - x * v.z)
        val tz = 2f * (x * v.y - y * v.x)
        return Vec3(
            v.x + w * tx + (y * tz - z * ty),
            v.y + w * ty + (z * tx - x * tz),
            v.z + w * tz + (x * ty - y * tx)
        )
    }

    companion object {
        val IDENTITY = Quat(0f, 0f, 0f, 1f)

        fun fromAxisAngle(axis: Vec3, rad: Float): Quat {
            val n = axis.normalized()
            val half = rad * 0.5f
            val s = sin(half)
            return Quat(n.x * s, n.y * s, n.z * s, cos(half)).normalized()
        }

        fun fromEulerXYZ(pitchX: Float, yawY: Float, rollZ: Float): Quat {
            val qy = fromAxisAngle(Vec3(0f, 1f, 0f), yawY)
            val qx = fromAxisAngle(Vec3(1f, 0f, 0f), pitchX)
            val qz = fromAxisAngle(Vec3(0f, 0f, 1f), rollZ)
            return (qy * qx * qz).normalized()
        }

        fun shortestArc(from: Vec3, to: Vec3): Quat {
            val a = from.normalized()
            val b = to.normalized()
            val d = a.dot(b).coerceIn(-1f, 1f)
            if (d > 0.99999f) return IDENTITY
            if (d < -0.99999f) {
                var ortho = Vec3(1f, 0f, 0f).cross(a)
                if (ortho.lengthSq() < 1e-5f) ortho = Vec3(0f, 1f, 0f).cross(a)
                return fromAxisAngle(ortho, PI.toFloat())
            }
            val c = a.cross(b)
            return Quat(c.x, c.y, c.z, 1f + d).normalized()
        }
    }
}

internal object Mat4 {
    fun setIdentity(out: FloatArray) {
        out[0] = 1f; out[1] = 0f; out[2] = 0f; out[3] = 0f
        out[4] = 0f; out[5] = 1f; out[6] = 0f; out[7] = 0f
        out[8] = 0f; out[9] = 0f; out[10] = 1f; out[11] = 0f
        out[12] = 0f; out[13] = 0f; out[14] = 0f; out[15] = 1f
    }

    fun setTranslation(out: FloatArray, x: Float, y: Float, z: Float) {
        setIdentity(out)
        out[12] = x
        out[13] = y
        out[14] = z
    }

    fun setRotationX(out: FloatArray, rad: Float) {
        val c = cos(rad)
        val s = sin(rad)
        setIdentity(out)
        out[5] = c; out[6] = s
        out[9] = -s; out[10] = c
    }

    fun setTRS(out: FloatArray, pos: Vec3, quat: Quat, scale: Vec3) {
        val q = quat.normalized()
        val xx = q.x * q.x
        val yy = q.y * q.y
        val zz = q.z * q.z
        val xy = q.x * q.y
        val xz = q.x * q.z
        val yz = q.y * q.z
        val wx = q.w * q.x
        val wy = q.w * q.y
        val wz = q.w * q.z

        out[0] = (1f - 2f * (yy + zz)) * scale.x
        out[1] = (2f * (xy + wz)) * scale.x
        out[2] = (2f * (xz - wy)) * scale.x
        out[3] = 0f

        out[4] = (2f * (xy - wz)) * scale.y
        out[5] = (1f - 2f * (xx + zz)) * scale.y
        out[6] = (2f * (yz + wx)) * scale.y
        out[7] = 0f

        out[8] = (2f * (xz + wy)) * scale.z
        out[9] = (2f * (yz - wx)) * scale.z
        out[10] = (1f - 2f * (xx + yy)) * scale.z
        out[11] = 0f

        out[12] = pos.x
        out[13] = pos.y
        out[14] = pos.z
        out[15] = 1f
    }

    fun multiply(out: FloatArray, a: FloatArray, b: FloatArray) {
        for (col in 0 until 4) {
            val b0 = b[col * 4 + 0]
            val b1 = b[col * 4 + 1]
            val b2 = b[col * 4 + 2]
            val b3 = b[col * 4 + 3]
            out[col * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3
            out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3
            out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3
            out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3
        }
    }

    fun setPerspective(out: FloatArray, vFovDeg: Float, aspect: Float, zNear: Float, zFar: Float) {
        val f = 1f / tan((vFovDeg * PI / 180.0).toFloat() * 0.5f)
        val rangeInv = 1f / (zNear - zFar)
        out[0] = f / max(0.05f, aspect); out[1] = 0f; out[2] = 0f; out[3] = 0f
        out[4] = 0f; out[5] = f; out[6] = 0f; out[7] = 0f
        out[8] = 0f; out[9] = 0f; out[10] = (zNear + zFar) * rangeInv; out[11] = -1f
        out[12] = 0f; out[13] = 0f; out[14] = zNear * zFar * rangeInv * 2f; out[15] = 0f
    }

    fun setLookAt(out: FloatArray, eye: Vec3, target: Vec3, up: Vec3 = Vec3.UP) {
        val f = (target - eye).normalized()
        var s = f.cross(up)
        if (s.lengthSq() < 1e-6f) s = Vec3(1f, 0f, 0f) else s = s.normalized()
        val u = s.cross(f)

        out[0] = s.x; out[1] = u.x; out[2] = -f.x; out[3] = 0f
        out[4] = s.y; out[5] = u.y; out[6] = -f.y; out[7] = 0f
        out[8] = s.z; out[9] = u.z; out[10] = -f.z; out[11] = 0f
        out[12] = -s.dot(eye); out[13] = -u.dot(eye); out[14] = f.dot(eye); out[15] = 1f
    }

    fun invert4x4(out: FloatArray, m: FloatArray): Boolean {
        val a00 = m[0]; val a01 = m[1]; val a02 = m[2]; val a03 = m[3]
        val a10 = m[4]; val a11 = m[5]; val a12 = m[6]; val a13 = m[7]
        val a20 = m[8]; val a21 = m[9]; val a22 = m[10]; val a23 = m[11]
        val a30 = m[12]; val a31 = m[13]; val a32 = m[14]; val a33 = m[15]

        val b00 = a00 * a11 - a01 * a10
        val b01 = a00 * a12 - a02 * a10
        val b02 = a00 * a13 - a03 * a10
        val b03 = a01 * a12 - a02 * a11
        val b04 = a01 * a13 - a03 * a11
        val b05 = a02 * a13 - a03 * a12
        val b06 = a20 * a31 - a21 * a30
        val b07 = a20 * a32 - a22 * a30
        val b08 = a20 * a33 - a23 * a30
        val b09 = a21 * a32 - a22 * a31
        val b10 = a21 * a33 - a23 * a31
        val b11 = a22 * a33 - a23 * a32

        val det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06
        if (kotlin.math.abs(det) < 1e-10f) return false
        val invDet = 1f / det

        out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * invDet
        out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * invDet
        out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * invDet
        out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * invDet
        out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * invDet
        out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * invDet
        out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * invDet
        out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * invDet
        out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * invDet
        out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * invDet
        out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * invDet
        out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * invDet
        out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * invDet
        out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * invDet
        out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * invDet
        out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * invDet
        return true
    }

    fun transformPoint(m: FloatArray, x: Float, y: Float, z: Float, out: FloatArray) {
        val w = m[3] * x + m[7] * y + m[11] * z + m[15]
        val invW = if (kotlin.math.abs(w) > 1e-6f) 1f / w else 1f
        out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) * invW
        out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) * invW
        out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW
    }

    fun smoothstep(edge0: Float, edge1: Float, x: Float): Float {
        val denom = max(1e-6f, edge1 - edge0)
        val t = ((x - edge0) / denom).coerceIn(0f, 1f)
        return t * t * (3f - 2f * t)
    }
}
