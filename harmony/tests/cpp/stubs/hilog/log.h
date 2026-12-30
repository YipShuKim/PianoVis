#pragma once

#include <cstdio>

#define LOG_APP 0
#ifndef LOG_DOMAIN
#define LOG_DOMAIN 0
#endif
#ifndef LOG_TAG
#define LOG_TAG "Test"
#endif

#define OH_LOG_DEBUG(type, fmt, ...) ((void)0)
#define OH_LOG_INFO(type, fmt, ...)  ((void)0)
#define OH_LOG_WARN(type, fmt, ...)  ((void)0)
#define OH_LOG_ERROR(type, fmt, ...) ((void)0)
#define OH_LOG_FATAL(type, fmt, ...) ((void)0)
