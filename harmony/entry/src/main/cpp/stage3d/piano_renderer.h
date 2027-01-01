#pragma once

#include "glb_loader.h"
#include "hand_kinematics.h"
#include "piano_geometry.h"
#include "stage3d_types.h"

#include <EGL/egl.h>
#include <GLES3/gl3.h>
#include <ace/xcomponent/native_interface_xcomponent.h>

#include <atomic>
#include <condition_variable>
#include <functional>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

struct NativeResourceManager;

namespace pianovis::stage3d {

struct AtlasUpload {
    std::string kind;
    int width = 0;
    int height = 0;
    std::vector<uint8_t> pixels;
};

/**
 * Dedicated-thread EGL + OpenGL ES 3.0 renderer for the 3D piano stage.
 * Compatible with HarmonyOS real GPUs and emulator ANGLE/SwiftShader GLES 3.0.
 */
class PianoRenderer {
public:
    using EventCallback = std::function<void(const StageEvent&)>;

    static PianoRenderer& Instance();

    void setHandRigs(HandRigData leftRig, HandRigData rightRig);
    void setEventCallback(EventCallback cb);

    // State updates (safe from JS thread)
    void updateSnapshot(StageSnapshot snapshot);
    void setSettings(const StageSettings& settings);
    void setCameraPreset(CameraPreset preset);
    void resetCamera();
    void setTheme(bool isDark);
    void setRenderActive(bool active);
    void setViewportHintVp(float widthVp, float heightVp);
    bool uploadAtlasPixels(const std::string& kind, int width, int height, const uint8_t* rgba, size_t byteLen);

    // OH_NativeXComponent lifecycle hooks
    void onSurfaceCreated(OH_NativeXComponent* component, void* window);
    void onSurfaceChanged(OH_NativeXComponent* component, void* window);
    void onSurfaceDestroyed(OH_NativeXComponent* component, void* window);
    void dispatchTouchEvent(OH_NativeXComponent* component, void* window);

    // Camera math (public static so native unit tests can verify exact framing invariants)
    struct BaseCameraTarget {
        Vec3 pos;
        Vec3 lookAt;
        float baseYaw = 0.0f;
        float basePitch = 0.85f;
        float baseDist = 0.0f;
        float effectiveVFovDeg = kUnifiedVerticalFovDeg;
    };
    static BaseCameraTarget ComputeBaseCameraTarget(
        const StageSnapshot& snap, const StageSettings& settings, float width, float height, float elapsedPlayTime = 0.0f);

private:
    PianoRenderer();
    ~PianoRenderer();
    PianoRenderer(const PianoRenderer&) = delete;
    PianoRenderer& operator=(const PianoRenderer&) = delete;

    // Thread lifecycle
    void startThreadIfNeeded();
    void renderThreadMain();

    // EGL management
    bool initEGL(void* window);
    bool recreateWindowSurface(void* window, int targetW, int targetH);
    bool ensureMsaaFbo(int w, int h);
    void destroyMsaaFbo();
    void destroyEGL();
    bool initGLResources();
    void destroyGLResources();
    void applyPendingAtlases();

    // Shaders & GL helpers
    static GLuint compileShader(GLenum type, const char* src);
    static GLuint linkProgram(const char* vs, const char* fs);
    GLuint createTextureRGBA(int w, int h, const uint8_t* rgba, bool clampToEdge = true, bool generateMipmaps = false);
    void updateTextureRGBA(GLuint tex, int w, int h, const uint8_t* rgba, bool generateMipmaps = false);

    // Rendering passes
    void renderFrame(float dt);
    void updateCamera(float dt, const StageSnapshot& snap, const StageSettings& settings, int surfW, int surfH);
    void drawLitMesh(GLuint vao, GLsizei indexCount, const Mat4& model,
                     const Vec3& baseColor, const Vec3& specColor, float shininess,
                     const Vec3& emission, float emissionIntensity, bool useVertexColor, bool isDark);
    void drawWaterfall(float dt, const StageSnapshot& snap, const StageSettings& settings, bool isDark);
    void drawRipplesAndStrips(bool isDark);
    void drawHandsPair(bool isDark);
    void refreshDynamicBadgeAtlasIfNeeded(const StageSnapshot& snap, const StageSettings& settings);
    void drawTexturedQuads(GLuint tex, const std::vector<TexturedVertex>& verts,
                           const std::vector<uint32_t>& indices, bool additive, bool depthWrite,
                           const Mat4& model, float globalAlpha);

    // Camera math
    BaseCameraTarget computeBaseCamera(const StageSnapshot& snap, const StageSettings& settings, float width, float height);
    void computeFinalCamera(const Vec3& basePos, const Vec3& baseLook, Vec3& outPos, Vec3& outLook);

    // Touch & ray-key hit testing
    bool hitTestKey(float x, float y, int& outMidi, double& outVelocity);
    void emitEvent(const StageEvent& evt);
    void cancelAllKeyTouches();
    void initPinchState();
    bool isCameraAdjustedLocked() const;

    // Shared synchronization
    std::mutex mutex_;
    std::condition_variable cv_;
    bool threadRunning_ = false;
    bool exitRequested_ = false;
    bool renderActive_ = true;
    bool hasSurface_ = false;
    bool surfaceCreatedPending_ = false;
    bool surfaceDestroyedPending_ = false;
    bool surfaceSizeChanged_ = false;
    void* nativeWindow_ = nullptr;
    int surfaceWidth_ = 0;
    int surfaceHeight_ = 0;
    float hintWidthVp_ = 0.0f;
    float hintHeightVp_ = 0.0f;
    std::thread renderThread_;

    // Double-buffered stage state
    StageSnapshot pendingSnapshot_;
    StageSnapshot activeSnapshot_;
    bool hasPendingSnapshot_ = false;

    StageSettings settings_;
    bool isDarkTheme_ = true;
    bool resetRequested_ = false;
    int resetGeneration_ = 0;
    int lastHandledResetGen_ = 0;
    uint64_t viewportChangeCount_ = 0;
    uint64_t lastAppliedViewportCount_ = 0;

    // User camera offsets (mutex-protected targets)
    float targetUserZoom_ = 1.0f;
    float targetUserPanX_ = 0.0f;
    float targetUserPanZ_ = 0.0f;
    float targetUserYawDelta_ = 0.0f;
    float targetUserPitchDelta_ = 0.0f;
    float baseYawHint_ = 0.0f;
    float basePitchHint_ = 0.85f;
    bool userGestureActive_ = false;
    bool lastReportedAdjusted_ = false;

    // Render-thread damped camera state
    float currentUserZoom_ = 1.0f;
    float currentUserPanX_ = 0.0f;
    float currentUserPanZ_ = 0.0f;
    float currentUserYawDelta_ = 0.0f;
    float currentUserPitchDelta_ = 0.0f;
    Vec3 smoothedBasePos_{-0.3f, 10.1f, 4.1f};
    Vec3 smoothedBaseLook_{-0.3f, 0.3f, -1.75f};
    Vec3 currentCamPos_{-0.3f, 10.1f, 4.1f};
    Vec3 currentLookAt_{-0.3f, 0.3f, -1.75f};
    float currentVFovDeg_ = kUnifiedVerticalFovDeg;
    bool cameraInitialized_ = false;
    VisualMode lastMode_ = VisualMode::Waterfall;
    float elapsedPlayTime_ = 0.0f;
    float pulsePhase_ = 0.0f;
    float waterfallOpacity_ = 1.0f;
    Mat4 viewMatrix_ = Mat4::Identity();
    Mat4 projMatrix_ = Mat4::Identity();
    Mat4 invViewProj_ = Mat4::Identity();
    std::mutex cameraMatrixMutex_;

    // Resource loading & atlases
    std::mutex resourceMutex_;
    bool rigsReloadPending_ = false;
    HandRigData pendingLeftRig_;
    HandRigData pendingRightRig_;
    HandRigData leftRig_;
    HandRigData rightRig_;
    std::vector<AtlasUpload> pendingAtlases_;

    // Event callback
    std::mutex callbackMutex_;
    EventCallback eventCallback_;

    // EGL handles
    EGLDisplay eglDisplay_ = EGL_NO_DISPLAY;
    EGLContext eglContext_ = EGL_NO_CONTEXT;
    EGLSurface eglSurface_ = EGL_NO_SURFACE;
    EGLConfig eglConfig_ = nullptr;
    bool glReady_ = false;
    GLuint msaaFbo_ = 0;
    GLuint msaaColorRb_ = 0;
    GLuint msaaDepthRb_ = 0;
    int msaaW_ = 0;
    int msaaH_ = 0;
    int msaaSamples_ = 0;
    int defaultFbSamples_ = -1;

    // GL Programs
    GLuint litProg_ = 0;
    GLuint barProg_ = 0;
    GLuint handProg_ = 0;
    GLuint texProg_ = 0;
    GLuint floorProg_ = 0;

    // Geometry & kinematics
    PianoGeometry piano_;
    HandKinematicsSolver hands_;

    // Static cabinet buffers
    struct GLMesh {
        GLuint vao = 0;
        GLuint vbo = 0;
        GLuint ebo = 0;
        GLsizei indexCount = 0;
    };
    GLMesh keybedGL_;
    GLMesh ebonyGL_;
    GLMesh goldGL_;
    GLMesh feltGL_;
    GLMesh damperGL_;
    GLMesh whiteKeysGL_;
    GLMesh blackKeysGL_;
    GLMesh leftHandGL_;
    GLMesh rightHandGL_;
    GLMesh floorGL_;

    // Dynamic buffers
    GLuint dynVao_ = 0;
    GLuint dynVbo_ = 0;
    GLuint dynEbo_ = 0;
    GLuint barVao_ = 0;
    GLuint barVbo_ = 0;
    GLuint barEbo_ = 0;

    // Textures
    GLuint texWhitePixel_ = 0;
    GLuint texNameplate_ = 0;
    GLuint texKeyLabelsNote_ = 0;
    GLuint texKeyLabelsSolfege_ = 0;
    GLuint texKeyLabelsMovable_ = 0; // [4] Preserve fixed-Do labels across changes of key.
    GLuint texFingerBadges_ = 0;
    GLuint texDynamicBadges_ = 0;
    GLuint texRipple_ = 0;
    GLuint texSpark_ = 0;
    GLuint texBackdropDark_ = 0;
    GLuint texBackdropLight_ = 0;

    // Dynamic badge/label atlas cache state (render thread)
    NoteBadgeMode lastDynamicBadgeMode_ = NoteBadgeMode::None;
    int lastDynamicRootPc_ = -1;
    bool lastDynamicPreferFlats_ = false;
    int lastSolfegeLabelRootPc_ = -1;
    bool lastSolfegeLabelPreferFlats_ = false;
    int lastLoggedSurfW_ = -1;
    int lastLoggedSurfH_ = -1;

    // Touch gesture state (accessed on UI thread from XComponent DispatchTouchEvent)
    struct TouchPt {
        float x = 0.0f;
        float y = 0.0f;
    };
    std::unordered_map<int32_t, TouchPt> allTouches_;
    std::vector<int32_t> touchOrder_;
    std::unordered_map<int32_t, int> activeKeyTouches_;
    int32_t orbitTouchId_ = -1;
    float orbitStartX_ = 0.0f;
    float orbitStartY_ = 0.0f;
    float lastOrbitX_ = 0.0f;
    float lastOrbitY_ = 0.0f;
    float orbitTravel_ = 0.0f;
    bool orbitEngaged_ = false;
    bool twoFingerActive_ = false;
    int32_t pinchIdA_ = -1;
    int32_t pinchIdB_ = -1;
    float lastPinchDist_ = 0.0f;
    float lastPinchMidX_ = 0.0f;
    float lastPinchMidY_ = 0.0f;
    int64_t lastEmptyTapNs_ = 0;
    float lastEmptyTapX_ = 0.0f;
    float lastEmptyTapY_ = 0.0f;

    // FPS tracking
    double fpsWindowStart_ = 0.0;
    int fpsFrames_ = 0;
    int lastFpsReported_ = -1;

    // Reusable frame scratch buffers
    std::vector<float> barVertsScratch_;
    std::vector<uint32_t> barIdxScratch_;
    std::vector<TexturedVertex> quadVertsScratch_;
    std::vector<uint32_t> quadIdxScratch_;
};

}  // namespace pianovis::stage3d
