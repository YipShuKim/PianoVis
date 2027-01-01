# Append source files for the stage3d subsystem to PIANOVIS_NATIVE_SOURCES.
# Optional: append to PIANOVIS_EXTRA_INCLUDE_DIRS or PIANOVIS_EXTRA_LIBS.
list(APPEND PIANOVIS_NATIVE_SOURCES
    ${CMAKE_CURRENT_LIST_DIR}/glb_loader.cpp
    ${CMAKE_CURRENT_LIST_DIR}/piano_geometry.cpp
    ${CMAKE_CURRENT_LIST_DIR}/hand_kinematics.cpp
    ${CMAKE_CURRENT_LIST_DIR}/piano_renderer.cpp
    ${CMAKE_CURRENT_LIST_DIR}/stage3d_bridge.cpp
)
