package in.goserve.customer;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * OrderNotificationHelper manages native ongoing live tracking notifications
 * for GoServe TWA customer wrapper.
 */
public class OrderNotificationHelper {

    public static final String CHANNEL_ID = "goserve_live_tracking";
    public static final String CHANNEL_NAME = "Live Order Tracking";
    public static final String DEFAULT_HOST = "https://goserve-app.pages.dev/customer/";
    public static final String DEFAULT_SUPPORT_PHONE = "+919876543210";
    public static final int NOTIFICATION_ID = 4821;

    public static void createNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Real-time live delivery and cooking tracking on lock screen");
            channel.enableVibration(true);
            channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);

            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    /**
     * Build and display ongoing notification conforming to approved minimalist design.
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

        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.notification_order_ongoing);

        // 1. Header: Brand + Kitchen
        String kitchen = (kitchenName != null && !kitchenName.isEmpty()) ? kitchenName : "Aunty's Rasoi";
        remoteViews.setTextViewText(R.id.tv_brand_kitchen, "GoServe • " + kitchen);

        // 2. Main Copy: Headline & Status
        remoteViews.setTextViewText(R.id.tv_eta_headline, headline != null ? headline : "Order Confirmed");
        remoteViews.setTextViewText(R.id.tv_order_status, statusText != null ? statusText : "Preparing fresh meal");

        // 3. Progress
        remoteViews.setProgressBar(R.id.pb_order_progress, 100, Math.max(5, Math.min(progressPercent, 100)), false);

        // 4. Stage Icon & Action Configuration
        boolean isDelivered = "delivered".equalsIgnoreCase(stage) || "arrived".equalsIgnoreCase(stage);
        boolean isCooking = "cooking".equalsIgnoreCase(stage);
        boolean isTransit = "transit".equalsIgnoreCase(stage);

        if (isDelivered) {
            remoteViews.setImageViewResource(R.id.iv_stage_icon, R.drawable.ic_stage_delivered);
            remoteViews.setTextViewText(R.id.btn_action_primary, "Rate Meal");
        } else if (isTransit) {
            remoteViews.setImageViewResource(R.id.iv_stage_icon, R.drawable.ic_stage_transit);
            remoteViews.setTextViewText(R.id.btn_action_primary, "Call Rider");
        } else if (isCooking) {
            remoteViews.setImageViewResource(R.id.iv_stage_icon, R.drawable.ic_stage_cooking);
            remoteViews.setTextViewText(R.id.btn_action_primary, "Call Rider");
        } else {
            remoteViews.setImageViewResource(R.id.iv_stage_icon, R.drawable.ic_stage_placed);
            remoteViews.setTextViewText(R.id.btn_action_primary, "Call Kitchen");
        }

        // Primary Action PendingIntent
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
        remoteViews.setOnClickPendingIntent(R.id.btn_action_primary, primaryPendingIntent);

        // Secondary Action: Order Details (Deep link into TWA LauncherActivity)
        Intent detailsIntent = new Intent(context, LauncherActivity.class);
        detailsIntent.setAction(Intent.ACTION_VIEW);
        detailsIntent.setData(Uri.parse(DEFAULT_HOST + (orderId != null ? "?order_id=" + orderId : "")));
        detailsIntent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent detailsPendingIntent = PendingIntent.getActivity(
                context, 203, detailsIntent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        remoteViews.setOnClickPendingIntent(R.id.btn_action_secondary, detailsPendingIntent);
        remoteViews.setOnClickPendingIntent(R.id.card_root, detailsPendingIntent);

        // Build Notification
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification_icon)
                .setCustomContentView(remoteViews)
                .setCustomBigContentView(remoteViews)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(!isDelivered)
                .setAutoCancel(isDelivered);

        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException se) {
            // POST_NOTIFICATIONS permission not granted
        }
    }
}
