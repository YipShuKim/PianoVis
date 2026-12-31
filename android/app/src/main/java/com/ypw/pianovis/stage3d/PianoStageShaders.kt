package com.ypw.pianovis.stage3d

import android.opengl.GLES30
import android.util.Log

/**
 * Self-contained OpenGL ES 3.0 GLSL shader sources and safe compile/link helpers.
 * All shaders avoid vendor-specific extensions for guaranteed SwiftShader compatibility.
 */
internal object PianoStageShaders {
    private const val TAG = "PianoStageShaders"

    fun buildProgram(name: String, vertexSrc: String, fragmentSrc: String): Int {
        val vs = compileShader(name, GLES30.GL_VERTEX_SHADER, vertexSrc)
        if (vs == 0) return 0
        val fs = compileShader(name, GLES30.GL_FRAGMENT_SHADER, fragmentSrc)
        if (fs == 0) {
            GLES30.glDeleteShader(vs)
            return 0
        }
        val program = GLES30.glCreateProgram()
        if (program == 0) {
            GLES30.glDeleteShader(vs)
            GLES30.glDeleteShader(fs)
            Log.e(TAG, "[$name] glCreateProgram returned 0")
            return 0
        }
        GLES30.glAttachShader(program, vs)
        GLES30.glAttachShader(program, fs)
        GLES30.glLinkProgram(program)
        val linkStatus = IntArray(1)
        GLES30.glGetProgramiv(program, GLES30.GL_LINK_STATUS, linkStatus, 0)
        GLES30.glDeleteShader(vs)
        GLES30.glDeleteShader(fs)
        if (linkStatus[0] == 0) {
            val info = GLES30.glGetProgramInfoLog(program)
            Log.e(TAG, "[$name] program link failed: $info")
            GLES30.glDeleteProgram(program)
            return 0
        }
        return program
    }

    private fun compileShader(name: String, type: Int, source: String): Int {
        val shader = GLES30.glCreateShader(type)
        if (shader == 0) {
            Log.e(TAG, "[$name] glCreateShader($type) returned 0")
            return 0
        }
        GLES30.glShaderSource(shader, source)
        GLES30.glCompileShader(shader)
        val status = IntArray(1)
        GLES30.glGetShaderiv(shader, GLES30.GL_COMPILE_STATUS, status, 0)
        if (status[0] == 0) {
            val kind = if (type == GLES30.GL_VERTEX_SHADER) "VS" else "FS"
            Log.e(TAG, "[$name] $kind compile failed: ${GLES30.glGetShaderInfoLog(shader)}")
            GLES30.glDeleteShader(shader)
            return 0
        }
        return shader
    }

    // 1. Static piano chassis, felt, gold trim & damper rail (Blinn-Phong + warm key + cool rim + fog)
    const val CHASSIS_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uMVP;
uniform mat4 uModel;
uniform vec3 uCamPos;
out vec3 vWorldPos;
out vec3 vNormal;
out float vCamDist;
void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = mat3(uModel) * aNormal;
    vCamDist = length(uCamPos - wp.xyz);
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val CHASSIS_FS = """#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in float vCamDist;
uniform vec3 uCamPos;
uniform vec3 uBaseColor;
uniform vec3 uSpecColor;
uniform vec3 uEmissionColor;
uniform float uEmissionIntensity;
uniform float uShininess;
uniform vec3 uAmbientColor;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uRimDir;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uAlpha;
out vec4 fragColor;
vec3 linearToSrgb(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    float diffK = max(dot(N, uKeyDir), 0.0);
    float diffR = max(dot(N, uRimDir), 0.0);
    vec3 Hk = normalize(uKeyDir + V);
    vec3 Hr = normalize(uRimDir + V);
    float specK = pow(max(dot(N, Hk), 0.0001), uShininess);
    float specR = pow(max(dot(N, Hr), 0.0001), uShininess * 0.65) * 0.42;
    vec3 lit = uBaseColor * (uAmbientColor + uKeyColor * diffK + uRimColor * diffR * 0.55);
    lit += uSpecColor * (uKeyColor * specK * 0.85 + uRimColor * specR);
    lit += uEmissionColor * uEmissionIntensity;
    float fogT = clamp((vCamDist - uFogStart) / max(0.01, uFogEnd - uFogStart), 0.0, 1.0);
    vec3 col = mix(lit, uFogColor, fogT * fogT);
    fragColor = vec4(linearToSrgb(col), uAlpha);
}
"""

    // 2. Stage floor subtle specular sheen + distance fade into horizon
    const val FLOOR_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUV;
uniform mat4 uMVP;
uniform vec3 uCamPos;
out vec3 vWorldPos;
out vec2 vUV;
out float vCamDist;
void main() {
    vWorldPos = aPos;
    vUV = aUV;
    vCamDist = length(uCamPos - aPos);
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val FLOOR_FS = """#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec2 vUV;
in float vCamDist;
uniform vec3 uCamPos;
uniform vec3 uFloorBase;
uniform vec3 uFloorSpec;
uniform float uShininess;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
out vec4 fragColor;
vec3 linearToSrgb(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
void main() {
    vec3 N = vec3(0.0, 1.0, 0.0);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(vec3(0.2007, 0.8027, 0.5619));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0001), uShininess) * 0.36;
    float distCenter = length(vWorldPos.xz * vec2(0.08, 0.14));
    float pool = clamp(1.0 - distCenter * distCenter * 0.45, 0.0, 1.0);
    vec3 col = uFloorBase + uFloorSpec * spec * (0.45 + 0.55 * pool);
    float fogT = clamp((vCamDist - uFogStart) / max(0.01, uFogEnd - uFogStart), 0.0, 1.0);
    col = mix(col, uFogColor, fogT * fogT);
    fragColor = vec4(linearToSrgb(col), 1.0);
}
"""

    // 3. Batched 88 keys (per-vertex dynamic pos + normal + color + emit)
    const val KEYS_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColorEmit;
uniform mat4 uMVP;
uniform vec3 uCamPos;
out vec3 vWorldPos;
out vec3 vNormal;
out vec4 vColorEmit;
out float vCamDist;
void main() {
    vWorldPos = aPos;
    vNormal = aNormal;
    vColorEmit = aColorEmit;
    vCamDist = length(uCamPos - aPos);
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val KEYS_FS = """#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec4 vColorEmit;
in float vCamDist;
uniform vec3 uCamPos;
uniform vec3 uSpecColor;
uniform float uShininess;
uniform vec3 uAmbientColor;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uRimDir;
uniform vec3 uRimColor;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
out vec4 fragColor;
vec3 linearToSrgb(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    float diffK = max(dot(N, uKeyDir), 0.0);
    float diffR = max(dot(N, uRimDir), 0.0);
    vec3 Hk = normalize(uKeyDir + V);
    float specK = pow(max(dot(N, Hk), 0.0001), uShininess);
    vec3 baseCol = vColorEmit.rgb;
    float emitAmt = vColorEmit.a;
    vec3 lit = baseCol * (uAmbientColor + uKeyColor * diffK * 0.92 + uRimColor * diffR * 0.35);
    lit += uSpecColor * uKeyColor * specK * 0.72;
    lit += baseCol * emitAmt;
    float fogT = clamp((vCamDist - uFogStart) / max(0.01, uFogEnd - uFogStart), 0.0, 1.0);
    lit = mix(lit, uFogColor, fogT * 0.45);
    fragColor = vec4(linearToSrgb(lit), 1.0);
}
"""

    // 4. Flat vertex-colored translucent geometry (LED strips, grid lines, strike rail)
    const val COLOR_ALPHA_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;
uniform mat4 uMVP;
out vec4 vColor;
void main() {
    vColor = aColor;
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val COLOR_ALPHA_FS = """#version 300 es
precision highp float;
in vec4 vColor;
uniform float uOpacityScale;
out vec4 fragColor;
void main() {
    float a = clamp(vColor.a * uOpacityScale, 0.0, 1.0);
    if (a < 0.004) discard;
    fragColor = vec4(vColor.rgb, a);
}
"""

    // 5. Simple textured quad shader (key labels, nameplate, backdrop, ripples)
    const val TEXTURED_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUV;
uniform mat4 uMVP;
out vec2 vUV;
void main() {
    vUV = aUV;
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val TEXTURED_FS = """#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec4 uTint;
out vec4 fragColor;
void main() {
    vec4 t = texture(uTex, vUV);
    float a = t.a * uTint.a;
    if (a < 0.006) discard;
    fragColor = vec4(t.rgb * uTint.rgb * uTint.a, a);
}
"""

    // 6. Chamfered glass waterfall note bars (per-vertex hand/velocity/active/horizon + depth clip)
    const val WATERFALL_BAR_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aMeta; // x=hand(0=L,1=R), y=vel, z=active, w=horizonFade
uniform mat4 uMVP;
uniform mat4 uModel;
uniform vec3 uCamPos;
uniform vec3 uRhBase;
uniform vec3 uRhBright;
uniform vec3 uLhBase;
uniform vec3 uLhBright;
out vec3 vNormal;
out vec3 vWorldPos;
out float vLocalZ;
out vec3 vDiffCol;
out vec3 vEmisCol;
out float vEmisInt;
out vec3 vSpecTint;
out vec4 vBarInfo; // x=heightFrac, y=zFrac, z=horizonFade, w=baseAlpha
out float vAct;
void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vLocalZ = aPos.z;
    vNormal = normalize(mat3(uModel) * aNormal);
    float hand = aMeta.x;
    float vel = aMeta.y;
    float act = aMeta.z;
    float hFade = clamp(aMeta.w, 0.0, 1.0);
    vec3 baseCol = mix(uLhBase, uRhBase, hand);
    vec3 brightCol = mix(uLhBright, uRhBright, hand);
    vDiffCol = mix(baseCol, brightCol, mix(0.14 + vel * 0.28, 0.62, act));
    vEmisCol = mix(baseCol, brightCol, act);
    vEmisInt = mix(0.28 + vel * 0.42, 0.92 + vel * 0.48, act);
    vSpecTint = mix(brightCol, vec3(1.0), 0.68);
    float baseAlpha = mix(0.76 + vel * 0.20, 0.96, act);
    vBarInfo = vec4(clamp(aUV.x, 0.0, 1.0), clamp(aUV.y, 0.0, 1.0), hFade, baseAlpha);
    vAct = act;
    gl_Position = uMVP * vec4(aPos, 1.0);
}
"""

    const val WATERFALL_BAR_FS = """#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;
in float vLocalZ;
in vec3 vDiffCol;
in vec3 vEmisCol;
in float vEmisInt;
in vec3 vSpecTint;
in vec4 vBarInfo;
in float vAct;
uniform vec3 uCamPos;
uniform vec3 uHorizonCol;
uniform float uVisAlpha;
uniform float uExposure;
out vec4 fragColor;
vec3 linearToSrgb(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 acesLite(vec3 x) {
    vec3 c = max(x, vec3(0.0)) * uExposure;
    return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
    // Hard runway clip so falling bars NEVER poke past the strike line into the keybed.
    if (vLocalZ > 0.015) discard;
    float hFrac = vBarInfo.x;
    float zFrac = vBarInfo.y;
    float hFade = vBarInfo.z;
    float baseAlpha = vBarInfo.w;
    float a = baseAlpha * hFade * uVisAlpha;
    if (a < 0.015) discard;

    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 keyDir = normalize(vec3(0.2408, 0.9029, 0.3612));
    vec3 rimDir = normalize(vec3(-0.6820, 0.4413, -0.5817));

    float keyDiff = max(dot(N, keyDir), 0.0);
    float rimDiff = max(dot(N, rimDir), 0.0);
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(N, H), 0.0001), 28.0) * 0.56;
    float nv = max(1.0 - max(dot(N, V), 0.0), 0.0);
    float fresnel = nv * nv * (0.5 + 0.5 * nv);

    float bodyShade = 0.72 + hFrac * 0.28;
    float leadGlow = (1.0 - smoothstep(0.0, 0.22, zFrac)) * mix(0.22, 0.46, vAct);
    vec3 lit = vDiffCol * bodyShade * (0.36 + keyDiff * 0.78 + rimDiff * 0.24);
    lit += vEmisCol * (vEmisInt * 0.52 + leadGlow);
    lit += vSpecTint * (spec + fresnel * 0.24);

    vec3 mapped = acesLite(lit);
    vec3 dissolved = mix(uHorizonCol, mapped, clamp(baseAlpha * hFade, 0.0, 1.0));
    fragColor = vec4(linearToSrgb(dissolved), uVisAlpha * clamp(hFade * 1.15, 0.0, 1.0));
}
"""

    // 7. Camera-aligned billboards (finger pills, note/solfege/chord pills, impact sparks)
    const val BILLBOARD_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aCenter;
layout(location = 1) in vec2 aOffset;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aColor;
uniform mat4 uMV;
uniform mat4 uProj;
out vec2 vUV;
out vec4 vColor;
void main() {
    vec4 vc = uMV * vec4(aCenter, 1.0);
    vc.xy += aOffset;
    vUV = aUV;
    vColor = aColor;
    gl_Position = uProj * vc;
}
"""

    const val BILLBOARD_FS = """#version 300 es
precision highp float;
in vec2 vUV;
in vec4 vColor;
uniform sampler2D uTex;
uniform float uOpacityScale;
out vec4 fragColor;
void main() {
    vec4 t = texture(uTex, vUV);
    float scale = vColor.a * uOpacityScale;
    float a = t.a * scale;
    if (a < 0.01) discard;
    fragColor = vec4(t.rgb * vColor.rgb * scale, a);
}
"""

    // 8. GLES 3.0 GPU-skinned crystal Fresnel translucent hands (25 joints)
    const val HAND_VS = """#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;      // x = baked wrist fade [0..1]
layout(location = 3) in vec4 aJoints;
layout(location = 4) in vec4 aWeights;
uniform mat4 uProjView;
uniform mat4 uArmatureToWorld;
uniform mat4 uJointMatrices[25];
out vec3 vWorldPos;
out vec3 vNormal;
out float vWristFade;
void main() {
    int j0 = clamp(int(aJoints.x + 0.5), 0, 24);
    int j1 = clamp(int(aJoints.y + 0.5), 0, 24);
    int j2 = clamp(int(aJoints.z + 0.5), 0, 24);
    int j3 = clamp(int(aJoints.w + 0.5), 0, 24);
    mat4 skin = aWeights.x * uJointMatrices[j0]
              + aWeights.y * uJointMatrices[j1]
              + aWeights.z * uJointMatrices[j2]
              + aWeights.w * uJointMatrices[j3];
    mat4 model = uArmatureToWorld * skin;
    vec4 wp = model * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    mat3 m3 = mat3(model);
    float det = determinant(m3);
    mat3 normMat = abs(det) > 1e-8 ? transpose(inverse(m3)) : m3;
    vNormal = normalize(normMat * aNormal);
    vWristFade = clamp(aUV.x, 0.0, 1.0);
    gl_Position = uProjView * wp;
}
"""

    const val HAND_DEPTH_FS = """#version 300 es
precision highp float;
in float vWristFade;
out vec4 fragColor;
void main() {
    if (vWristFade < 0.08) discard;
    fragColor = vec4(0.0);
}
"""

    const val HAND_CRYSTAL_FS = """#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in float vWristFade;
uniform vec3 uCamPos;
uniform vec3 uBrightColor;
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform float uInteriorAlpha;
uniform float uOpacity;
uniform float uRimBoost;
uniform float uExposure;
out vec4 fragColor;
vec3 acesLite(vec3 x) {
    vec3 c = max(x, vec3(0.0)) * uExposure;
    return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
    float alpha = mix(uInteriorAlpha, 0.94, 0.0);
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 keyDir = normalize(vec3(0.24, 0.88, 0.42));
    vec3 rimDir = normalize(vec3(-0.62, 0.48, -0.60));
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float om = max(1.0 - ndv, 0.0001);
    float fresnel = om * sqrt(om) * pow(om, 0.25);
    float diffK = max(dot(N, keyDir), 0.0);
    float diffR = max(dot(N, rimDir), 0.0);
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(N, H), 0.0001), 72.0) * 0.68;

    vec3 bodyLit = uBrightColor * (0.28 + diffK * 0.62 + diffR * 0.28) + uBaseColor * 0.20 + uRimColor * spec;
    vec3 rimGlow = uRimColor * (1.28 + uRimBoost * 0.68);
    vec3 finalRgb = mix(bodyLit * 0.88, rimGlow, fresnel * 0.86) + uRimColor * (fresnel * fresnel * fresnel) * (0.36 + uRimBoost * 0.42);
    vec3 mapped = acesLite(finalRgb);
    alpha = clamp(mix(uInteriorAlpha, 0.96, fresnel) * uOpacity * vWristFade, 0.0, 0.97);
    if (alpha < 0.01) discard;
    fragColor = vec4(mapped, alpha);
}
"""
}
