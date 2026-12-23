package in.goserve.customer;

import android.util.Log;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * GoServe FCM Service
 * Receives push notifications from Firebase Cloud Messaging and renders
 * a single standardized Blinkit/Swiggy-style live tracking card (no duplicates).
 */
public class GoServeFCMService extends FirebaseMessagingService {

    private static final String TAG = "GoServeFCM";

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        Log.d(TAG, "FCM token changed");   // item 11: the token is a secret; it is never printed. The next open of the app sends the saved one (LauncherActivity adds fcm_token), so a rotation re-registers.
        getSharedPreferences("goserve_fcm", MODE_PRIVATE)
                .edit()
                .putString("token", token)
                .apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        Log.d(TAG, "FCM message received from: " + remoteMessage.getFrom());

        Map<String, String> data = remoteMessage.getData();
        String body = data.getOrDefault("body", "Your order has an update.");
        String status = data.getOrDefault("status", "placed");
        String orderId = data.getOrDefault("order_id", "");
        String etaMin = data.getOrDefault("eta_min", "");

        if (remoteMessage.getNotification() != null) {
            String notifBody = remoteMessage.getNotification().getBody();
            if (notifBody != null) body = notifBody;
        }

        android.content.SharedPreferences drawn = getSharedPreferences("goserve_card_steps", MODE_PRIVATE);
        if (OrderStage.isOld(drawn.getInt(orderId, -1), status)) {   // 24 Dec: a late "On the way" never covers "Delivered"
            Log.d(TAG, "Dropped an older step: " + status);
            return;
        }
        if (OrderStage.known(status)) {
            android.content.SharedPreferences.Editor e = drawn.edit();
            if (drawn.getAll().size() > 50) e.clear();   // one number per order; the old ones are of no use any more
            e.putInt(orderId, OrderStage.order(status)).apply();
        }

        String etaLabel = "";
        if (!etaMin.isEmpty() && !"delivered".equals(status) && !"cancelled".equals(status)) {
            try {
                int mins = (int) Math.ceil(Double.parseDouble(etaMin));
                if (mins > 0) etaLabel = mins + " min";
            } catch (NumberFormatException ignored) {}
        }

        Log.d(TAG, "Showing live card: status=" + status + " | " + etaLabel);
        OrderNotificationHelper.createNotificationChannel(this);
        OrderNotificationHelper.showLiveNotification(
                this,
                orderId,
                status,
                etaLabel,
                data.getOrDefault("kitchen", ""),
                data.getOrDefault("line", ""),
                data.getOrDefault("pin", ""),
                data.getOrDefault("rider_phone", ""),
                data.getOrDefault("kitchen_phone", ""),
                data.getOrDefault("call", "")
        );
    }
}
