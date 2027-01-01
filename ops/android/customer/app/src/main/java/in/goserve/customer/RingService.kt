package `in`.goserve.customer

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat

/**
 * The bell of a new order or a new delivery (CR-0175, 011). It sounds on the phone's alarm line, so a silent phone rings too, and keeps on until it is
 * answered or 60 seconds have passed (the server then sends the next ring). One bell at a time; the last tag that asked owns it.
 */
class RingService : Service() {
    private var player: MediaPlayer? = null
    private val clock = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            val tag = intent.getStringExtra("tag")
            if (tag == null || tag == ringing) quiet()
            return START_NOT_STICKY
        }
        ringing = intent?.getStringExtra("tag")
        StaffAlert.channels(this)
        val card = NotificationCompat.Builder(this, "goserve_quiet_v1").setSmallIcon(R.drawable.ic_notification_icon).setContentTitle(getString(R.string.appName)).setContentText("Ringing").setOngoing(true).build()
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(4810, card, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(4810, card)
        } catch (e: Exception) { /* Android refused the service from the background: the alert's own card still shows */ }
        if (player == null) try {
            player = MediaPlayer().apply {
                setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                setDataSource(this@RingService, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
                isLooping = true
                prepare()
                start()
            }
            @Suppress("DEPRECATION") val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            if (Build.VERSION.SDK_INT >= 26) v?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 400, 150, 400, 150, 800, 1000), 0)) else v?.vibrate(longArrayOf(0, 400, 150, 400, 150, 800, 1000), 0)
        } catch (e: Exception) { player = null }
        clock.removeCallbacksAndMessages(null)
        clock.postDelayed({ quiet() }, 60_000)
        return START_NOT_STICKY
    }

    private fun quiet() {
        clock.removeCallbacksAndMessages(null)
        try { player?.stop(); player?.release() } catch (e: Exception) { /* already gone */ }
        player = null
        (getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator)?.cancel()
        ringing = null
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else stopForeground(true)
        stopSelf()
    }

    override fun onDestroy() { try { player?.release() } catch (e: Exception) { /* gone */ }; player = null; super.onDestroy() }

    companion object {
        private const val STOP = "in.goserve.RING_STOP"
        @Volatile private var ringing: String? = null

        @JvmStatic fun start(context: Context, tag: String) {
            val i = Intent(context, RingService::class.java).putExtra("tag", tag)
            try { if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(i) else context.startService(i) } catch (e: Exception) { /* not allowed now: the card shows without the bell */ }
        }

        /** Stops the bell of this tag; with no tag, whatever rings. */
        @JvmStatic fun stop(context: Context, tag: String?) {
            if (ringing == null) return
            try { context.startService(Intent(context, RingService::class.java).setAction(STOP).putExtra("tag", tag)) } catch (e: Exception) { /* it ends by its clock */ }
        }
    }
}
