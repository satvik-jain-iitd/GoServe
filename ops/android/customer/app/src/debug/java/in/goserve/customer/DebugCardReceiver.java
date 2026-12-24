package in.goserve.customer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Debug builds only. Posts one sample card, as a push would:
 * adb shell am broadcast -a in.goserve.customer.DEBUG_CARD -n in.goserve.customer/.DebugCardReceiver \
 *   --es order_id o1 --es status preparing --es eta "20 min" --es kitchen "Sunita's Kitchen" --es line "On time" --es pin 4821
 */
public class DebugCardReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        OrderNotificationHelper.showLiveNotification(
                context,
                intent.getStringExtra("order_id"),
                intent.getStringExtra("status"),
                intent.getStringExtra("eta"),
                intent.getStringExtra("kitchen"),
                intent.getStringExtra("line"),
                intent.getStringExtra("pin"),
                intent.getStringExtra("rider_phone"),
                intent.getStringExtra("kitchen_phone"),
                intent.getStringExtra("call"));
    }
}
