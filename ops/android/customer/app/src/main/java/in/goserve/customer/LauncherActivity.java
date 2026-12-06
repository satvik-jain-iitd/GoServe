package in.goserve.customer;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Epic 1986, W1 (ADR-029): the customer app is a plain Android WebView around the web app. Before, this activity handed the page to Chrome (a Trusted Web
 * Activity), and on Android 14 Chrome could not open Android's location popup from the background (#1987). Our own activity is always in front, so the
 * asks are plain Android. The page knows it is in the app by "GoServeApp/<version>" in its user agent.
 */
public class LauncherActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        OrderNotificationHelper.createNotificationChannel(this);
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
            if (token != null && !token.isEmpty()) getSharedPreferences("goserve_fcm", MODE_PRIVATE).edit().putString("token", token).apply();
        });

        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);   // debug builds only (the rig)
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                              // the session lives in localStorage, as on the web
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setTextZoom(100);                                        // the look does not move with the phone's font size, the same as the Chrome shell
        s.setUserAgentString(s.getUserAgentString() + " GoServeApp/" + versionName());
        if (Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);   // the phone's dark mode does not repaint the page
        else if (Build.VERSION.SDK_INT >= 29) s.setForceDark(WebSettings.FORCE_DARK_OFF);
        CookieManager.getInstance().setAcceptCookie(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (ShellRules.inside(url, host())) return false;
                openOutside(url);
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (ShellRules.inside(url, host())) givePort(view);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                // W1: the page gets the place when Android already allows it. W3 adds the ask itself (the LocationAsk rules).
                boolean allowed = checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                callback.invoke(origin, allowed, false);
            }
        });
        setContentView(web);
        if (saved != null) web.restoreState(saved);
        else web.loadUrl(startUrl(getIntent()));
    }

    /** An alert tap while the app is open brings its order link here. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri link = intent.getData();
        if (link != null && ShellRules.inside(link.toString(), host())) web.loadUrl(link.toString());
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    /** W4: one message port per page load, posted with our https origin as the target, so only our own page can ask (Bridge). */
    private void givePort(WebView view) {
        WebMessagePort[] ports = view.createWebMessageChannel();
        ports[0].setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override
            public void onMessage(WebMessagePort port, WebMessage message) {
                Bridge.handle(message.getData(), phone, reply -> port.postMessage(new WebMessage(reply)));
            }
        });
        view.postWebMessage(new WebMessage(Bridge.HELLO, new WebMessagePort[]{ports[1]}), Uri.parse(Bridge.origin(host())));
    }

    private final Bridge.Native phone = new Bridge.Native() {
        @Override public String fcmToken() {
            return getSharedPreferences("goserve_fcm", MODE_PRIVATE).getString("token", null);
        }

        @Override public String alertsState() {   // W5 tells a real "no" apart from "not asked yet"
            if (Build.VERSION.SDK_INT < 33) return ((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled() ? "granted" : "denied";
            return checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt";
        }

        @Override public String locationState() {
            boolean granted = locationGranted();
            if (granted) locPrefs().edit().putBoolean("denied", false).apply();   // allowed in Settings since: the kept "no" is over
            return LocationAsk.state(granted, locPrefs().getBoolean("denied", false));
        }

        @Override public void askLocation(java.util.function.Consumer<String> done) {
            if (locDone != null) locDone.accept("denied");   // an older ask still open (a second tap): it ends without a grant
            locDone = done;
            switch (LocationAsk.step(locationGranted(), locPrefs().getBoolean("denied", false), shouldShowRequestPermissionRationale(LOC[1]))) {
                case LocationAsk.ASK: requestPermissions(LOC, LOC_REQUEST); return;
                case LocationAsk.SETTINGS:
                    inLocSettings = true;
                    startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
                    return;
                default: endLocAsk();
            }
        }
    };

    // W3 (story 1988 rules): our activity is in front, so Android's popup always shows. The answer goes back to the page's ask through the bridge.
    private static final String[] LOC = {android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION};
    private static final int LOC_REQUEST = 1988;
    private java.util.function.Consumer<String> locDone;
    private boolean inLocSettings;

    private boolean locationGranted() {
        return checkSelfPermission(LOC[1]) == PackageManager.PERMISSION_GRANTED;
    }

    private SharedPreferences locPrefs() {
        return getSharedPreferences("goserve_loc", MODE_PRIVATE);
    }

    private void endLocAsk() {
        java.util.function.Consumer<String> done = locDone;
        locDone = null;
        if (done != null) done.accept(phone.locationState().equals("granted") ? "granted" : "denied");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code != LOC_REQUEST) return;
        boolean any = false;
        for (int r : results) any |= r == PackageManager.PERMISSION_GRANTED;
        locPrefs().edit().putBoolean("denied", LocationAsk.deniedAfter(any, shouldShowRequestPermissionRationale(LOC[1]), locPrefs().getBoolean("denied", false))).apply();
        endLocAsk();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (inLocSettings) { inLocSettings = false; endLocAsk(); }   // back from the app's settings page: the page hears what is true now
    }

    private String startUrl(Intent intent) {
        Uri link = intent.getData();
        if (link != null && ShellRules.inside(link.toString(), host())) return link.toString();   // an alert tap with the app closed
        Uri start = Uri.parse(getString(R.string.launchUrl));
        String token = getSharedPreferences("goserve_fcm", MODE_PRIVATE).getString("token", null);
        return token == null || token.isEmpty() ? start.toString() : start.buildUpon().appendQueryParameter("fcm_token", token).build().toString();
    }

    private void openOutside(String url) {
        if (!ShellRules.opensOutside(url)) return;   // file:, content:, javascript:, data: and others are dropped
        try {
            Intent out = url.startsWith("intent:") ? Intent.parseUri(url, Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            out.addCategory(Intent.CATEGORY_BROWSABLE);
            out.setComponent(null);
            out.setSelector(null);   // a selector could aim the intent at a part the outer intent does not show
            startActivity(out);
        } catch (RuntimeException | java.net.URISyntaxException e) {
            // no app opens it, or Android refuses it (FileUriExposedException, SecurityException): the page stays as it is
        }
    }

    private String host() {
        return getString(R.string.hostName);
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "0";
        }
    }
}
