package `in`.goserve.customer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray

/**
 * 26 Dec 2026 (CR-0175): an alert of the new kind, drawn by the app itself so it comes with the app closed. The server decides who, when, how loud and the words;
 * this shows it, says "heard", rings for a ring until it is answered, and does the one thing of a button. Old news never covers new: one tag, one card.
 */
object StaffAlert {
    private const val RING = "goserve_ring_v1"
    private const val SOUND = "goserve_sound_v1"
    private const val QUIET = "goserve_quiet_v1"
    private val ACTS = setOf("ok", "ready", "coming", "on_it", "good", "not_good", "tell_open")   // what the server does for one tap; every other button opens the app
    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

    /**
     * The server sends the whole alert as JSON text in the field "m" (supabase/functions/_shared/fcm.ts, noticeData). This reads it into plain text fields:
     * title, body, level, tag, send, receipt, url, stop, and buttons (still JSON text). Null when the message is not an alert of the new kind.
     */
    @JvmStatic fun read(data: Map<String, String>): Map<String, String>? {
        val m = data["m"] ?: return null
        return try {
            val o = org.json.JSONObject(m)
            if (!o.has("level") || !o.has("receipt")) return null
            val out = HashMap<String, String>(data)
            for (k in o.keys()) if (!o.isNull(k)) out[k] = o.get(k).toString()
            out
        } catch (e: Exception) { null }
    }

    @JvmStatic fun channels(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val m = context.getSystemService(NotificationManager::class.java) ?: return
        // The ring's own sound comes from RingService (the alarm line of the phone, so it sounds on silent too); its channel only lights the screen.
        m.createNotificationChannel(NotificationChannel(RING, "New orders and deliveries", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Rings until you answer"; setSound(null, null); enableVibration(false); lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC; setBypassDnd(true)
        })
        m.createNotificationChannel(NotificationChannel(SOUND, "Alerts", NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build())
            enableVibration(true); lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
        })
        m.createNotificationChannel(NotificationChannel(QUIET, "Quiet news", NotificationManager.IMPORTANCE_LOW))
    }

    private fun idOf(tag: String) = 6000 + (tag.hashCode() and 0xFFFF)

    @JvmStatic fun show(context: Context, d: Map<String, String>) {
        channels(context)
        val send = d["send"] ?: "0"
        val receipt = d["receipt"] ?: ""
        val tag = d["tag"] ?: send
        val stop = d["stop"] == "true" || d["stop"] == "1"
        val ring = d["level"] == "ring" && !stop
        val quiet = d["level"] == "silent" || stop
        val nm = NotificationManagerCompat.from(context)
        Server.call(context, "notice_heard_v1", """{"p_send":${send.toLongOrNull() ?: 0},"p_receipt":${Server.q(receipt)}}""")
        Phone.beat(context)

        if (stop) RingService.stop(context, tag)
        if (stop && d["title"].isNullOrEmpty()) { nm.cancel(idOf(tag)); return }   // answered on another phone: the card goes

        val start = context.getString(R.string.launchUrl)
        val url = d["url"]?.let { if (it.startsWith("/")) Uri.parse(start).buildUpon().encodedPath(it.substringBefore('?')).encodedQuery(it.substringAfter('?', "").ifEmpty { null }).build().toString() else it } ?: start
        fun open(code: Int) = PendingIntent.getActivity(context, idOf(tag) + code,
            Intent(context, LauncherActivity::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse(url)).putExtra("gs_tag", tag).setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)

        val b = NotificationCompat.Builder(context, if (ring) RING else if (quiet) QUIET else SOUND)
            .setSmallIcon(R.drawable.ic_notification_icon).setColor(0xFF45654E.toInt())
            .setContentTitle(d["title"] ?: "").setContentText(d["body"] ?: "").setStyle(NotificationCompat.BigTextStyle().bigText(d["body"] ?: ""))
            .setContentIntent(open(0)).setAutoCancel(!ring).setOngoing(ring).setOnlyAlertOnce(false)
            .setPriority(if (quiet) NotificationCompat.PRIORITY_LOW else NotificationCompat.PRIORITY_MAX)
            .setCategory(if (ring) NotificationCompat.CATEGORY_CALL else NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        if (ring) b.setFullScreenIntent(open(1), true)   // over the lock screen, on a dark phone
        try {
            val buttons = JSONArray(d["buttons"] ?: "[]")
            for (i in 0 until minOf(buttons.length(), 2)) {
                val o = buttons.getJSONObject(i)
                val act = o.optString("do")
                val tap = if (act in ACTS) PendingIntent.getBroadcast(context, idOf(tag) + 10 + i,
                    Intent(context, NoticeActionReceiver::class.java).putExtra("send", send).putExtra("receipt", receipt).putExtra("do", act).putExtra("tag", tag), FLAGS) else open(10 + i)
                b.addAction(0, o.optString("words"), tap)
            }
        } catch (e: Exception) { /* no buttons: a tap opens the app */ }
        try { nm.notify(idOf(tag), b.build()) } catch (e: SecurityException) { /* alerts are off for this app */ }
        if (ring) RingService.start(context, tag)
    }

    /** A tap, or the app coming to the front for this alert: the bell stops and the card goes. */
    @JvmStatic fun answered(context: Context, tag: String?) {
        RingService.stop(context, tag)
        if (tag != null) NotificationManagerCompat.from(context).cancel(idOf(tag))
    }
}

/** The phone's own key from the server ("phone:<app>:<id>:<key>"): it can only say "I am here", so the owner sees a phone that went silent. */
object Phone {
    @JvmStatic fun keep(context: Context, id: String, key: String) = context.getSharedPreferences("goserve_phone", Context.MODE_PRIVATE).edit().putString("id", id).putString("key", key).apply()
    @JvmStatic fun beat(context: Context) {
        val p = context.getSharedPreferences("goserve_phone", Context.MODE_PRIVATE)
        val id = p.getString("id", null)?.toLongOrNull() ?: return
        val now = System.currentTimeMillis()
        if (now - p.getLong("beat", 0) < 10 * 60_000) return   // at most every ten minutes
        p.edit().putLong("beat", now).apply()
        Server.call(context, "device_beat_v1", """{"p_device":$id,"p_key":${Server.q(p.getString("key", ""))}}""")
    }
}
