#include "glb_loader.h"

#include <hilog/log.h>
#include <rawfile/raw_file.h>
#include <rawfile/raw_file_manager.h>

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstring>
#include <limits>
#include <variant>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0001
#define LOG_TAG "PianoVisStage3D"

namespace pianovis::stage3d {
namespace {

constexpr float kHandScale = 11.8f;

const char* const kFingerBoneNames[5][4] = {
    { "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip" },
    { "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip" },
    { "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip" },
    { "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip" },
    { "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip" }
};

// Minimal zero-dependency recursive-descent JSON parser for glTF metadata.
struct JsonValue {
    enum class Type { Null, Bool, Number, String, Array, Object };
    Type type = Type::Null;
    bool boolVal = false;
    double numVal = 0.0;
    std::string strVal;
    std::vector<JsonValue> arrVal;
    std::unordered_map<std::string, JsonValue> objVal;

    const JsonValue* Get(const char* key) const {
        if (type != Type::Object) return nullptr;
        auto it = objVal.find(key);
        return it == objVal.end() ? nullptr : &it->second;
    }

    int AsInt(int fallback = -1) const {
        if (type != Type::Number || !std::isfinite(numVal)) return fallback;
        double minI = static_cast<double>(std::numeric_limits<int>::min());
        double maxI = static_cast<double>(std::numeric_limits<int>::max());
        if (numVal < minI || numVal > maxI) return fallback;
        return static_cast<int>(std::llround(numVal));
    }

    float AsFloat(float fallback = 0.0f) const {
        if (type != Type::Number || !std::isfinite(numVal)) return fallback;
        double f = numVal;
        if (std::fabs(f) > static_cast<double>(std::numeric_limits<float>::max())) return fallback;
        return static_cast<float>(f);
    }

    std::string AsString() const {
        return type == Type::String ? strVal : std::string();
    }
};

class JsonParser {
public:
    JsonParser(const char* data, size_t len) : data_(data), len_(len), pos_(0) {}

    bool Parse(JsonValue& out) {
        SkipWs();
        if (!ParseValue(out, 0)) return false;
        SkipWs();
        return true;
    }

private:
    const char* data_;
    size_t len_;
    size_t pos_;

    void SkipWs() {
        while (pos_ < len_ && std::isspace(static_cast<unsigned char>(data_[pos_]))) ++pos_;
    }

    bool ParseValue(JsonValue& out, int depth) {
        if (depth > 32 || pos_ >= len_) return false;
        SkipWs();
        if (pos_ >= len_) return false;
        char c = data_[pos_];
        if (c == '{') return ParseObject(out, depth + 1);
        if (c == '[') return ParseArray(out, depth + 1);
        if (c == '"') {
            out.type = JsonValue::Type::String;
            return ParseString(out.strVal);
        }
        if (c == 't') return MatchLiteral("true", out, true);
        if (c == 'f') return MatchLiteral("false", out, false);
        if (c == 'n') {
            if (pos_ + 4 <= len_ && std::memcmp(data_ + pos_, "null", 4) == 0) {
                pos_ += 4;
                out.type = JsonValue::Type::Null;
                return true;
            }
            return false;
        }
        if (c == '-' || std::isdigit(static_cast<unsigned char>(c))) {
            return ParseNumber(out);
        }
        return false;
    }

    bool MatchLiteral(const char* lit, JsonValue& out, bool val) {
        size_t n = std::strlen(lit);
        if (pos_ + n <= len_ && std::memcmp(data_ + pos_, lit, n) == 0) {
            pos_ += n;
            out.type = JsonValue::Type::Bool;
            out.boolVal = val;
            return true;
        }
        return false;
    }

    bool ParseString(std::string& out) {
        if (pos_ >= len_ || data_[pos_] != '"') return false;
        ++pos_;
        out.clear();
        while (pos_ < len_) {
            char c = data_[pos_++];
            if (c == '"') return true;
            if (c == '\\') {
                if (pos_ >= len_) return false;
                char esc = data_[pos_++];
                switch (esc) {
                    case '"': out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/': out.push_back('/'); break;
                    case 'b': out.push_back('\b'); break;
                    case 'f': out.push_back('\f'); break;
                    case 'n': out.push_back('\n'); break;
                    case 'r': out.push_back('\r'); break;
                    case 't': out.push_back('\t'); break;
                    case 'u':
                        if (pos_ + 4 > len_) return false;
                        pos_ += 4;
                        out.push_back('?');
                        break;
                    default:
                        out.push_back(esc);
                        break;
                }
            } else {
                out.push_back(c);
            }
        }
        return false;
    }

    bool ParseNumber(JsonValue& out) {
        size_t start = pos_;
        if (pos_ < len_ && data_[pos_] == '-') ++pos_;
        while (pos_ < len_ && std::isdigit(static_cast<unsigned char>(data_[pos_]))) ++pos_;
        if (pos_ < len_ && data_[pos_] == '.') {
            ++pos_;
            while (pos_ < len_ && std::isdigit(static_cast<unsigned char>(data_[pos_]))) ++pos_;
        }
        if (pos_ < len_ && (data_[pos_] == 'e' || data_[pos_] == 'E')) {
            ++pos_;
            if (pos_ < len_ && (data_[pos_] == '+' || data_[pos_] == '-')) ++pos_;
            while (pos_ < len_ && std::isdigit(static_cast<unsigned char>(data_[pos_]))) ++pos_;
        }
        if (pos_ == start) return false;
        std::string tmp(data_ + start, pos_ - start);
        char* endPtr = nullptr;
        out.numVal = std::strtod(tmp.c_str(), &endPtr);
        out.type = JsonValue::Type::Number;
        return endPtr != tmp.c_str();
    }

    bool ParseArray(JsonValue& out, int depth) {
        out.type = JsonValue::Type::Array;
        ++pos_; // skip '['
        SkipWs();
        if (pos_ < len_ && data_[pos_] == ']') {
            ++pos_;
            return true;
        }
        while (pos_ < len_) {
            JsonValue elem;
            if (!ParseValue(elem, depth)) return false;
            out.arrVal.push_back(std::move(elem));
            SkipWs();
            if (pos_ >= len_) return false;
            if (data_[pos_] == ']') {
                ++pos_;
                return true;
            }
            if (data_[pos_] != ',') return false;
            ++pos_;
        }
        return false;
    }

    bool ParseObject(JsonValue& out, int depth) {
        out.type = JsonValue::Type::Object;
        ++pos_; // skip '{'
        SkipWs();
        if (pos_ < len_ && data_[pos_] == '}') {
            ++pos_;
            return true;
        }
        while (pos_ < len_) {
            SkipWs();
            std::string key;
            if (!ParseString(key)) return false;
            SkipWs();
            if (pos_ >= len_ || data_[pos_] != ':') return false;
            ++pos_;
            JsonValue val;
            if (!ParseValue(val, depth)) return false;
            out.objVal[std::move(key)] = std::move(val);
            SkipWs();
            if (pos_ >= len_) return false;
            if (data_[pos_] == '}') {
                ++pos_;
                return true;
            }
            if (data_[pos_] != ',') return false;
            ++pos_;
        }
        return false;
    }
};

uint32_t ReadU32LE(const uint8_t* p) {
    return static_cast<uint32_t>(p[0]) |
           (static_cast<uint32_t>(p[1]) << 8) |
           (static_cast<uint32_t>(p[2]) << 16) |
           (static_cast<uint32_t>(p[3]) << 24);
}

uint16_t ReadU16LE(const uint8_t* p) {
    return static_cast<uint16_t>(p[0]) | (static_cast<uint16_t>(p[1]) << 8);
}

float ReadF32LE(const uint8_t* p) {
    uint32_t u = ReadU32LE(p);
    float f = 0.0f;
    std::memcpy(&f, &u, sizeof(float));
    return f;
}

struct AccessorView {
    size_t baseOffset = 0;
    size_t stride = 0;
    size_t count = 0;
    int componentType = 0;
};

bool ResolveAccessor(const JsonValue& root, int accessorIndex, size_t elementBytes, size_t binSize, AccessorView& out) {
    const JsonValue* accessors = root.Get("accessors");
    const JsonValue* bufferViews = root.Get("bufferViews");
    if (!accessors || !bufferViews || accessorIndex < 0 ||
        static_cast<size_t>(accessorIndex) >= accessors->arrVal.size()) {
        return false;
    }
    const JsonValue& acc = accessors->arrVal[accessorIndex];
    const JsonValue* bvIdxVal = acc.Get("bufferView");
    const JsonValue* countVal = acc.Get("count");
    const JsonValue* compVal = acc.Get("componentType");
    if (!bvIdxVal || !countVal || !compVal) return false;
    int bvIdx = bvIdxVal->AsInt(-1);
    int count = countVal->AsInt(0);
    if (bvIdx < 0 || static_cast<size_t>(bvIdx) >= bufferViews->arrVal.size() || count <= 0) {
        return false;
    }
    const JsonValue& bv = bufferViews->arrVal[bvIdx];
    size_t bvOff = static_cast<size_t>(std::max(0, bv.Get("byteOffset") ? bv.Get("byteOffset")->AsInt(0) : 0));
    size_t accOff = static_cast<size_t>(std::max(0, acc.Get("byteOffset") ? acc.Get("byteOffset")->AsInt(0) : 0));
    size_t rawStride = static_cast<size_t>(std::max(0, bv.Get("byteStride") ? bv.Get("byteStride")->AsInt(0) : 0));
    size_t stride = std::max(elementBytes, rawStride);
    size_t base = bvOff + accOff;
    size_t cnt = static_cast<size_t>(count);
    if (base >= binSize || elementBytes > binSize - base) return false;
    if (cnt > 1 && (cnt - 1) > (binSize - base - elementBytes) / std::max<size_t>(1, stride)) {
        return false;
    }
    out = {base, stride, cnt, compVal->AsInt(0)};
    return true;
}

void AppendCapsuleToMesh(
    std::vector<SkinnedVertex>& verts,
    std::vector<uint16_t>& indices,
    const Vec3& p0,
    const Vec3& p1,
    float r0,
    float r1,
    uint16_t boneIndex,
    float wristFade,
    int radialSegs = 10,
    int rings = 3
) {
    Vec3 axis = p1 - p0;
    float len = Length(axis);
    Vec3 fwd = len > 1e-5f ? (axis * (1.0f / len)) : Vec3{0.0f, 0.0f, -1.0f};
    Vec3 ref = std::fabs(fwd.y) < 0.9f ? Vec3{0.0f, 1.0f, 0.0f} : Vec3{1.0f, 0.0f, 0.0f};
    Vec3 side = Normalize(Cross(ref, fwd));
    Vec3 up = Cross(fwd, side);

    uint16_t baseVertex = static_cast<uint16_t>(verts.size());
    for (int ri = 0; ri <= rings; ++ri) {
        float t = static_cast<float>(ri) / static_cast<float>(rings);
        Vec3 center = Mix(p0, p1, t);
        float radius = r0 + (r1 - r0) * t;
        for (int si = 0; si <= radialSegs; ++si) {
            float ang = static_cast<float>(si) / static_cast<float>(radialSegs) * (2.0f * kPi);
            Vec3 n = Normalize(side * std::cos(ang) + up * std::sin(ang));
            Vec3 p = center + n * radius;
            SkinnedVertex v;
            v.px = p.x; v.py = p.y; v.pz = p.z;
            v.nx = n.x; v.ny = n.y; v.nz = n.z;
            v.u = wristFade;
            v.v = t;
            v.j0 = boneIndex;
            v.w0 = 1.0f;
            verts.push_back(v);
        }
    }
    int rowStride = radialSegs + 1;
    for (int ri = 0; ri < rings; ++ri) {
        for (int si = 0; si < radialSegs; ++si) {
            uint16_t a = static_cast<uint16_t>(baseVertex + ri * rowStride + si);
            uint16_t b = static_cast<uint16_t>(a + 1);
            uint16_t c = static_cast<uint16_t>(a + rowStride);
            uint16_t d = static_cast<uint16_t>(c + 1);
            indices.push_back(a); indices.push_back(c); indices.push_back(b);
            indices.push_back(b); indices.push_back(c); indices.push_back(d);
        }
    }
    // Rounded hemispherical caps
    auto addCap = [&](const Vec3& center, float radius, float dirSign) {
        uint16_t tipIdx = static_cast<uint16_t>(verts.size());
        Vec3 tipN = fwd * dirSign;
        SkinnedVertex tv;
        tv.px = center.x + tipN.x * radius;
        tv.py = center.y + tipN.y * radius;
        tv.pz = center.z + tipN.z * radius;
        tv.nx = tipN.x; tv.ny = tipN.y; tv.nz = tipN.z;
        tv.u = wristFade; tv.v = dirSign > 0 ? 1.0f : 0.0f;
        tv.j0 = boneIndex; tv.w0 = 1.0f;
        verts.push_back(tv);
        int ringStart = dirSign > 0 ? (baseVertex + rings * rowStride) : baseVertex;
        for (int si = 0; si < radialSegs; ++si) {
            uint16_t a = static_cast<uint16_t>(ringStart + si);
            uint16_t b = static_cast<uint16_t>(ringStart + si + 1);
            if (dirSign > 0) {
                indices.push_back(a); indices.push_back(tipIdx); indices.push_back(b);
            } else {
                indices.push_back(a); indices.push_back(b); indices.push_back(tipIdx);
            }
        }
    };
    addCap(p0, r0, -1.0f);
    addCap(p1, r1, 1.0f);
}

void AppendRoundedBoxToMesh(
    std::vector<SkinnedVertex>& verts,
    std::vector<uint16_t>& indices,
    const Vec3& center,
    const Vec3& halfSize,
    uint16_t boneIndex,
    float wristFade
) {
    struct Face {
        Vec3 n;
        Vec3 u;
        Vec3 v;
        float nu;
        float nv;
        float nn;
    };
    const Face faces[6] = {
        {{0, 1, 0}, {1, 0, 0}, {0, 0, -1}, halfSize.x, halfSize.z, halfSize.y},
        {{0, -1, 0}, {1, 0, 0}, {0, 0, 1}, halfSize.x, halfSize.z, halfSize.y},
        {{0, 0, 1}, {1, 0, 0}, {0, 1, 0}, halfSize.x, halfSize.y, halfSize.z},
        {{0, 0, -1}, {-1, 0, 0}, {0, 1, 0}, halfSize.x, halfSize.y, halfSize.z},
        {{1, 0, 0}, {0, 0, -1}, {0, 1, 0}, halfSize.z, halfSize.y, halfSize.x},
        {{-1, 0, 0}, {0, 0, 1}, {0, 1, 0}, halfSize.z, halfSize.y, halfSize.x},
    };
    for (const auto& f : faces) {
        uint16_t base = static_cast<uint16_t>(verts.size());
        const float cu[4] = {-1, 1, 1, -1};
        const float cv[4] = {-1, -1, 1, 1};
        for (int k = 0; k < 4; ++k) {
            Vec3 p = center + f.n * f.nn + f.u * (cu[k] * f.nu) + f.v * (cv[k] * f.nv);
            SkinnedVertex v;
            v.px = p.x; v.py = p.y; v.pz = p.z;
            v.nx = f.n.x; v.ny = f.n.y; v.nz = f.n.z;
            v.u = wristFade; v.v = (cv[k] + 1.0f) * 0.5f;
            v.j0 = boneIndex; v.w0 = 1.0f;
            verts.push_back(v);
        }
        indices.push_back(base + 0); indices.push_back(base + 1); indices.push_back(base + 2);
        indices.push_back(base + 0); indices.push_back(base + 2); indices.push_back(base + 3);
    }
}

bool ReadRawFileBytes(const NativeResourceManager* resMgr, const char* path, std::vector<uint8_t>& outBytes) {
    if (!resMgr || !path) return false;
    RawFile* rf = OH_ResourceManager_OpenRawFile(resMgr, path);
    if (!rf) return false;
    long sz = OH_ResourceManager_GetRawFileSize(rf);
    if (sz <= 0 || sz > 16 * 1024 * 1024) {
        OH_ResourceManager_CloseRawFile(rf);
        return false;
    }
    outBytes.resize(static_cast<size_t>(sz));
    int read = OH_ResourceManager_ReadRawFile(rf, outBytes.data(), outBytes.size());
    OH_ResourceManager_CloseRawFile(rf);
    if (read != sz) {
        outBytes.clear();
        return false;
    }
    return true;
}

}  // namespace

bool ParseHandGLB(const uint8_t* data, size_t size, bool isRight, HandRigData& outRig) {
    if (!data || size < 20) return false;
    uint32_t magic = ReadU32LE(data);
    uint32_t version = ReadU32LE(data + 4);
    uint32_t totalLen = ReadU32LE(data + 8);
    if (magic != 0x46546C67u || version != 2u || totalLen > size || totalLen < 20) {
        return false;
    }

    const uint8_t* jsonPtr = nullptr;
    size_t jsonLen = 0;
    const uint8_t* binPtr = nullptr;
    size_t binLen = 0;

    size_t offset = 12;
    while (offset + 8 <= totalLen) {
        uint32_t chunkLen = ReadU32LE(data + offset);
        uint32_t chunkType = ReadU32LE(data + offset + 4);
        offset += 8;
        if (chunkLen > totalLen - offset) break;
        if (chunkType == 0x4E4F534Au) {
            jsonPtr = data + offset;
            jsonLen = chunkLen;
        } else if (chunkType == 0x004E4942u) {
            binPtr = data + offset;
            binLen = chunkLen;
        }
        offset += chunkLen;
    }
    if (!jsonPtr || !binPtr || jsonLen == 0 || binLen == 0) return false;

    JsonValue doc;
    JsonParser parser(reinterpret_cast<const char*>(jsonPtr), jsonLen);
    if (!parser.Parse(doc)) return false;

    const JsonValue* nodesArr = doc.Get("nodes");
    const JsonValue* meshesArr = doc.Get("meshes");
    const JsonValue* skinsArr = doc.Get("skins");
    if (!nodesArr || !meshesArr || !skinsArr ||
        nodesArr->arrVal.empty() || meshesArr->arrVal.empty() || skinsArr->arrVal.empty()) {
        return false;
    }

    const JsonValue* primitives = meshesArr->arrVal[0].Get("primitives");
    if (!primitives || primitives->arrVal.empty()) return false;
    const JsonValue& prim = primitives->arrVal[0];
    const JsonValue* attrs = prim.Get("attributes");
    const JsonValue* idxAcc = prim.Get("indices");
    if (!attrs || !idxAcc) return false;

    const JsonValue* posVal = attrs->Get("POSITION");
    const JsonValue* normVal = attrs->Get("NORMAL");
    const JsonValue* jointsVal = attrs->Get("JOINTS_0");
    const JsonValue* weightsVal = attrs->Get("WEIGHTS_0");
    const JsonValue* uvVal = attrs->Get("TEXCOORD_0");
    const JsonValue& skin = skinsArr->arrVal[0];
    const JsonValue* ibmVal = skin.Get("inverseBindMatrices");
    const JsonValue* skinJoints = skin.Get("joints");
    if (!posVal || !normVal || !jointsVal || !weightsVal || !ibmVal || !skinJoints) {
        return false;
    }
    if (skinJoints->arrVal.empty() || skinJoints->arrVal.size() > static_cast<size_t>(kMaxHandJoints)) {
        return false;
    }

    AccessorView posView, normView, jView, wView, idxView, ibmView, uvView;
    bool hasUV = false;
    if (!ResolveAccessor(doc, posVal->AsInt(-1), 12, binLen, posView) ||
        !ResolveAccessor(doc, normVal->AsInt(-1), 12, binLen, normView) ||
        !ResolveAccessor(doc, weightsVal->AsInt(-1), 16, binLen, wView) ||
        !ResolveAccessor(doc, ibmVal->AsInt(-1), 64, binLen, ibmView)) {
        return false;
    }

    // JOINTS_0 supports UNSIGNED_BYTE (5121) or UNSIGNED_SHORT (5123)
    const JsonValue* accs = doc.Get("accessors");
    int jAccIdx = jointsVal->AsInt(-1);
    if (!accs || jAccIdx < 0 || static_cast<size_t>(jAccIdx) >= accs->arrVal.size()) return false;
    int jComp = accs->arrVal[jAccIdx].Get("componentType") ? accs->arrVal[jAccIdx].Get("componentType")->AsInt(0) : 0;
    size_t jElemBytes = jComp == 5121 ? 4 : (jComp == 5123 ? 8 : 0);
    if (jElemBytes == 0 || !ResolveAccessor(doc, jAccIdx, jElemBytes, binLen, jView)) return false;

    int iAccIdx = idxAcc->AsInt(-1);
    if (iAccIdx < 0 || static_cast<size_t>(iAccIdx) >= accs->arrVal.size()) return false;
    int iComp = accs->arrVal[iAccIdx].Get("componentType") ? accs->arrVal[iAccIdx].Get("componentType")->AsInt(0) : 0;
    size_t iElemBytes = iComp == 5123 ? 2 : (iComp == 5125 ? 4 : 0);
    if (iElemBytes == 0 || !ResolveAccessor(doc, iAccIdx, iElemBytes, binLen, idxView)) return false;

    if (uvVal) {
        hasUV = ResolveAccessor(doc, uvVal->AsInt(-1), 8, binLen, uvView);
    }

    size_t vertCount = posView.count;
    if (vertCount == 0 || vertCount > 65535 || normView.count != vertCount ||
        jView.count != vertCount || wView.count != vertCount ||
        ibmView.count != skinJoints->arrVal.size()) {
        return false;
    }

    HandRigData rig;
    rig.isRight = isRight;
    rig.isProceduralFallback = false;
    rig.handScale = kHandScale;

    rig.nodes.resize(nodesArr->arrVal.size());
    int meshNodeIdx = -1;
    for (size_t i = 0; i < nodesArr->arrVal.size(); ++i) {
        const JsonValue& nd = nodesArr->arrVal[i];
        auto& outN = rig.nodes[i];
        if (const JsonValue* nm = nd.Get("name")) {
            outN.name = nm->AsString();
            if (!outN.name.empty()) {
                rig.nodeIndexByName[outN.name] = static_cast<int>(i);
            }
        }
        if (const JsonValue* t = nd.Get("translation"); t && t->arrVal.size() == 3) {
            float tx = t->arrVal[0].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float ty = t->arrVal[1].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float tz = t->arrVal[2].AsFloat(std::numeric_limits<float>::quiet_NaN());
            if (!std::isfinite(tx) || !std::isfinite(ty) || !std::isfinite(tz)) return false;
            outN.restTranslation = {tx, ty, tz};
        }
        if (const JsonValue* r = nd.Get("rotation"); r && r->arrVal.size() == 4) {
            float rx = r->arrVal[0].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float ry = r->arrVal[1].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float rz = r->arrVal[2].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float rw = r->arrVal[3].AsFloat(std::numeric_limits<float>::quiet_NaN());
            if (!std::isfinite(rx) || !std::isfinite(ry) || !std::isfinite(rz) || !std::isfinite(rw)) return false;
            outN.restRotation = Quat::NormalizeQuat({rx, ry, rz, rw});
        }
        if (const JsonValue* s = nd.Get("scale"); s && s->arrVal.size() == 3) {
            float sx = s->arrVal[0].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float sy = s->arrVal[1].AsFloat(std::numeric_limits<float>::quiet_NaN());
            float sz = s->arrVal[2].AsFloat(std::numeric_limits<float>::quiet_NaN());
            if (!std::isfinite(sx) || !std::isfinite(sy) || !std::isfinite(sz)) return false;
            outN.restScale = {sx, sy, sz};
        }
        if (nd.Get("mesh")) {
            meshNodeIdx = static_cast<int>(i);
        }
    }

    for (size_t i = 0; i < nodesArr->arrVal.size(); ++i) {
        if (const JsonValue* ch = nodesArr->arrVal[i].Get("children")) {
            for (const auto& c : ch->arrVal) {
                int ci = c.AsInt(-1);
                if (ci >= 0 && static_cast<size_t>(ci) < rig.nodes.size() && ci != meshNodeIdx) {
                    if (ci == static_cast<int>(i) || rig.nodes[ci].parentIndex != -1) {
                        return false; // self-loop or multi-parent DAG/cycle rejected
                    }
                    rig.nodes[i].children.push_back(ci);
                    rig.nodes[ci].parentIndex = static_cast<int>(i);
                }
            }
        }
    }

    // Explicit cycle detection across parent pointers (3-color traversal)
    {
        std::vector<uint8_t> color(rig.nodes.size(), 0); // 0=unvisited, 1=visiting, 2=done
        for (size_t start = 0; start < rig.nodes.size(); ++start) {
            int cur = static_cast<int>(start);
            size_t steps = 0;
            while (cur >= 0 && static_cast<size_t>(cur) < rig.nodes.size() && color[cur] != 2) {
                if (color[cur] == 1 || steps > rig.nodes.size()) {
                    return false;
                }
                color[cur] = 1;
                cur = rig.nodes[cur].parentIndex;
                ++steps;
            }
            cur = static_cast<int>(start);
            while (cur >= 0 && static_cast<size_t>(cur) < rig.nodes.size() && color[cur] == 1) {
                color[cur] = 2;
                cur = rig.nodes[cur].parentIndex;
            }
        }
    }

    rig.armatureNodeIndex = static_cast<int>(rig.nodes.size()) - 1;
    if (const JsonValue* scenes = doc.Get("scenes"); scenes && !scenes->arrVal.empty()) {
        if (const JsonValue* sn = scenes->arrVal[0].Get("nodes"); sn && !sn->arrVal.empty()) {
            int rootIdx = sn->arrVal[0].AsInt(-1);
            if (rootIdx >= 0 && static_cast<size_t>(rootIdx) < rig.nodes.size()) {
                rig.armatureNodeIndex = rootIdx;
            }
        }
    } else if (auto it = rig.nodeIndexByName.find("Armature"); it != rig.nodeIndexByName.end()) {
        rig.armatureNodeIndex = it->second;
    }

    rig.jointNodeIndices.reserve(skinJoints->arrVal.size());
    for (size_t slot = 0; slot < skinJoints->arrVal.size(); ++slot) {
        int jn = skinJoints->arrVal[slot].AsInt(-1);
        if (jn < 0 || static_cast<size_t>(jn) >= rig.nodes.size()) return false;
        rig.jointNodeIndices.push_back(jn);
        if (!rig.nodes[jn].name.empty()) {
            rig.jointSlotByName[rig.nodes[jn].name] = static_cast<int>(slot);
        }
    }

    auto wristIt = rig.jointSlotByName.find("wrist");
    if (wristIt == rig.jointSlotByName.end()) return false;
    rig.wristJointSlot = wristIt->second;
    rig.wristNodeIndex = rig.jointNodeIndices[rig.wristJointSlot];

    for (int f = 0; f < 5; ++f) {
        for (int p = 0; p < 4; ++p) {
            auto it = rig.nodeIndexByName.find(kFingerBoneNames[f][p]);
            if (it == rig.nodeIndexByName.end()) return false;
            rig.fingerNodeIndices[f][p] = it->second;
        }
    }

    rig.wristRestPos = rig.nodes[rig.wristNodeIndex].restTranslation;
    rig.wristRestRot = rig.nodes[rig.wristNodeIndex].restRotation;
    rig.restAlignRot = rig.wristRestRot.Inverse();
    Vec3 wristFwdArm = Normalize(rig.wristRestRot.Rotate({0.0f, 0.0f, -1.0f}));

    rig.inverseBindMatrices.resize(ibmView.count);
    for (size_t i = 0; i < ibmView.count; ++i) {
        const uint8_t* p = binPtr + ibmView.baseOffset + i * ibmView.stride;
        Mat4 mat;
        for (int k = 0; k < 16; ++k) {
            float val = ReadF32LE(p + k * 4);
            if (!std::isfinite(val)) return false;
            mat.m[k] = val;
        }
        rig.inverseBindMatrices[i] = mat;
    }

    rig.vertices.resize(vertCount);
    for (size_t i = 0; i < vertCount; ++i) {
        const uint8_t* pp = binPtr + posView.baseOffset + i * posView.stride;
        const uint8_t* np = binPtr + normView.baseOffset + i * normView.stride;
        const uint8_t* jp = binPtr + jView.baseOffset + i * jView.stride;
        const uint8_t* wp = binPtr + wView.baseOffset + i * wView.stride;

        SkinnedVertex& v = rig.vertices[i];
        v.px = ReadF32LE(pp + 0);
        v.py = ReadF32LE(pp + 4);
        v.pz = ReadF32LE(pp + 8);
        v.nx = ReadF32LE(np + 0);
        v.ny = ReadF32LE(np + 4);
        v.nz = ReadF32LE(np + 8);
        if (!std::isfinite(v.px) || !std::isfinite(v.py) || !std::isfinite(v.pz) ||
            !std::isfinite(v.nx) || !std::isfinite(v.ny) || !std::isfinite(v.nz)) {
            return false;
        }

        float palmDist = Dot(Vec3{v.px, v.py, v.pz} - rig.wristRestPos, wristFwdArm);
        float wristFade = Smoothstep(-0.026f, 0.024f, palmDist);
        float origV = 0.5f;
        if (hasUV && i < uvView.count) {
            const uint8_t* up = binPtr + uvView.baseOffset + i * uvView.stride;
            float tv = ReadF32LE(up + 4);
            if (std::isfinite(tv)) origV = tv;
        }
        v.u = std::isfinite(wristFade) ? wristFade : 1.0f;
        v.v = origV;

        if (jComp == 5121) {
            v.j0 = jp[0]; v.j1 = jp[1]; v.j2 = jp[2]; v.j3 = jp[3];
        } else {
            v.j0 = ReadU16LE(jp + 0);
            v.j1 = ReadU16LE(jp + 2);
            v.j2 = ReadU16LE(jp + 4);
            v.j3 = ReadU16LE(jp + 6);
        }
        uint16_t maxJ = static_cast<uint16_t>(std::max<size_t>(1, rig.jointNodeIndices.size()) - 1);
        v.j0 = std::min(v.j0, maxJ);
        v.j1 = std::min(v.j1, maxJ);
        v.j2 = std::min(v.j2, maxJ);
        v.j3 = std::min(v.j3, maxJ);

        float w0 = ReadF32LE(wp + 0);
        float w1 = ReadF32LE(wp + 4);
        float w2 = ReadF32LE(wp + 8);
        float w3 = ReadF32LE(wp + 12);
        if (!std::isfinite(w0) || !std::isfinite(w1) || !std::isfinite(w2) || !std::isfinite(w3)) {
            return false;
        }
        w0 = std::max(0.0f, w0);
        w1 = std::max(0.0f, w1);
        w2 = std::max(0.0f, w2);
        w3 = std::max(0.0f, w3);
        float sum = w0 + w1 + w2 + w3;
        if (std::isfinite(sum) && sum > 1e-5f) {
            float inv = 1.0f / sum;
            v.w0 = w0 * inv; v.w1 = w1 * inv; v.w2 = w2 * inv; v.w3 = w3 * inv;
        } else {
            v.w0 = 1.0f; v.w1 = v.w2 = v.w3 = 0.0f;
        }
    }

    rig.indices.reserve(idxView.count);
    for (size_t i = 0; i < idxView.count; ++i) {
        const uint8_t* ip = binPtr + idxView.baseOffset + i * idxView.stride;
        uint32_t rawIdx = (iComp == 5123) ? ReadU16LE(ip) : ReadU32LE(ip);
        if (rawIdx >= vertCount) return false;
        rig.indices.push_back(static_cast<uint16_t>(rawIdx));
    }

    outRig = std::move(rig);
    return true;
}

HandRigData BuildProceduralHandRig(bool isRight) {
    float sign = isRight ? 1.0f : -1.0f;
    HandRigData rig;
    rig.isRight = isRight;
    rig.isProceduralFallback = true;
    rig.handScale = kHandScale;

    // Node 0 = wrist (root)
    HandNodeDef wrist;
    wrist.name = "wrist";
    wrist.parentIndex = -1;
    wrist.restTranslation = {0.0f, 0.0f, 0.0f};
    wrist.restRotation = Quat::Identity();
    rig.nodes.push_back(wrist);
    rig.nodeIndexByName["wrist"] = 0;
    rig.jointNodeIndices.push_back(0);
    rig.jointSlotByName["wrist"] = 0;
    rig.wristNodeIndex = 0;
    rig.wristJointSlot = 0;
    rig.armatureNodeIndex = 0;

    // Palm geometry skinned to wrist (slot 0)
    AppendRoundedBoxToMesh(rig.vertices, rig.indices, {sign * 0.002f, -0.004f, -0.044f}, {0.038f, 0.011f, 0.039f}, 0, 1.0f);

    struct FingerDef {
        Vec3 base;
        float lens[3];
        float radius;
    };
    const FingerDef defs[5] = {
        {{-sign * 0.036f, -0.008f, -0.022f}, {0.030f, 0.026f, 0.020f}, 0.0085f},
        {{-sign * 0.024f,  0.000f, -0.082f}, {0.036f, 0.024f, 0.018f}, 0.0072f},
        {{ sign * 0.001f,  0.002f, -0.086f}, {0.040f, 0.026f, 0.019f}, 0.0075f},
        {{ sign * 0.022f,  0.000f, -0.082f}, {0.036f, 0.024f, 0.018f}, 0.0070f},
        {{ sign * 0.039f, -0.003f, -0.074f}, {0.028f, 0.020f, 0.016f}, 0.0062f},
    };

    for (int f = 0; f < 5; ++f) {
        int parentIdx = 0;
        Vec3 localAccum = defs[f].base;
        for (int p = 0; p < 4; ++p) {
            int nodeIdx = static_cast<int>(rig.nodes.size());
            int slot = static_cast<int>(rig.jointNodeIndices.size());
            HandNodeDef nd;
            nd.name = kFingerBoneNames[f][p];
            nd.parentIndex = parentIdx;
            nd.restTranslation = (p == 0) ? defs[f].base : Vec3{0.0f, 0.0f, -defs[f].lens[p - 1]};
            nd.restRotation = Quat::Identity();
            rig.nodes.push_back(nd);
            rig.nodes[parentIdx].children.push_back(nodeIdx);
            rig.nodeIndexByName[nd.name] = nodeIdx;
            rig.jointNodeIndices.push_back(nodeIdx);
            rig.jointSlotByName[nd.name] = slot;
            rig.fingerNodeIndices[f][p] = nodeIdx;

            if (p < 3) {
                Vec3 segStart = localAccum;
                Vec3 segEnd = localAccum + Vec3{0.0f, 0.0f, -defs[f].lens[p]};
                float r0 = defs[f].radius * (1.0f - static_cast<float>(p) * 0.12f);
                float r1 = defs[f].radius * (1.0f - static_cast<float>(p + 1) * 0.12f);
                AppendCapsuleToMesh(rig.vertices, rig.indices, segStart, segEnd, r0, r1, static_cast<uint16_t>(slot), 1.0f);
                localAccum = segEnd;
            }
            parentIdx = nodeIdx;
        }
    }

    // Compute inverse bind matrices from rest global transforms
    size_t nCount = rig.nodes.size();
    std::vector<Mat4> globals(nCount, Mat4::Identity());
    for (size_t i = 0; i < nCount; ++i) {
        Mat4 local = Mat4::FromTRS(rig.nodes[i].restTranslation, rig.nodes[i].restRotation, rig.nodes[i].restScale);
        if (rig.nodes[i].parentIndex >= 0) {
            globals[i] = globals[rig.nodes[i].parentIndex] * local;
        } else {
            globals[i] = local;
        }
    }
    rig.inverseBindMatrices.resize(rig.jointNodeIndices.size());
    for (size_t s = 0; s < rig.jointNodeIndices.size(); ++s) {
        rig.inverseBindMatrices[s] = globals[rig.jointNodeIndices[s]].Inverse();
    }
    return rig;
}

HandRigData LoadHandRig(const NativeResourceManager* resMgr, bool isRight) {
    const char* paths[2] = {
        isRight ? "NativeData/models/hands/right.glb" : "NativeData/models/hands/left.glb",
        isRight ? "models/hands/right.glb" : "models/hands/left.glb"
    };
    for (const char* path : paths) {
        std::vector<uint8_t> bytes;
        if (ReadRawFileBytes(resMgr, path, bytes)) {
            HandRigData rig;
            if (ParseHandGLB(bytes.data(), bytes.size(), isRight, rig)) {
                OH_LOG_INFO(LOG_APP, "Loaded %s hand GLB (%zu verts, %zu joints)",
                    isRight ? "right" : "left", rig.vertices.size(), rig.jointNodeIndices.size());
                return rig;
            }
        }
    }
    OH_LOG_WARN(LOG_APP, "GLB missing/unreadable for %s hand, using procedural crystal fallback",
        isRight ? "right" : "left");
    return BuildProceduralHandRig(isRight);
}

}  // namespace pianovis::stage3d
