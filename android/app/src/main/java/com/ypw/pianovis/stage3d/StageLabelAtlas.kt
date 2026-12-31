package com.ypw.pianovis.stage3d

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.opengl.GLES30
import android.opengl.GLUtils
import android.util.Log
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/**
 * Pure Android Canvas + Bitmap texture & dynamic badge atlas generator.
 * Pre-rasterizes all static textures once on GL init and uploads dynamic pill glyphs
 * only on cache miss (zero steady-state GC / Bitmap allocations per frame).
 */
internal object StageLabelAtlas {
    private const val TAG = "StageLabelAtlas"

    const val KEY_LABEL_GRID = 8
    const val KEY_LABEL_CELL = 128
    const val KEY_LABEL_SIZE = KEY_LABEL_GRID * KEY_LABEL_CELL // 1024

    const val FINGER_ATLAS_COLS = 5
    const val FINGER_ATLAS_ROWS = 4
    private const val FINGER_CELL_PX = 128

    fun createWhiteKeyLabelBitmap(mode: StageKeyLabelMode): Bitmap {
        val bmp = Bitmap.createBitmap(KEY_LABEL_SIZE, KEY_LABEL_SIZE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        bmp.eraseColor(Color.TRANSPARENT)

        val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(255, 200, 151, 50)
            style = Paint.Style.FILL
        }
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }

        for (spec in StageMetrics.allKeySpecs) {
            if (spec.isBlack) continue
            val q = spec.whiteIndex
            val col = q % KEY_LABEL_GRID
            val row = q / KEY_LABEL_GRID
            val ox = col * KEY_LABEL_CELL.toFloat()
            val oy = row * KEY_LABEL_CELL.toFloat()
            val isMiddleC = spec.midi == 60
            val text = if (mode == StageKeyLabelMode.SOLFEGE) {
                StageMetrics.solfegeLabel(spec.midi)
            } else {
                StageMetrics.noteLabel(spec.midi)
            }

            if (isMiddleC) {
                canvas.drawCircle(ox + 64f, oy + 28f, 10f, dotPaint)
            }

            textPaint.textSize = if (text.length > 2) 42f else 52f
            textPaint.color = if (isMiddleC) {
                Color.argb(255, 110, 69, 6)
            } else {
                Color.argb(240, 20, 24, 34)
            }
            val fm = textPaint.fontMetrics
            val centerY = if (isMiddleC) {
                oy + 78f - (fm.ascent + fm.descent) * 0.5f
            } else {
                oy + KEY_LABEL_CELL * 0.5f - (fm.ascent + fm.descent) * 0.5f
            }
            canvas.drawText(text, ox + KEY_LABEL_CELL * 0.5f, centerY, textPaint)
        }
        return bmp
    }

    fun createNameplateBitmap(): Bitmap {
        val w = 1024
        val h = 160
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        bmp.eraseColor(Color.TRANSPARENT)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            textSize = 86f
            letterSpacing = 0.22f
            color = Color.argb(255, 240, 214, 146) // #F0D692 luminous champagne gold
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        }
        val fm = paint.fontMetrics
        val baseline = h * 0.5f - (fm.ascent + fm.descent) * 0.5f
        canvas.drawText("PIANOVIS", w * 0.5f, baseline, paint)
        return bmp
    }

    fun createRippleBitmap(): Bitmap {
        val size = 256
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        bmp.eraseColor(Color.TRANSPARENT)

        val c = size * 0.5f
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = RadialGradient(
                c, c, size * 0.48f,
                intArrayOf(
                    Color.argb(46, 255, 255, 255),
                    Color.argb(24, 255, 255, 255),
                    Color.argb(115, 255, 255, 255),
                    Color.argb(36, 255, 255, 255),
                    Color.argb(0, 255, 255, 255)
                ),
                floatArrayOf(0f, 0.42f, 0.70f, 0.86f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawCircle(c, c, size * 0.48f, paint)
        return bmp
    }

    fun createSparkBitmap(): Bitmap {
        val size = 128
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        bmp.eraseColor(Color.TRANSPARENT)
        val c = size * 0.5f
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = RadialGradient(
                c, c, c,
                intArrayOf(
                    Color.argb(255, 255, 255, 255),
                    Color.argb(188, 255, 255, 255),
                    Color.argb(52, 255, 255, 255),
                    Color.argb(0, 255, 255, 255)
                ),
                floatArrayOf(0f, 0.32f, 0.68f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawCircle(c, c, c, paint)
        return bmp
    }

    fun createBackdropBitmap(isDark: Boolean): Bitmap {
        val w = 2048
        val h = 256
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val bgColors = if (isDark) {
            intArrayOf(
                Color.rgb(6, 8, 14),
                Color.rgb(6, 8, 14),
                Color.rgb(5, 7, 12),
                Color.rgb(4, 5, 9)
            )
        } else {
            intArrayOf(
                Color.rgb(230, 234, 242), // #E6EAF2 cool silver-slate studio (matches iOS)
                Color.rgb(226, 231, 240), // #E2E7F0
                Color.rgb(221, 227, 238), // #DDE3EE
                Color.rgb(216, 223, 235)  // #D8DFEB
            )
        }
        val bgPaint = Paint().apply {
            shader = LinearGradient(
                0f, 0f, 0f, h.toFloat(),
                bgColors,
                floatArrayOf(0f, 0.22f, 0.85f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), bgPaint)

        val runwayW = StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.30f
        val halfW = runwayW * 0.5f
        fun toPxX(worldX: Float): Float = ((worldX + halfW) / runwayW) * w

        val lanePaint = Paint().apply {
            color = if (isDark) Color.argb(96, 3, 5, 10) else Color.argb(158, 197, 206, 221)
            style = Paint.Style.FILL
        }
        for (spec in StageMetrics.allKeySpecs) {
            if (!spec.isBlack) continue
            val laneW = spec.width * 0.98f
            val x0 = toPxX(spec.x - laneW * 0.5f)
            val x1 = toPxX(spec.x + laneW * 0.5f)
            canvas.drawRect(x0, 0f, max(x0 + 1f, x1), h.toFloat(), lanePaint)
        }

        val dividerPaint = Paint().apply {
            color = if (isDark) Color.argb(42, 148, 163, 184) else Color.argb(104, 148, 163, 184)
            style = Paint.Style.FILL
        }
        for (spec in StageMetrics.allKeySpecs) {
            if (spec.isBlack || spec.midi % 12 != 0) continue
            val cx = spec.x - spec.width * 0.5f - 0.006f
            val x0 = toPxX(cx - 0.007f)
            val pw = max(1.5f, toPxX(cx + 0.007f) - x0)
            canvas.drawRect(x0, 0f, x0 + pw, h.toFloat(), dividerPaint)
        }
        return bmp
    }

    fun createFingerBadgeAtlasBitmap(): Bitmap {
        val w = FINGER_CELL_PX * FINGER_ATLAS_COLS
        val h = FINGER_CELL_PX * FINGER_ATLAS_ROWS
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        bmp.eraseColor(Color.TRANSPARENT)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        val innerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 3.5f
        }
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            textSize = 68f
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val rect = RectF()
        val innerRect = RectF()

        for (row in 0 until FINGER_ATLAS_ROWS) {
            val isRight = row % 2 == 1
            val isShift = row >= 2
            fillPaint.color = if (isShift) {
                if (isRight) Color.argb(240, 26, 20, 8) else Color.argb(240, 6, 24, 34)
            } else {
                if (isRight) Color.argb(226, 28, 17, 3) else Color.argb(226, 4, 22, 34)
            }
            val handStroke = if (isRight) Color.argb(242, 253, 224, 71) else Color.argb(242, 125, 211, 252)
            strokePaint.color = if (isShift) Color.argb(255, 45, 212, 191) else handStroke
            strokePaint.strokeWidth = if (isShift) 8f else 6f
            innerPaint.color = if (isRight) Color.argb(224, 253, 224, 71) else Color.argb(224, 125, 211, 252)
            textPaint.color = when {
                isShift -> Color.rgb(204, 251, 241)
                isRight -> Color.rgb(254, 243, 199)
                else -> Color.rgb(224, 242, 254)
            }

            for (col in 0 until FINGER_ATLAS_COLS) {
                val ox = col * FINGER_CELL_PX.toFloat()
                val oy = row * FINGER_CELL_PX.toFloat()
                rect.set(ox + 8f, oy + 8f, ox + FINGER_CELL_PX - 8f, oy + FINGER_CELL_PX - 8f)
                val rad = rect.height() * 0.5f
                canvas.drawRoundRect(rect, rad, rad, fillPaint)
                canvas.drawRoundRect(rect, rad, rad, strokePaint)
                if (isShift) {
                    innerRect.set(rect.left + 11f, rect.top + 11f, rect.right - 11f, rect.bottom - 11f)
                    canvas.drawOval(innerRect, innerPaint)
                }
                val fm = textPaint.fontMetrics
                val baseline = oy + FINGER_CELL_PX * 0.5f - (fm.ascent + fm.descent) * 0.5f
                canvas.drawText("${col + 1}", ox + FINGER_CELL_PX * 0.5f, baseline, textPaint)
            }
        }
        return bmp
    }

    fun uploadTexture(bitmap: Bitmap, clamp: Boolean = true, mipmap: Boolean = false): Int {
        val ids = IntArray(1)
        GLES30.glGenTextures(1, ids, 0)
        val texId = ids[0]
        if (texId == 0) {
            Log.w(TAG, "glGenTextures returned 0")
            return 0
        }
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, texId)
        val wrap = if (clamp) GLES30.GL_CLAMP_TO_EDGE else GLES30.GL_REPEAT
        GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_S, wrap)
        GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_WRAP_T, wrap)
        GLES30.glTexParameteri(
            GLES30.GL_TEXTURE_2D,
            GLES30.GL_TEXTURE_MIN_FILTER,
            if (mipmap) GLES30.GL_LINEAR_MIPMAP_LINEAR else GLES30.GL_LINEAR
        )
        GLES30.glTexParameteri(GLES30.GL_TEXTURE_2D, GLES30.GL_TEXTURE_MAG_FILTER, GLES30.GL_LINEAR)
        GLUtils.texImage2D(GLES30.GL_TEXTURE_2D, 0, bitmap, 0)
        if (mipmap) {
            GLES30.glGenerateMipmap(GLES30.GL_TEXTURE_2D)
        }
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, 0)
        return texId
    }

    data class AtlasUV(
        val u0: Float,
        val u1: Float,
        val v0: Float,
        val v1: Float,
        val aspect: Float
    )

    /**
     * Reusable single-texture dynamic pill badge atlas for solfège, note pitch, jianpu,
     * and chord symbols. Allocates a single backing GL texture and one small reusable
     * scratch Canvas/Bitmap, causing zero per-frame allocations once labels are cached.
     */
    class DynamicBadgeAtlas {
        private val atlasWidth = 1024
        private val atlasHeight = 1024
        private val rowHeight = 80
        private val pad = 4

        var textureId: Int = 0
            private set

        private var cursorX = pad
        private var cursorY = pad
        private val entries = LinkedHashMap<String, AtlasUV>(128)
        private val scratchBitmap: Bitmap = Bitmap.createBitmap(320, rowHeight, Bitmap.Config.ARGB_8888)
        private val scratchCanvas: Canvas = Canvas(scratchBitmap)
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 4f
        }
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        private val pillRect = RectF()
        private var clearBitmap: Bitmap? = null

        fun ensureGlTexture() {
            if (textureId != 0) return
            val empty = Bitmap.createBitmap(atlasWidth, atlasHeight, Bitmap.Config.ARGB_8888)
            empty.eraseColor(Color.TRANSPARENT)
            textureId = uploadTexture(empty, clamp = true, mipmap = false)
            empty.recycle()
            cursorX = pad
            cursorY = pad
            entries.clear()
        }

        fun reset() {
            if (entries.isEmpty() && cursorX == pad && cursorY == pad) return
            entries.clear()
            cursorX = pad
            cursorY = pad
            if (textureId != 0) {
                val cb = clearBitmap ?: Bitmap.createBitmap(atlasWidth, atlasHeight, Bitmap.Config.ARGB_8888).also {
                    it.eraseColor(Color.TRANSPARENT)
                    clearBitmap = it
                }
                GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, textureId)
                GLUtils.texSubImage2D(GLES30.GL_TEXTURE_2D, 0, 0, 0, cb)
                GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, 0)
            }
        }

        fun entryFor(key: String, isRight: Boolean, text: String): AtlasUV? {
            entries[key]?.let { return it }
            ensureGlTexture()
            if (textureId == 0) return null

            val fontSize = when {
                text.length <= 1 -> 44f
                text.length <= 2 -> 36f
                else -> 30f
            }
            textPaint.textSize = fontSize
            val textW = textPaint.measureText(text)
            val widthPx = max(rowHeight, min(320, ceil(textW + 32f).toInt()))
            val heightPx = rowHeight

            if (cursorX + widthPx + pad > atlasWidth) {
                cursorX = pad
                cursorY += rowHeight + pad
            }
            if (cursorY + heightPx + pad > atlasHeight) {
                // Atlas full: gracefully reset and keep going without crashing
                reset()
                if (cursorX + widthPx + pad > atlasWidth) return null
            }

            val px = cursorX
            val py = cursorY
            cursorX += widthPx + pad

            scratchBitmap.eraseColor(Color.TRANSPARENT)
            fillPaint.color = if (isRight) {
                Color.argb(226, 28, 17, 3)
            } else {
                Color.argb(226, 4, 22, 34)
            }
            strokePaint.color = if (isRight) {
                Color.argb(242, 253, 224, 71)
            } else {
                Color.argb(242, 125, 211, 252)
            }
            textPaint.color = if (isRight) {
                Color.rgb(254, 243, 199)
            } else {
                Color.rgb(224, 242, 254)
            }

            pillRect.set(5f, 5f, widthPx - 5f, heightPx - 5f)
            val rad = pillRect.height() * 0.5f
            scratchCanvas.drawRoundRect(pillRect, rad, rad, fillPaint)
            scratchCanvas.drawRoundRect(pillRect, rad, rad, strokePaint)

            val fm = textPaint.fontMetrics
            val baseline = heightPx * 0.5f - (fm.ascent + fm.descent) * 0.5f
            scratchCanvas.drawText(text, widthPx * 0.5f, baseline, textPaint)

            // Upload only the exact width x height sub-rect from scratchBitmap
            val patch = Bitmap.createBitmap(scratchBitmap, 0, 0, widthPx, heightPx)
            GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, textureId)
            GLUtils.texSubImage2D(GLES30.GL_TEXTURE_2D, 0, px, py, patch)
            GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, 0)
            patch.recycle()

            val invW = 1f / atlasWidth
            val invH = 1f / atlasHeight
            val uv = AtlasUV(
                u0 = (px + 0.5f) * invW,
                u1 = (px + widthPx - 0.5f) * invW,
                v0 = (py + 0.5f) * invH,
                v1 = (py + heightPx - 0.5f) * invH,
                aspect = widthPx.toFloat() / heightPx.toFloat()
            )
            entries[key] = uv
            return uv
        }

        fun release() {
            if (textureId != 0) {
                GLES30.glDeleteTextures(1, intArrayOf(textureId), 0)
                textureId = 0
            }
            entries.clear()
            if (!scratchBitmap.isRecycled) scratchBitmap.recycle()
            clearBitmap?.let { if (!it.isRecycled) it.recycle() }
            clearBitmap = null
        }
    }
}
