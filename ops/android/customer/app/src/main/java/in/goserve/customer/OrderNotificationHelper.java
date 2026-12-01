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
    private static final String GROUP = "goserve_orders";
    private static final int SUMMARY_ID = 4820;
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

    private static final int[] SEG = {R.id.seg0, R.id.seg1, R.id.seg2, R.id.seg3, R.id.seg4};

    /** The five steps of the app, in the app's words (item 39). */
    static int stepOf(String status) {
        switch (status == null ? "" : status) {
            case "accepted": return 1;
            case "preparing": return 2;
            case "ready": return 3;
            case "out_for_delivery": return 4;
            case "delivered": return 4;
            default: return 0;
        }
    }

    /** Frame A: the number of minutes is big, the word "min" stays small. */
    static CharSequence bigNumber(String label) {
        android.text.SpannableString t = new android.text.SpannableString(label);
        int end = 0;
        while (end < label.length() && Character.isDigit(label.charAt(end))) end++;
        if (end > 0) t.setSpan(new android.text.style.RelativeSizeSpan(2.0f), 0, end, 0);
        return t;
    }

    static String wordOf(String status) {
        switch (status == null ? "" : status) {
            case "accepted": return "Accepted";
            case "preparing": return "Cooking";
            case "ready": return "Ready";
            case "out_for_delivery": return "On the way";
            case "delivered": return "Delivered";
            case "cancelled": return "Cancelled";
            default: return "Placed";
        }
    }

    /**
     * Frame A "Minutes first": the step word, one line under it, big minutes on the right, the 5-step bar,
     * the door PIN chip only when the server sent one, and one call button by stage (kitchen before Ready, rider from Ready).
     * Fields the server does not send yet (kitchen, line, pin, phones) are simply left out.
     */
    public static void showLiveNotification(
            Context context,
            String orderId,
            String status,
            String minutesLabel,
            String kitchenName,
            String line,
            String pin,
            String riderPhone,
            String kitchenPhone
    ) {
        createNotificationChannel(context);

        boolean isDelivered = "delivered".equals(status);
        boolean isCancelled = "cancelled".equals(status);
        boolean isDone = isDelivered || isCancelled;
        boolean fromReady = "ready".equals(status) || "out_for_delivery".equals(status);

        Intent detailsIntent = new Intent(context, LauncherActivity.class);
        detailsIntent.setAction(Intent.ACTION_VIEW);
        detailsIntent.setData(Uri.parse(DEFAULT_HOST + (orderId != null && !orderId.isEmpty() ? "?order_id=" + orderId : "")));
        detailsIntent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent detailsPendingIntent = PendingIntent.getActivity(
                context, notificationIdFor(orderId), detailsIntent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.notification_order_ongoing);
        views.setTextViewText(R.id.tv_eta_headline, wordOf(status));
        if (line != null && !line.isEmpty() && !isDone) {
            views.setTextViewText(R.id.tv_order_status, line);
            views.setViewVisibility(R.id.tv_order_status, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.tv_order_status, View.GONE);
        }
        boolean hasMinutes = minutesLabel != null && !minutesLabel.isEmpty() && !isDone;
        views.setViewVisibility(R.id.tv_eta_right, hasMinutes ? View.VISIBLE : View.GONE);
        if (hasMinutes) views.setTextViewText(R.id.tv_eta_right, bigNumber(minutesLabel));

        int step = stepOf(status);
        views.setViewVisibility(R.id.steps, isDone ? View.GONE : View.VISIBLE);
        for (int i = 0; i < SEG.length; i++) views.setInt(SEG[i], "setBackgroundColor", i <= step ? 0xFF45654E : 0xFFC9D3C5);

        boolean showPin = pin != null && !pin.isEmpty() && "out_for_delivery".equals(status);
        views.setViewVisibility(R.id.tv_pin, showPin ? View.VISIBLE : View.GONE);
        if (showPin) views.setTextViewText(R.id.tv_pin, "Door PIN  " + pin);

        PendingIntent callIntent = null;
        String callWord = null;
        if (!isDone) {
            String phone = fromReady ? riderPhone : kitchenPhone;
            if (phone == null || phone.isEmpty()) phone = DEFAULT_SUPPORT_PHONE;
            callWord = fromReady ? "Call the rider" : "Call the kitchen";
            callIntent = PendingIntent.getActivity(context, notificationIdFor(orderId) + 100000,
                    new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone)),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        } else if (isDelivered) {
            Intent rate = new Intent(context, LauncherActivity.class);
            rate.setAction(Intent.ACTION_VIEW);
            rate.setData(Uri.parse(DEFAULT_HOST + "?rate_order=" + (orderId != null ? orderId : "")));
            callWord = "Share feedback";
            callIntent = PendingIntent.getActivity(context, notificationIdFor(orderId) + 200000, rate,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        }
        views.setViewVisibility(R.id.bottom_row, (showPin || callIntent != null) ? View.VISIBLE : View.GONE);
        if (callIntent != null) {
            views.setTextViewText(R.id.tv_call, callWord);
            views.setOnClickPendingIntent(R.id.tv_call, callIntent);
            views.setViewVisibility(R.id.tv_call, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.tv_call, View.GONE);
        }

        // Collapsed: only the step word, the line and the minutes, so the line keeps its full height (QA 1 Dec: the g of "Waiting" was cut).
        RemoteViews small = views.clone();
        small.setViewVisibility(R.id.steps, View.GONE);
        small.setViewVisibility(R.id.bottom_row, View.GONE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification_icon)   // items 9, 35: the pin and bag, one colour, clear background
                .setColor(GOSERVE_GREEN)
                .setSubText(kitchenName != null && !kitchenName.isEmpty() ? kitchenName : null)   // "GoServe · <kitchen> · now"
                .setShowWhen(true)
                .setContentTitle(wordOf(status))   // the group row and a phone that cannot show custom views read these
                .setContentText(hasMinutes ? minutesLabel : (line != null ? line : ""))
                .setCustomContentView(small)
                .setCustomBigContentView(views)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setContentIntent(detailsPendingIntent)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)   // item 36: a refresh updates the minutes without a new sound
                .setOngoing(!isDone)
                .setAutoCancel(isDone)
                .setGroup(GROUP);
        if (!isDone) builder.setTimeoutAfter(CARD_TIMEOUT_MS);

        try {
            NotificationManagerCompat nm = NotificationManagerCompat.from(context);
            nm.notify(notificationIdFor(orderId), builder.build());
            showSummary(context, nm);
        } catch (SecurityException se) {
            // POST_NOTIFICATIONS permission not granted
        }
    }

    /** QA 1 Dec: two order cards group under one row; that row says how many orders, never a blank body. */
    static void showSummary(Context context, NotificationManagerCompat nm) {
        NotificationManager m = context.getSystemService(NotificationManager.class);
        if (m == null) return;
        int n = 0;
        for (android.service.notification.StatusBarNotification sb : m.getActiveNotifications())
            if (sb.getId() != SUMMARY_ID && GROUP.equals(sb.getNotification().getGroup())) n++;
        if (n < 2) { nm.cancel(SUMMARY_ID); return; }
        String text = n + " orders";
        nm.notify(SUMMARY_ID, new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification_icon)
                .setColor(GOSERVE_GREEN)
                .setContentTitle(text)
                .setContentText(text)
                .setStyle(new NotificationCompat.InboxStyle().setSummaryText(text))
                .setGroup(GROUP)
                .setGroupSummary(true)
                .setOnlyAlertOnce(true)
                .build());
    }
}
