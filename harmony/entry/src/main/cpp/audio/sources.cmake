# Append source files for the audio subsystem to PIANOVIS_NATIVE_SOURCES.
# Link HarmonyOS media codec / demuxer / source NDK libraries for MP3 decoding.
list(APPEND PIANOVIS_NATIVE_SOURCES
    ${CMAKE_CURRENT_LIST_DIR}/metronome_engine.cpp
    ${CMAKE_CURRENT_LIST_DIR}/solfege_voice_engine.cpp
    ${CMAKE_CURRENT_LIST_DIR}/mp3_decoder.cpp
    ${CMAKE_CURRENT_LIST_DIR}/piano_audio_engine.cpp
    ${CMAKE_CURRENT_LIST_DIR}/audio_bridge.cpp
)

list(APPEND PIANOVIS_EXTRA_LIBS
    libnative_media_acodec.so
    libnative_media_avdemuxer.so
    libnative_media_avsource.so
    libnative_media_codecbase.so
    libnative_media_core.so
)
