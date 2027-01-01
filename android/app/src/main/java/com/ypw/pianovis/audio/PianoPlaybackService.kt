package com.ypw.pianovis.audio

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.media.app.NotificationCompat.MediaStyle
import androidx.media.session.MediaButtonReceiver
import kotlin.math.roundToLong

/**
 * Foreground `mediaPlayback` service hosting [MediaSessionCompat] and lock-screen/notification
 * controls (Play, Pause, Previous, Next, SeekTo).
 *
 * Purely offline (zero network permissions) and strictly a safe no-op when [testMuted] is true.
 */
class PianoPlaybackService : Service() {

    private var mediaSession: MediaSessionCompat? = null
    private var lastMetadata: AudioPlaybackMetadata = AudioPlaybackMetadata(title = "PianoVis", artist = "")

    override fun onCreate() {
        super.onCreate()
        if (testMuted) return
        ensureNotificationChannel()
        val session = MediaSessionCompat(this, SESSION_TAG).apply {
            setCallback(object : MediaSessionCompat.Callback() {
                override fun onPlay() {
                    commandListener?.onPlay()
                }

                override fun onPause() {
                    commandListener?.onPause()
                }

                override fun onSkipToNext() {
                    commandListener?.onNextTrack()
                }

                override fun onSkipToPrevious() {
                    commandListener?.onPreviousTrack()
                }

                override fun onSeekTo(pos: Long) {
                    commandListener?.onSeekTo((pos.coerceAtLeast(0L)).toDouble() / 1000.0)
                }

                override fun onStop() {
                    commandListener?.onStop()
                    stopForegroundAndSelf()
                }
            })
            isActive = true
        }
        mediaSession = session
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (testMuted) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (intent == null) {
            return START_NOT_STICKY
        }

        when (intent.action) {
            ACTION_STOP -> {
                commandListener?.onStop()
                stopForegroundAndSelf()
                return START_NOT_STICKY
            }

            ACTION_PLAY -> commandListener?.onPlay()
            ACTION_PAUSE -> commandListener?.onPause()
            ACTION_TOGGLE_PLAY_PAUSE -> commandListener?.onTogglePlayPause()
            ACTION_NEXT -> commandListener?.onNextTrack()
            ACTION_PREV -> commandListener?.onPreviousTrack()
            ACTION_UPDATE_METADATA -> {
                val meta = AudioPlaybackMetadata(
                    title = intent.getStringExtra(EXTRA_TITLE).orEmpty().ifBlank { "PianoVis" },
                    artist = intent.getStringExtra(EXTRA_ARTIST).orEmpty(),
                    album = intent.getStringExtra(EXTRA_ALBUM).orEmpty().ifBlank { "PianoVis" },
                    durationSec = intent.getDoubleExtra(EXTRA_DURATION_SEC, 0.0).coerceAtLeast(0.0),
                    positionSec = intent.getDoubleExtra(EXTRA_POSITION_SEC, 0.0).coerceAtLeast(0.0),
                    isPlaying = intent.getBooleanExtra(EXTRA_IS_PLAYING, false),
                    queueIndex = intent.getIntExtra(EXTRA_QUEUE_INDEX, 0).coerceAtLeast(0),
                    queueCount = intent.getIntExtra(EXTRA_QUEUE_COUNT, 1).coerceAtLeast(1),
                    actionPreviousLabel = intent.getStringExtra(EXTRA_LABEL_PREV).orEmpty().ifBlank { "Previous" },
                    actionPlayLabel = intent.getStringExtra(EXTRA_LABEL_PLAY).orEmpty().ifBlank { "Play" },
                    actionPauseLabel = intent.getStringExtra(EXTRA_LABEL_PAUSE).orEmpty().ifBlank { "Pause" },
                    actionNextLabel = intent.getStringExtra(EXTRA_LABEL_NEXT).orEmpty().ifBlank { "Next" },
                    channelName = intent.getStringExtra(EXTRA_CHANNEL_NAME).orEmpty().ifBlank { "PianoVis" },
                )
                lastMetadata = meta
                ensureNotificationChannel(meta.channelName)
                publishSessionAndNotification(meta)
            }

            Intent.ACTION_MEDIA_BUTTON -> {
                mediaSession?.let { MediaButtonReceiver.handleIntent(it, intent) }
            }
        }

        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        mediaSession?.isActive = false
        mediaSession?.release()
        mediaSession = null
        super.onDestroy()
    }

    private fun publishSessionAndNotification(meta: AudioPlaybackMetadata) {
        val session = mediaSession ?: return
        val durationMs = (meta.durationSec * 1000.0).roundToLong().coerceAtLeast(0L)
        val positionMs = (meta.positionSec * 1000.0).roundToLong().coerceIn(
            0L,
            if (durationMs > 0L) durationMs else Long.MAX_VALUE,
        )

        val md = MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, meta.title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, meta.artist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, meta.album)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
            .putLong(MediaMetadataCompat.METADATA_KEY_TRACK_NUMBER, (meta.queueIndex + 1).toLong())
            .putLong(MediaMetadataCompat.METADATA_KEY_NUM_TRACKS, meta.queueCount.toLong())
            .build()
        session.setMetadata(md)

        val hasQueue = meta.queueCount > 1
        var actions = PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_SEEK_TO or
            PlaybackStateCompat.ACTION_STOP
        if (hasQueue) {
            actions = actions or
                PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
        }

        val stateCode = if (meta.isPlaying) {
            PlaybackStateCompat.STATE_PLAYING
        } else {
            PlaybackStateCompat.STATE_PAUSED
        }
        val state = PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(stateCode, positionMs, if (meta.isPlaying) 1f else 0f)
            .build()
        session.setPlaybackState(state)

        val notification = buildNotification(meta, session)
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        }
    }

    private fun buildNotification(
        meta: AudioPlaybackMetadata,
        session: MediaSessionCompat,
    ): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val contentIntent = if (launchIntent != null) {
            PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        } else {
            null
        }

        val prevIntent = servicePendingIntent(ACTION_PREV, 1)
        val toggleIntent = servicePendingIntent(if (meta.isPlaying) ACTION_PAUSE else ACTION_PLAY, 2)
        val nextIntent = servicePendingIntent(ACTION_NEXT, 3)

        val iconRes = applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_media_play

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(iconRes)
            .setContentTitle(meta.title)
            .setContentText(meta.artist)
            .setSubText(meta.album)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setOngoing(meta.isPlaying)
            .setContentIntent(contentIntent)
            .addAction(android.R.drawable.ic_media_previous, meta.actionPreviousLabel, prevIntent)
            .addAction(
                if (meta.isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
                if (meta.isPlaying) meta.actionPauseLabel else meta.actionPlayLabel,
                toggleIntent,
            )
            .addAction(android.R.drawable.ic_media_next, meta.actionNextLabel, nextIntent)
            .setStyle(
                MediaStyle()
                    .setMediaSession(session.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2),
            )

        return builder.build()
    }

    private fun servicePendingIntent(action: String, requestCode: Int): PendingIntent {
        val intent = Intent(this, PianoPlaybackService::class.java).setAction(action)
        return PendingIntent.getService(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun ensureNotificationChannel(channelName: String = "PianoVis") {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val existing = manager.getNotificationChannel(CHANNEL_ID)
        if (existing != null && existing.name == channelName) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            channelName,
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    private fun stopForegroundAndSelf() {
        runCatching { stopForeground(STOP_FOREGROUND_REMOVE) }
        stopSelf()
    }

    companion object {
        private const val SESSION_TAG = "PianoVisMediaSession"
        private const val CHANNEL_ID = "pianovis_playback"
        private const val NOTIFICATION_ID = 4108

        const val ACTION_PLAY = "com.ypw.pianovis.audio.ACTION_PLAY"
        const val ACTION_PAUSE = "com.ypw.pianovis.audio.ACTION_PAUSE"
        const val ACTION_TOGGLE_PLAY_PAUSE = "com.ypw.pianovis.audio.ACTION_TOGGLE_PLAY_PAUSE"
        const val ACTION_NEXT = "com.ypw.pianovis.audio.ACTION_NEXT"
        const val ACTION_PREV = "com.ypw.pianovis.audio.ACTION_PREV"
        const val ACTION_STOP = "com.ypw.pianovis.audio.ACTION_STOP"
        const val ACTION_UPDATE_METADATA = "com.ypw.pianovis.audio.ACTION_UPDATE_METADATA"

        private const val EXTRA_TITLE = "title"
        private const val EXTRA_ARTIST = "artist"
        private const val EXTRA_ALBUM = "album"
        private const val EXTRA_DURATION_SEC = "duration_sec"
        private const val EXTRA_POSITION_SEC = "position_sec"
        private const val EXTRA_IS_PLAYING = "is_playing"
        private const val EXTRA_QUEUE_INDEX = "queue_index"
        private const val EXTRA_QUEUE_COUNT = "queue_count"
        private const val EXTRA_LABEL_PREV = "label_prev"
        private const val EXTRA_LABEL_PLAY = "label_play"
        private const val EXTRA_LABEL_PAUSE = "label_pause"
        private const val EXTRA_LABEL_NEXT = "label_next"
        private const val EXTRA_CHANNEL_NAME = "channel_name"

        @Volatile
        private var testMuted: Boolean = false

        @Volatile
        private var commandListener: MediaSessionCommandListener? = null

        fun setTestMuted(muted: Boolean) {
            testMuted = muted
        }

        fun isTestMuted(): Boolean = testMuted

        fun setCommandListener(listener: MediaSessionCommandListener?) {
            commandListener = listener
        }

        /** Updates lock-screen / notification metadata. Safe no-op when [testMuted] is true. */
        fun startOrUpdate(context: Context, metadata: AudioPlaybackMetadata) {
            if (testMuted) return
            val intent = Intent(context.applicationContext, PianoPlaybackService::class.java).apply {
                action = ACTION_UPDATE_METADATA
                putExtra(EXTRA_TITLE, metadata.title)
                putExtra(EXTRA_ARTIST, metadata.artist)
                putExtra(EXTRA_ALBUM, metadata.album)
                putExtra(EXTRA_DURATION_SEC, metadata.durationSec)
                putExtra(EXTRA_POSITION_SEC, metadata.positionSec)
                putExtra(EXTRA_IS_PLAYING, metadata.isPlaying)
                putExtra(EXTRA_QUEUE_INDEX, metadata.queueIndex)
                putExtra(EXTRA_QUEUE_COUNT, metadata.queueCount)
                putExtra(EXTRA_LABEL_PREV, metadata.actionPreviousLabel)
                putExtra(EXTRA_LABEL_PLAY, metadata.actionPlayLabel)
                putExtra(EXTRA_LABEL_PAUSE, metadata.actionPauseLabel)
                putExtra(EXTRA_LABEL_NEXT, metadata.actionNextLabel)
                putExtra(EXTRA_CHANNEL_NAME, metadata.channelName)
            }
            runCatching {
                ContextCompat.startForegroundService(context.applicationContext, intent)
            }
        }

        /** Stops foreground playback notification cleanly. Safe no-op when [testMuted] is true. */
        fun stop(context: Context) {
            if (testMuted) return
            runCatching {
                val intent = Intent(context.applicationContext, PianoPlaybackService::class.java)
                context.applicationContext.stopService(intent)
            }
        }
    }
}
