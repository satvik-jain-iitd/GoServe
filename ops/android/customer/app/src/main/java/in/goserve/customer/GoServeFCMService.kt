package `in`.goserve.customer

import android.util.Log
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlin.math.ceil

/** Receives a push from Firebase and draws the one live card of its order (no duplicates). */
class GoServeFCMService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d(TAG, "FCM token changed")   // the token is a secret; it is never printed. The next open of the app sends the saved one.
        getSharedPreferences("goserve_fcm", MODE_PRIVATE).edit().putString("token", token).apply()
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        val data = remoteMessage.data
        if (BuildConfig.APP != "customer") { StaffAlert.read(data)?.let { StaffAlert.show(this, it) }; return }   // 26 Dec 2026: an alert of the new kind (CR-0175), for the kitchen, the rider and the admin
        val status = data["status"] ?: "placed"
        val orderId = data["order_id"] ?: ""
        val etaMin = data["eta_min"] ?: ""

        val drawn = getSharedPreferences("goserve_card_steps", MODE_PRIVATE)
        if (OrderStage.isOld(drawn.getInt(orderId, -1), status)) {   // 24 Dec: a late "On the way" never covers "Delivered"
            Log.d(TAG, "Dropped an older step: $status")
            return
        }
        if (OrderStage.known(status)) {
            val e = drawn.edit()
            if (drawn.all.size > 50) e.clear()   // one number per order; the old ones are of no use any more
            e.putInt(orderId, OrderStage.order(status)).apply()
        }
        var etaLabel = ""
        if (etaMin.isNotEmpty() && status != "delivered" && status != "cancelled") {
            val mins = etaMin.toDoubleOrNull()?.let { ceil(it).toInt() } ?: 0
            if (mins > 0) etaLabel = "$mins min"
        }
        OrderNotificationHelper.showLiveNotification(this, orderId, status, etaLabel, data["kitchen"] ?: "", data["line"] ?: "", data["pin"] ?: "",
            data["rider_phone"] ?: "", data["kitchen_phone"] ?: "", data["call"] ?: "")
    }

    private companion object { const val TAG = "GoServeFCM" }
}
