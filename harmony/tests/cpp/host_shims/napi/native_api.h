#pragma once

#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <unordered_map>
#include <vector>

struct MockNapiArrayBuffer {
    std::vector<uint8_t> bytes;
};

struct MockNapiValue {
    enum class Kind { Undefined, ArrayBuffer, Object };
    Kind kind = Kind::Undefined;
    MockNapiArrayBuffer buffer;
    std::unordered_map<std::string, void*> props;
};

struct MockNapiEnv {
    std::vector<MockNapiValue*> allocated;
    std::vector<MockNapiValue*> currentArgs;
    bool hasException = false;
    std::string exceptionCode;
    std::string exceptionMessage;

    void ClearException() {
        hasException = false;
        exceptionCode.clear();
        exceptionMessage.clear();
    }

    ~MockNapiEnv() {
        for (auto* v : allocated) delete v;
    }
};

using napi_env = MockNapiEnv*;
using napi_value = MockNapiValue*;
using napi_callback_info = void*;
using napi_callback = napi_value (*)(napi_env, napi_callback_info);

enum napi_status {
    napi_ok = 0,
    napi_generic_failure = 1,
};

enum napi_property_attributes {
    napi_default = 0,
};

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

inline napi_status napi_get_cb_info(
    napi_env env,
    napi_callback_info,
    size_t* argc,
    napi_value* argv,
    napi_value*,
    void**
) {
    const size_t available = env->currentArgs.size();
    const size_t copyCount = (*argc < available) ? *argc : available;
    for (size_t i = 0; i < copyCount; ++i) {
        argv[i] = env->currentArgs[i];
    }
    *argc = available;
    return napi_ok;
}

inline napi_status napi_throw_type_error(napi_env env, const char* code, const char* msg) {
    env->hasException = true;
    env->exceptionCode = code ? code : "";
    env->exceptionMessage = msg ? msg : "";
    return napi_ok;
}

inline napi_status napi_throw_error(napi_env env, const char* code, const char* msg) {
    env->hasException = true;
    env->exceptionCode = code ? code : "";
    env->exceptionMessage = msg ? msg : "";
    return napi_ok;
}

inline napi_status napi_is_arraybuffer(napi_env, napi_value value, bool* result) {
    *result = (value != nullptr && value->kind == MockNapiValue::Kind::ArrayBuffer);
    return napi_ok;
}

inline napi_status napi_get_arraybuffer_info(
    napi_env,
    napi_value value,
    void** data,
    size_t* byteLength
) {
    if (value == nullptr || value->kind != MockNapiValue::Kind::ArrayBuffer) {
        return napi_generic_failure;
    }
    *byteLength = value->buffer.bytes.size();
    *data = value->buffer.bytes.empty() ? nullptr : value->buffer.bytes.data();
    return napi_ok;
}

inline napi_status napi_create_arraybuffer(
    napi_env env,
    size_t byteLength,
    void** data,
    napi_value* result
) {
    auto* val = new MockNapiValue();
    val->kind = MockNapiValue::Kind::ArrayBuffer;
    val->buffer.bytes.resize(byteLength);
    env->allocated.push_back(val);
    *data = byteLength > 0 ? val->buffer.bytes.data() : nullptr;
    *result = val;
    return napi_ok;
}

inline napi_status napi_define_properties(
    napi_env,
    napi_value object,
    size_t propertyCount,
    const napi_property_descriptor* properties
) {
    for (size_t i = 0; i < propertyCount; ++i) {
        if (properties[i].utf8name && properties[i].method) {
            object->props[properties[i].utf8name] = reinterpret_cast<void*>(properties[i].method);
        }
    }
    return napi_ok;
}
