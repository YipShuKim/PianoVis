#pragma once

#include "stage3d_types.h"

#include <array>
#include <cstdint>
#include <vector>

namespace pianovis::stage3d {

struct LitVertex {
    float px, py, pz;
    float nx, ny, nz;
    float cr, cg, cb;
    float emScale;
};

struct TexturedVertex {
    float px, py, pz;
    float u, v;
    float cr, cg, cb, ca;
};

struct KeyState {
    int midi = 60;
    bool isBlack = false;
    int batchSlotIndex = 0;
    size_t vertexStart = 0;
    size_t vertexCount = 0;
    float pivotY = PianoMetrics::kWhiteKeyTopY;
    float maxDipAngle = 0.082f;
    float leverArm = 1.14f;

    float currentPress = 0.0f;
    float targetPress = 0.0f;
    float targetVelocity = 0.72f;
    float currentGlow = 0.0f;
    float targetGlow = 0.0f;
    Vec3 activeColor{0.961f, 0.620f, 0.043f};
    Vec3 targetColor{0.961f, 0.620f, 0.043f};
    int targetOwner = 0; // 0=none, 1=left, 2=right, 3=manual
    int activeOwner = 0;
    bool wasPressed = false;
    float lastAppliedAngle = 0.0f;
    bool isLit = false;
    bool stripVisible = false;
    Vec3 stripColor{0.988f, 0.827f, 0.302f};
    float stripAlpha = 0.0f;
    int lastNoteKey = -1; // simple retrigger detector
};

struct RippleSlot {
    bool active = false;
    float age = 0.0f;
    float duration = 0.45f;
    float maxScale = 0.55f;
    float baseOpacity = 0.30f;
    int midi = 60;
    float x = 0.0f;
    float z = 0.0f;
    bool isBlack = false;
    Vec3 color{0.988f, 0.827f, 0.302f};
};

struct KeyMeshSlice {
    std::vector<float> positions; // x,y,z
    std::vector<float> normals;   // x,y,z
};

struct MeshDataLit {
    std::vector<LitVertex> vertices;
    std::vector<uint32_t> indices;
};

/**
 * Generates procedural geometry for the tabletop 88-key concert grand piano
 * (NO legs, NO bottom pedal lyre), animated sustain damper rail, 88 chamfered
 * keys with pivot depression, LED contact strips, ripples, and minimal bitmap
 * glyph atlas fallbacks (no FreeType dependency).
 */
class PianoGeometry {
public:
    static constexpr int kRipplePoolSize = 36;

    PianoGeometry();

    // Static cabinet meshes (separated by material so Blinn-Phong uniforms apply cleanly)
    const MeshDataLit& keybedMesh() const { return keybedMesh_; }
    const MeshDataLit& ebonyCabinetMesh() const { return ebonyCabinetMesh_; }
    const MeshDataLit& goldTrimMesh() const { return goldTrimMesh_; }
    const MeshDataLit& crimsonFeltMesh() const { return crimsonFeltMesh_; }
    const MeshDataLit& damperBrassMesh() const { return damperBrassMesh_; }

    // Dynamic batched key meshes
    const std::vector<LitVertex>& whiteKeyVertices() const { return whiteKeyVertices_; }
    const std::vector<uint32_t>& whiteKeyIndices() const { return whiteKeyIndices_; }
    const std::vector<LitVertex>& blackKeyVertices() const { return blackKeyVertices_; }
    const std::vector<uint32_t>& blackKeyIndices() const { return blackKeyIndices_; }
    bool consumeWhiteKeysDirty() { bool d = whiteKeysDirty_; whiteKeysDirty_ = false; return d; }
    bool consumeBlackKeysDirty() { bool d = blackKeysDirty_; blackKeysDirty_ = false; return d; }

    // Dynamic front LED strips & expanding strike ripples
    const std::vector<TexturedVertex>& ledStripVertices() const { return ledStripVertices_; }
    const std::vector<uint32_t>& ledStripIndices() const { return ledStripIndices_; }
    const std::vector<RippleSlot>& ripples() const { return ripples_; }

    // Dynamic white-key label quads (updated when white keys depress)
    const std::vector<TexturedVertex>& whiteLabelVertices() const { return whiteLabelVertices_; }
    const std::vector<uint32_t>& whiteLabelIndices() const { return whiteLabelIndices_; }
    bool consumeLabelsDirty() { bool d = labelsDirty_; labelsDirty_ = false; return d; }

    // Queries
    float keyDipOffsetY(int midi) const;
    float keyTopSurfaceY(int midi) const;
    float contactHeight(float x, float z) const; // [4] Surface under a skinned vertex.
    float damperLift() const { return damperLift_; }

    // Per-frame update
    void update(float dt, const StageSnapshot& snap, const StageSettings& settings, bool isDarkTheme);

    // Embedded RGBA bitmap fallbacks (no FreeType needed)
    static void BuildNameplateRGBA(int w, int h, std::vector<uint8_t>& outRgba);
    static void BuildKeyLabelAtlasRGBA(bool solfegeMode, int gridSize, int cellPx, std::vector<uint8_t>& outRgba,
                                       int movableRootPc = 0, bool preferFlats = false);
    static void BuildFingerBadgeAtlasRGBA(int cols, int rows, int cellPx, std::vector<uint8_t>& outRgba);
    static void BuildDynamicBadgeAtlasRGBA(NoteBadgeMode mode, int movableRootPc, bool preferFlats,
                                           int cols, int rows, int cellW, int cellH, std::vector<uint8_t>& outRgba);
    static void BuildRippleRGBA(int size, std::vector<uint8_t>& outRgba);
    static void BuildSparkRGBA(int size, std::vector<uint8_t>& outRgba);
    static void BuildBackdropRGBA(bool isDark, int w, int h, std::vector<uint8_t>& outRgba);

private:
    void buildCabinet();
    void buildCheekBlock(MeshDataLit& mesh, float xCenter, float cheekWidth, bool isRight);
    void buildKeys();
    void buildWhiteKeyLabelQuads();
    void updateWhiteKeyLabelQuad(const PianoMetrics::KeySpec& spec, float angle);
    void updateKeySliceInBuffer(KeyState& ks);
    void rebuildLedStrips();
    void spawnRipple(int midi, const Vec3& color, float velocity, bool showDynamics, bool isDarkTheme);

    MeshDataLit keybedMesh_;
    MeshDataLit ebonyCabinetMesh_;
    MeshDataLit goldTrimMesh_;
    MeshDataLit crimsonFeltMesh_;
    MeshDataLit damperBrassMesh_;

    std::vector<KeyState> keys_;
    std::array<int, 128> keyIndexByMidi_{};
    std::array<float, 128> keyDipByMidi_{};

    std::vector<KeyMeshSlice> whiteRestSlices_;
    std::vector<KeyMeshSlice> blackRestSlices_;
    std::vector<LitVertex> whiteKeyVertices_;
    std::vector<uint32_t> whiteKeyIndices_;
    std::vector<LitVertex> blackKeyVertices_;
    std::vector<uint32_t> blackKeyIndices_;
    bool whiteKeysDirty_ = true;
    bool blackKeysDirty_ = true;

    std::vector<TexturedVertex> ledStripVertices_;
    std::vector<uint32_t> ledStripIndices_;
    std::vector<RippleSlot> ripples_;

    std::vector<TexturedVertex> whiteLabelVertices_;
    std::vector<uint32_t> whiteLabelIndices_;
    bool labelsDirty_ = true;

    float damperLift_ = 0.0f;
};

}  // namespace pianovis::stage3d
