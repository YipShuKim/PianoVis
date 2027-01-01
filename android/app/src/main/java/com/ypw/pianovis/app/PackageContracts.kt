package com.ypw.pianovis.app

/**
 * Shared runtime contracts connecting the launch shell with feature modules.
 */
object PianoVisIntentExtras {
    /** Boolean intent extra used by automated tests to keep audio output completely silent. */
    const val TEST_MUTED = "pianovis_test_muted"
}

data class PianoVisRuntimeConfig(
    val testMuted: Boolean = false,
)

data class PendingDocumentImport(
    val uriString: String,
    val displayName: String? = null,
    val mimeType: String? = null,
)
