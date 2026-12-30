cmake_minimum_required(VERSION 3.5.0)
project(pianovis_native LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(PIANOVIS_CPP_ROOT ${CMAKE_CURRENT_SOURCE_DIR})

if(DEFINED PACKAGE_FIND_FILE)
    include(${PACKAGE_FIND_FILE})
endif()

set(PIANOVIS_NATIVE_SOURCES
    ${PIANOVIS_CPP_ROOT}/napi_init.cpp
)
set(PIANOVIS_EXTRA_INCLUDE_DIRS)
set(PIANOVIS_EXTRA_LIBS)

# Auto-include modular subsystem source lists so feature directories evolve independently.
foreach(SUBMODULE zlib_bridge audio stage3d)
    set(SUBMODULE_CMAKE "${PIANOVIS_CPP_ROOT}/${SUBMODULE}/sources.cmake")
    if(EXISTS "${SUBMODULE_CMAKE}")
        include("${SUBMODULE_CMAKE}")
    endif()
endforeach()

add_library(pianovis_native SHARED ${PIANOVIS_NATIVE_SOURCES})

target_include_directories(pianovis_native PRIVATE
    ${PIANOVIS_CPP_ROOT}
    ${PIANOVIS_CPP_ROOT}/zlib_bridge
    ${PIANOVIS_CPP_ROOT}/audio
    ${PIANOVIS_CPP_ROOT}/stage3d
    ${PIANOVIS_EXTRA_INCLUDE_DIRS}
)

target_link_libraries(pianovis_native PUBLIC
    libace_napi.z.so
    libace_ndk.z.so
    libEGL.so
    libGLESv3.so
    libohaudio.so
    libz.so
    libhilog_ndk.z.so
    librawfile.z.so
    libnative_window.so
    ${PIANOVIS_EXTRA_LIBS}
)
