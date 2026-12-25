package `in`.goserve.customer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Debug builds only. Posts one sample card, as a push would:
 * adb shell am broadcast -a in.goserve.customer.DEBUG_CARD -n in.goserve.customer/.DebugCardReceiver \
 *   --es order_id o1 --es status preparing --es eta "20 min" --es kitchen "Sunita's Kitchen" --es line "On time" --es pin 4821
 */
class DebugCardReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        fun s(k: String) = intent.getStringExtra(k)
        OrderNotificationHelper.showLiveNotification(context, s("order_id"), s("status"), s("eta"), s("kitchen"), s("line"), s("pin"), s("rider_phone"), s("kitchen_phone"), s("call"))
    }
}
