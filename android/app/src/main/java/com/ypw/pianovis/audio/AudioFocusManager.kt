package com.ypw.pianovis.audio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper

/**
 * Handles Android audio focus transitions and headphone-unplug (`ACTION_AUDIO_BECOMING_NOISY`)
 * events. Strictly no-ops when [testMuted] is true so automated tests never touch system audio.
 */
class AudioFocusManager(
    context: Context,
    private val testMuted: Boolean = false,
    private val callbacks: Callbacks,
) {
    interface Callbacks {
        /** Transient focus loss or headphone unplug: pause playback cleanly. */
        fun onPauseRequested(permanentLoss: Boolean)

        /** Audio focus regained after transient interruption. */
        fun onFocusRegained()

        /** Transient ducking state changed (e.g. navigation prompt or notification). */
        fun onDuckChanged(ducked: Boolean)
    }

    private val appContext = context.applicationContext
    private val audioManager: AudioManager? = if (testMuted) {
        null
    } else {
        runCatching { appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager }.getOrNull()
    }
    private val mainHandler = runCatching { Handler(Looper.getMainLooper()) }.getOrNull()

    private var focusRequest: AudioFocusRequest? = null
    private var hasFocus = false
    private var noisyReceiverRegistered = false
    private var resumeOnFocusGain = false

    private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { change ->
        when (change) {
            AudioManager.AUDIOFOCUS_LOSS -> {
                hasFocus = false
                resumeOnFocusGain = false
                callbacks.onDuckChanged(false)
                callbacks.onPauseRequested(permanentLoss = true)
            }

            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                hasFocus = false
                resumeOnFocusGain = true
                callbacks.onDuckChanged(false)
                callbacks.onPauseRequested(permanentLoss = false)
            }

            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                callbacks.onDuckChanged(true)
            }

            AudioManager.AUDIOFOCUS_GAIN -> {
                hasFocus = true
                callbacks.onDuckChanged(false)
                if (resumeOnFocusGain) {
                    resumeOnFocusGain = false
                    callbacks.onFocusRegained()
                }
            }
        }
    }

    private val becomingNoisyReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) {
                callbacks.onPauseRequested(permanentLoss = false)
            }
        }
    }

    fun requestFocus(): Boolean {
        if (testMuted) {
            hasFocus = true
            return true
        }
        val manager = audioManager ?: return false
        if (hasFocus) {
            registerNoisyReceiver()
            return true
        }

        val attributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()

        val requestBuilder = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attributes)
            .setAcceptsDelayedFocusGain(true)
            .setWillPauseWhenDucked(false)

        if (mainHandler != null) {
            requestBuilder.setOnAudioFocusChangeListener(focusChangeListener, mainHandler)
        } else {
            requestBuilder.setOnAudioFocusChangeListener(focusChangeListener)
        }

        val request = requestBuilder.build()
        focusRequest = request
        val result = runCatching { manager.requestAudioFocus(request) }
            .getOrDefault(AudioManager.AUDIOFOCUS_REQUEST_FAILED)
        hasFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        if (hasFocus) {
            resumeOnFocusGain = false
            registerNoisyReceiver()
        }
        return hasFocus
    }

    fun abandonFocus() {
        unregisterNoisyReceiver()
        callbacks.onDuckChanged(false)
        resumeOnFocusGain = false
        if (testMuted) {
            hasFocus = false
            return
        }
        val manager = audioManager ?: return
        val request = focusRequest
        if (request != null) {
            runCatching { manager.abandonAudioFocusRequest(request) }
        }
        focusRequest = null
        hasFocus = false
    }

    fun release() {
        abandonFocus()
    }

    private fun registerNoisyReceiver() {
        if (testMuted || noisyReceiverRegistered) return
        val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                appContext.registerReceiver(becomingNoisyReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                appContext.registerReceiver(becomingNoisyReceiver, filter)
            }
            noisyReceiverRegistered = true
        }
    }

    private fun unregisterNoisyReceiver() {
        if (!noisyReceiverRegistered) return
        runCatching { appContext.unregisterReceiver(becomingNoisyReceiver) }
        noisyReceiverRegistered = false
    }
}
