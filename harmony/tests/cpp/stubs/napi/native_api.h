#pragma once

#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

enum napi_status {
    napi_ok = 0,
    napi_invalid_arg = 1,
    napi_generic_failure = 2
};

enum napi_property_attributes {
    napi_default = 0
};

struct napi_value__ {
    bool isArrayBuffer = false;
    std::vector<uint8_t> data;
};
using napi_value = napi_value__*;

struct napi_callback_info__ {
    std::vector<napi_value> args;
};
using napi_callback_info = napi_callback_info__*;

using napi_callback = napi_value (*)(struct napi_env__*, napi_callback_info);

struct napi_property_descriptor {
    const char* utf8name;
    napi_value name;
    napi_callback method;
    napi_callback getter;
    napi_callback setter;
    napi_value value;
    napi_property_attributes attributes;
    void* data;
};

struct napi_env__ {
    bool hasError = false;
    std::string errorCode;
    std::string errorMsg;
    std::unordered_map<std::string, napi_callback> exports;
    std::vector<napi_value__*> allocated;

    void clearError() {
        hasError = false;
        errorCode.clear();
        errorMsg.clear();
    }

    napi_value allocBuffer(std::vector<uint8_t> bytes) {
        auto* v = new napi_value__();
        v->isArrayBuffer = true;
        v->data = std::move(bytes);
        allocated.push_back(v);
        return v;
    }

    void freeAll() {
        for (auto* p : allocated) delete p;
        allocated.clear();
    }
};
using napi_env = napi_env__*;

inline napi_status napi_get_cb_info(
    napi_env, napi_callback_info info, size_t* argc, napi_value* argv, napi_value*, void**
) {
    if (!info || !argc) return napi_invalid_arg;
    size_t want = *argc;
    size_t have = info->args.size();
    size_t n = want < have ? want : have;
    for (size_t i = 0; i < n; ++i) {
        if (argv) argv[i] = info->args[i];
    }
    *argc = have;
    return napi_ok;
}

inline napi_status napi_is_arraybuffer(napi_env, napi_value v, bool* result) {
    if (!result) return napi_invalid_arg;
    *result = (v != nullptr && v->isArrayBuffer);
    return napi_ok;
}

inline napi_status napi_get_arraybuffer_info(napi_env, napi_value v, void** data, size_t* byteLength) {
    if (!v || !v->isArrayBuffer || !data || !byteLength) return napi_invalid_arg;
    *byteLength = v->data.size();
    *data = v->data.empty() ? nullptr : v->data.data();
    return napi_ok;
}

inline napi_status napi_create_arraybuffer(napi_env env, size_t byteLength, void** data, napi_value* result) {
    if (!env || !result) return napi_invalid_arg;
    auto* v = new napi_value__();
    v->isArrayBuffer = true;
    v->data.resize(byteLength);
    env->allocated.push_back(v);
    if (data) *data = v->data.empty() ? nullptr : v->data.data();
    *result = v;
    return napi_ok;
}

inline napi_status napi_throw_error(napi_env env, const char* code, const char* msg) {
    if (env) {
        env->hasError = true;
        env->errorCode = code ? code : "";
        env->errorMsg = msg ? msg : "";
    }
    return napi_ok;
}

inline napi_status napi_throw_type_error(napi_env env, const char* code, const char* msg) {
    return napi_throw_error(env, code, msg);
}

inline napi_status napi_define_properties(
    napi_env env, napi_value, size_t property_count, const napi_property_descriptor* properties
) {
    if (!env || !properties) return napi_invalid_arg;
    for (size_t i = 0; i < property_count; ++i) {
        if (properties[i].utf8name && properties[i].method) {
            env->exports[properties[i].utf8name] = properties[i].method;
        }
    }
    return napi_ok;
}
