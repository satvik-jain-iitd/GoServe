package in.goserve.customer;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * OrderNotificationHelper manages pure native ongoing live tracking notifications
 * for GoServe TWA customer wrapper (symmetric system card, progress bar, action buttons).
 */
public class OrderNotificationHelper {

    public static final String CHANNEL_ID = "goserve_live_tracking";
    public static final String CHANNEL_NAME = "Live Order Tracking";
    public static final String TWA_CHANNEL_ID = "twa_notification_channel";
    public static final String TWA_CHANNEL_NAME = "Order Alerts";
    public static final String DEFAULT_HOST = "https://goserve-app.pages.dev/customer/";
    public static final String DEFAULT_SUPPORT_PHONE = "+919876543210";
    public static final int NOTIFICATION_ID = 4821;
    private static final long CARD_TIMEOUT_MS = 8L * 60 * 60 * 1000;   // item 11: a card that never gets its last update goes away by itself

    /** Item 27: one card per order. The same order always gets the same id, two orders never share one. */
    public static int notificationIdFor(String orderId) {
        return (orderId == null || orderId.isEmpty()) ? NOTIFICATION_ID : NOTIFICATION_ID + 1 + (orderId.hashCode() & 0xFFFF);
    }
    private static final int GOSERVE_GREEN = 0xFF45654E;

    public static void createNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) {
                NotificationChannel liveChannel = new NotificationChannel(
                        CHANNEL_ID,
                        CHANNEL_NAME,
                        NotificationManager.IMPORTANCE_HIGH
                );
                liveChannel.setDescription("Real-time live delivery and cooking tracking on lock screen");
                liveChannel.enableVibration(true);
                liveChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
                manager.createNotificationChannel(liveChannel);

                NotificationChannel twaChannel = new NotificationChannel(
                        TWA_CHANNEL_ID,
                        TWA_CHANNEL_NAME,
                        NotificationManager.IMPORTANCE_HIGH
                );
                twaChannel.setDescription("Order alerts and status updates");
                twaChannel.enableVibration(true);
                twaChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
                manager.createNotificationChannel(twaChannel);
            }
        }
    }

    /**
     * Build and display ongoing notification with minimalist stage icon + ETA below it above progress bar.
     */
    public static void showLiveNotification(
            Context context,
            String orderId,
            String stage,
            String kitchenName,
            String headline,
            String statusText,
            int progressPercent,
            String riderPhone,
            String kitchenPhone
    ) {
        createNotificationChannel(context);

        boolean isDelivered = "delivered".equalsIgnoreCase(stage) || "arrived".equalsIgnoreCase(stage);
        boolean isCancelled = "cancelled".equalsIgnoreCase(stage);
        boolean isDone = isDelivered || isCancelled;
        boolean isCooking = "cooking".equalsIgnoreCase(stage);
        boolean isTransit = "transit".equalsIgnoreCase(stage);

        int stageIconRes;
        String primaryLabel;
        if (isDelivered) {
            stageIconRes = R.drawable.ic_stage_delivered;
            primaryLabel = "Rate Meal";
        } else if (isTransit) {
            stageIconRes = R.drawable.ic_stage_transit;
            primaryLabel = "Call Rider";
        } else if (isCooking) {
            stageIconRes = R.drawable.ic_stage_cooking;
            primaryLabel = "Call Rider";
        } else {
            stageIconRes = R.drawable.ic_stage_placed;
            primaryLabel = "Call Kitchen";
        }

        PendingIntent primaryPendingIntent;
        if (isDelivered) {
            Intent rateIntent = new Intent(context, LauncherActivity.class);
            rateIntent.setAction(Intent.ACTION_VIEW);
            rateIntent.setData(Uri.parse(DEFAULT_HOST + "?rate_order=" + (orderId != null ? orderId : "")));
            primaryPendingIntent = PendingIntent.getActivity(
                    context, 201, rateIntent,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
        } else {
            String phone = (isTransit || isCooking) ? riderPhone : kitchenPhone;
            if (phone == null || phone.isEmpty()) phone = DEFAULT_SUPPORT_PHONE;
            Intent dialIntent = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone));
            primaryPendingIntent = PendingIntent.getActivity(
                    context, 202, dialIntent,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            );
        }

        Intent detailsIntent = new Intent(context, LauncherActivity.class);
        detailsIntent.setAction(Intent.ACTION_VIEW);
        detailsIntent.setData(Uri.parse(DEFAULT_HOST + (orderId != null ? "?order_id=" + orderId : "")));
        detailsIntent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent detailsPendingIntent = PendingIntent.getActivity(
                context, 203, detailsIntent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        int clampedProgress = Math.max(5, Math.min(progressPercent, 100));
        String title = headline != null ? headline : "Order Update";
        String body = statusText != null ? statusText : "Your order has an update.";
        String etaLabel = (!isDone && kitchenName != null && !kitchenName.isEmpty()) ? kitchenName : "";

        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.notification_order_ongoing);
        remoteViews.setTextViewText(R.id.tv_eta_headline, title);
        remoteViews.setTextViewText(R.id.tv_order_status, body);
        remoteViews.setImageViewResource(R.id.iv_stage_icon, stageIconRes);
        if (!etaLabel.isEmpty()) {
            remoteViews.setViewVisibility(R.id.tv_eta_right, View.VISIBLE);
            remoteViews.setTextViewText(R.id.tv_eta_right, etaLabel);
        } else {
            remoteViews.setViewVisibility(R.id.tv_eta_right, View.GONE);
        }
        if (!isDone) {
            remoteViews.setViewVisibility(R.id.pb_order_progress, View.VISIBLE);
            remoteViews.setProgressBar(R.id.pb_order_progress, 100, clampedProgress, false);
        } else {
            remoteViews.setViewVisibility(R.id.pb_order_progress, View.GONE);
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification_icon)
                .setColor(GOSERVE_GREEN)
                .setCustomContentView(remoteViews)
                .setCustomBigContentView(remoteViews)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setContentIntent(detailsPendingIntent)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)   // item 36: a refresh updates the minutes without a new sound
                .setOngoing(!isDone)
                .setAutoCancel(isDone);

        if (!isDone) builder.setTimeoutAfter(CARD_TIMEOUT_MS);
        if (!isDone || isDelivered) {
            builder.addAction(0, primaryLabel, primaryPendingIntent);
        }
        builder.addAction(0, "Order Details", detailsPendingIntent);

        try {
            NotificationManagerCompat.from(context).notify(notificationIdFor(orderId), builder.build());
        } catch (SecurityException se) {
            // POST_NOTIFICATIONS permission not granted
        }
    }
}
