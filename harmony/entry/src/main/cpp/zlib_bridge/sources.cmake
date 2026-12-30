# Append source files for the zlib_bridge subsystem to PIANOVIS_NATIVE_SOURCES.
# Optional: append to PIANOVIS_EXTRA_INCLUDE_DIRS or PIANOVIS_EXTRA_LIBS.
list(APPEND PIANOVIS_NATIVE_SOURCES
    ${CMAKE_CURRENT_LIST_DIR}/zlib_bridge.cpp
)
