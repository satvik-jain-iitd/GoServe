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

        String stage = "placed";
        String headline = "Order Placed";
        int progress = 15;

        switch (status) {
            case "accepted":
                stage = "cooking";
                headline = "Order Accepted";
                progress = 35;
                break;
            case "preparing":
                stage = "cooking";
                headline = "Preparing Order";
                progress = 55;
                break;
            case "ready":
                stage = "cooking";
                headline = "Order Ready";
                progress = 75;
                break;
            case "out_for_delivery":
                stage = "transit";
                headline = "On the Way";
                progress = 90;
                break;
            case "delivered":
                stage = "delivered";
                headline = "Order Delivered";
                progress = 100;
                break;
            case "cancelled":
                stage = "cancelled";
                headline = "Order Cancelled";
                progress = 100;
                break;
        }

        String etaLabel = "";
        if (!etaMin.isEmpty() && !"delivered".equals(status) && !"cancelled".equals(status)) {
            try {
                int mins = (int) Math.ceil(Double.parseDouble(etaMin));
                if (mins > 0) etaLabel = mins + " min";
            } catch (NumberFormatException ignored) {}
        }

        Log.d(TAG, "Showing live card: " + headline + " | " + etaLabel + " | " + body + " | status=" + status);
        OrderNotificationHelper.createNotificationChannel(this);
        OrderNotificationHelper.showLiveNotification(
                this,
                orderId,
                stage,
                etaLabel,
                headline,
                body,
                progress,
                null,
                null
        );
    }
}
