package `in`.goserve.customer

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.text.SpannableString
import android.text.style.RelativeSizeSpan
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** The live card of an order: step word, one line, big minutes, the 5-step bar, the door PIN, one call button. */
object OrderNotificationHelper {
    const val CHANNEL_ID = "goserve_live_tracking"
    const val CHANNEL_NAME = "Live Order Tracking"
    const val TWA_CHANNEL_ID = "twa_notification_channel"
    const val TWA_CHANNEL_NAME = "Order Alerts"
    const val NOTIFICATION_ID = 4821
    private const val GROUP = "goserve_orders"
    private const val SUMMARY_ID = 4820
    private const val CARD_TIMEOUT_MS = 8L * 60 * 60 * 1000   // a card that never gets its last update goes away by itself
    private const val GOSERVE_GREEN = 0xFF45654E.toInt()
    private const val PALE = 0xFFC9D3C5.toInt()
    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    private val SEG = intArrayOf(R.id.seg0, R.id.seg1, R.id.seg2, R.id.seg3, R.id.seg4)

    /** One card per order. The same order always gets the same id, two orders never share one. */
    @JvmStatic fun notificationIdFor(orderId: String?): Int = if (orderId.isNullOrEmpty()) NOTIFICATION_ID else NOTIFICATION_ID + 1 + (orderId.hashCode() and 0xFFFF)

    @JvmStatic fun createNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        fun channel(id: String, name: String, about: String) = NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
            description = about
            enableVibration(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        manager.createNotificationChannel(channel(CHANNEL_ID, CHANNEL_NAME, "Real-time live delivery and cooking tracking on lock screen"))
        manager.createNotificationChannel(channel(TWA_CHANNEL_ID, TWA_CHANNEL_NAME, "Order alerts and status updates"))
    }

    @JvmStatic fun stepOf(status: String?): Int = OrderStage.step(status)
    @JvmStatic fun wordOf(status: String?): String = OrderStage.word(status)

    /** Frame A: the number of minutes is big, the word "min" stays small. */
    @JvmStatic fun bigNumber(label: String): CharSequence {
        val t = SpannableString(label)
        val end = label.indexOfFirst { !Character.isDigit(it) }.let { if (it < 0) label.length else it }
        if (end > 0) t.setSpan(RelativeSizeSpan(2.0f), 0, end, 0)
        return t
    }

    /** Fields the server does not send yet (kitchen, line, pin, phones) are simply left out. No number: no button. */
    @JvmStatic fun showLiveNotification(context: Context, orderId: String?, status: String?, minutesLabel: String?, kitchenName: String?, line: String?,
                                        pin: String?, riderPhone: String?, kitchenPhone: String?, call: String?) {
        if (!OrderStage.known(status)) return   // story 1901: a status this app does not know keeps the last card
        createNotificationChannel(context)
        val isDelivered = status == "delivered"
        val isDone = isDelivered || status == "cancelled"
        val id = notificationIdFor(orderId)
        val launch = context.getString(R.string.launchUrl)
        fun open(query: String) = Intent(context, LauncherActivity::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse(launch + query))

        val details = PendingIntent.getActivity(context, id,
            open(if (!orderId.isNullOrEmpty()) "?order_id=$orderId" else "").setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP), FLAGS)

        val views = RemoteViews(context.packageName, R.layout.notification_order_ongoing)
        views.setTextViewText(R.id.tv_eta_headline, wordOf(status))
        val hasLine = !line.isNullOrEmpty() && !isDone
        if (hasLine) views.setTextViewText(R.id.tv_order_status, line)
        views.setViewVisibility(R.id.tv_order_status, if (hasLine) View.VISIBLE else View.GONE)

        val hasMinutes = !minutesLabel.isNullOrEmpty() && !isDone && status != "arriving"   // at the door there are no minutes left to show
        views.setViewVisibility(R.id.tv_eta_right, if (hasMinutes) View.VISIBLE else View.GONE)
        if (hasMinutes) views.setTextViewText(R.id.tv_eta_right, bigNumber(minutesLabel!!))

        val step = stepOf(status)
        views.setViewVisibility(R.id.steps, if (isDone) View.GONE else View.VISIBLE)
        for (i in SEG.indices) views.setInt(SEG[i], "setBackgroundColor", if (i <= step) GOSERVE_GREEN else PALE)

        val showPin = !pin.isNullOrEmpty() && (status == "out_for_delivery" || status == "arriving")
        views.setViewVisibility(R.id.tv_pin, if (showPin) View.VISIBLE else View.GONE)
        if (showPin) views.setTextViewText(R.id.tv_pin, "Door PIN  $pin")

        var callIntent: PendingIntent? = null
        var callWord: String? = null
        if (!isDone) {
            val phone = if (OrderStage.callsRider(status)) riderPhone else kitchenPhone
            callWord = OrderStage.callWord(call, status, phone)
            if (callWord != null) callIntent = PendingIntent.getActivity(context, id + 100000, Intent(Intent.ACTION_DIAL, Uri.parse("tel:$phone")), FLAGS)
        } else if (isDelivered) {
            callWord = "Share feedback"
            callIntent = PendingIntent.getActivity(context, id + 200000, open("?rate_order=${orderId ?: ""}"), FLAGS)
        }
        views.setViewVisibility(R.id.bottom_row, if (showPin || callIntent != null) View.VISIBLE else View.GONE)
        if (callIntent != null) {
            views.setTextViewText(R.id.tv_call, callWord)
            views.setOnClickPendingIntent(R.id.tv_call, callIntent)
        }
        views.setViewVisibility(R.id.tv_call, if (callIntent != null) View.VISIBLE else View.GONE)

        // Collapsed: only the step word, the line and the minutes, so the line keeps its full height.
        val small = views.clone()
        small.setViewVisibility(R.id.steps, View.GONE)
        small.setViewVisibility(R.id.bottom_row, View.GONE)

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_icon)
            .setColor(GOSERVE_GREEN)
            .setSubText(if (!kitchenName.isNullOrEmpty()) kitchenName else null)   // "GoServe · <kitchen> · now"
            .setShowWhen(true)
            .setContentTitle(wordOf(status))   // the group row and a phone that cannot show custom views read these
            .setContentText(if (hasMinutes) minutesLabel else (line ?: ""))
            .setCustomContentView(small)
            .setCustomBigContentView(views)
            .setStyle(NotificationCompat.DecoratedCustomViewStyle())
            .setContentIntent(details)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)   // a refresh updates the minutes without a new sound
            .setOngoing(!isDone)
            .setAutoCancel(isDone)
            .setGroup(GROUP)
        if (!isDone) builder.setTimeoutAfter(CARD_TIMEOUT_MS)
        try {
            val nm = NotificationManagerCompat.from(context)
            nm.notify(id, builder.build())
            showSummary(context, nm)
        } catch (se: SecurityException) {
            // POST_NOTIFICATIONS is not granted
        }
    }

    /** Two order cards group under one row; that row says how many orders, never a blank body. */
    @JvmStatic fun showSummary(context: Context, nm: NotificationManagerCompat) {
        val m = context.getSystemService(NotificationManager::class.java) ?: return
        val n = m.activeNotifications.count { it.id != SUMMARY_ID && GROUP == it.notification.group }
        if (n < 2) { nm.cancel(SUMMARY_ID); return }
        val text = "$n orders"
        nm.notify(SUMMARY_ID, NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_icon)
            .setColor(GOSERVE_GREEN)
            .setContentTitle(text)
            .setContentText(text)
            .setStyle(NotificationCompat.InboxStyle().setSummaryText(text))
            .setGroup(GROUP)
            .setGroupSummary(true)
            .setOnlyAlertOnce(true)
            .build())
    }
}
