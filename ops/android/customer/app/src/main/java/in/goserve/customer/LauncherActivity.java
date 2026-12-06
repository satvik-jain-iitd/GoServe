package in.goserve.customer;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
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
        makeWeb();
        if (saved != null) web.restoreState(saved);
        else web.loadUrl(startUrl(getIntent()));
    }

    // W8: when our page cannot load (no network), the app shows the owner's frame A from its own files; Try again loads the same page again.
    private static final String OFFLINE = "file:///android_asset/offline.html";
    private String failedUrl;
    private boolean offline;

    private void showOffline(String url) {
        failedUrl = url;
        offline = true;
        web.loadUrl(OFFLINE);
    }

    private boolean clearAfterRetry;

    private void tryAgain() {
        offline = false;
        clearAfterRetry = true;   // once our page is back, "No internet" leaves the history, so Back does not show it again
        web.loadUrl(failedUrl != null ? failedUrl : startUrl(getIntent()));   // an alert's order link is kept
    }

    private void makeWeb() {
        web = new WebView(this);
        web.setBackgroundColor(android.graphics.Color.TRANSPARENT);   // story 1999: the window's waiting mark shows through until the page paints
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
                if (url.startsWith("goserve-retry:")) { tryAgain(); return true; }
                if (ShellRules.inside(url, host())) return false;
                openOutside(url);
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                String url = request.getUrl().toString();
                if (request.isForMainFrame() && ShellRules.inside(url, host()) && ShellRules.noNetwork(error.getErrorCode())) showOffline(url);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // Android killed the page's process (a low phone): a new WebView loads the page again instead of the app closing.
                String url = offline ? failedUrl : view.getUrl();
                ((android.view.ViewGroup) view.getParent()).removeView(view);
                view.destroy();
                makeWeb();
                web.loadUrl(url != null && ShellRules.inside(url, host()) ? url : startUrl(getIntent()));
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (ShellRules.inside(url, host())) {
                    if (clearAfterRetry && !offline) { clearAfterRetry = false; view.clearHistory(); }
                    givePort(view);
                }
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
    }

    /** An alert tap while the app is open brings its order link here. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri link = intent.getData();
        if (link != null && ShellRules.inside(link.toString(), host())) { offline = false; web.loadUrl(link.toString()); }
    }

    @Override
    public void onBackPressed() {
        if (!offline && web.canGoBack()) web.goBack();   // on "No internet" Back leaves the app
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

        @Override public String alertsState() {
            if (Build.VERSION.SDK_INT < 33) return LocationAsk.alertsBefore13(((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled());
            return alerts.state();
        }

        @Override public String locationState() {
            return location.state();
        }

        @Override public String locationOn() {
            android.location.LocationManager lm = (android.location.LocationManager) getSystemService(LOCATION_SERVICE);
            if (lm == null) return "unknown";
            boolean on = Build.VERSION.SDK_INT >= 28 ? lm.isLocationEnabled()
                : lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER);
            return on ? "on" : "off";
        }

        @Override public void googleSignIn(java.util.function.Consumer<String> done) {
            signInWithGoogle(done);
        }

        @Override public void askLocation(java.util.function.Consumer<String> done) {
            location.ask(done);
        }

        @Override public void askAlerts(java.util.function.Consumer<String> done) {
            if (Build.VERSION.SDK_INT < 33) {   // no popup before 13: the app's notification settings are the one way to turn them on
                if (alertsState().equals("granted")) { done.accept("granted"); return; }
                alerts.settings(done);
                return;
            }
            alerts.ask(done);
        }
    };

    // W6 (ADR-029): Google refuses its sign-in page inside a WebView, so Android's own account sheet (Credential Manager) gives an ID token for our web
    // client (the audience the auth server checks). A new nonce every ask; Google signs its hash, the page hands the raw one to the auth server.
    private final PendingAsk googleAsk = new PendingAsk();   // review of W6: a second tap while the sheet is open waits for the same answer

    private void signInWithGoogle(java.util.function.Consumer<String> done) {
        if (!googleAsk.add(done)) return;
        String raw = GoogleAnswer.nonce();
        com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption option =
            new com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption.Builder(getString(R.string.googleWebClientId)).setNonce(GoogleAnswer.sha256Hex(raw)).build();
        androidx.credentials.GetCredentialRequest request = new androidx.credentials.GetCredentialRequest.Builder().addCredentialOption(option).build();
        androidx.credentials.CredentialManager.create(this).getCredentialAsync(this, request, new android.os.CancellationSignal(), this::runOnUiThread,
            new androidx.credentials.CredentialManagerCallback<androidx.credentials.GetCredentialResponse, androidx.credentials.exceptions.GetCredentialException>() {
                @Override public void onResult(androidx.credentials.GetCredentialResponse response) {
                    androidx.credentials.Credential c = response.getCredential();
                    if (c instanceof androidx.credentials.CustomCredential && com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        googleAsk.finish(GoogleAnswer.answer(() -> com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), raw));
                    } else {
                        googleAsk.finish("failed");
                    }
                }

                @Override public void onError(androidx.credentials.exceptions.GetCredentialException e) {
                    googleAsk.finish(GoogleAnswer.cause(e));
                }
            });
    }

    // W3 and W5 (story 1988 rules, LocationAsk): our activity is in front, so Android's popup always shows. One ask at a time (PendingAsk); the answer goes
    // back to every waiting page ask through the bridge. A real "no" is kept; when Android will not ask again, the tap opens the app's settings instead.
    private final class Ask {
        final String[] perms;
        final int request;
        final String prefs;
        final String settingsAction;
        final PendingAsk pending = new PendingAsk();
        boolean inSettings;
        boolean rationaleBefore;
        long askedAt;

        Ask(String[] perms, int request, String prefs, String settingsAction) {
            this.perms = perms;
            this.request = request;
            this.prefs = prefs;
            this.settingsAction = settingsAction;
        }

        boolean granted() {
            return checkSelfPermission(perms[perms.length - 1]) == PackageManager.PERMISSION_GRANTED;   // location: coarse (Approximate) counts
        }

        boolean deniedBefore() {
            if (granted()) getSharedPreferences(prefs, MODE_PRIVATE).edit().putBoolean("denied", false).apply();   // allowed in Settings since: the kept "no" is over
            return getSharedPreferences(prefs, MODE_PRIVATE).getBoolean("denied", false);
        }

        String state() {
            return LocationAsk.state(granted(), deniedBefore(), shouldShowRequestPermissionRationale(perms[perms.length - 1]));
        }

        void ask(java.util.function.Consumer<String> done) {
            if (!pending.add(done)) return;   // the popup is already open: this tap waits for its answer
            switch (LocationAsk.step(granted(), deniedBefore(), shouldShowRequestPermissionRationale(perms[perms.length - 1]))) {
                case LocationAsk.ASK:
                    rationaleBefore = shouldShowRequestPermissionRationale(perms[perms.length - 1]);
                    askedAt = android.os.SystemClock.elapsedRealtime();
                    requestPermissions(perms, request);
                    return;
                case LocationAsk.SETTINGS: openSettings(); return;
                default: end();
            }
        }

        void settings(java.util.function.Consumer<String> done) {
            if (pending.add(done)) openSettings();
        }

        void openSettings() {
            inSettings = true;
            Intent i = Settings.ACTION_APP_NOTIFICATION_SETTINGS.equals(settingsAction) && Build.VERSION.SDK_INT >= 26
                    ? new Intent(settingsAction).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())
                    : new Intent(settingsAction, Uri.fromParts("package", getPackageName(), null));
            try { startActivity(i); } catch (RuntimeException e) { inSettings = false; end(); }
        }

        void answered(int[] results) {
            boolean any = false;
            for (int r : results) any |= r == PackageManager.PERMISSION_GRANTED;
            boolean rationaleNow = shouldShowRequestPermissionRationale(perms[perms.length - 1]);
            if (LocationAsk.silentNo(any, rationaleBefore, rationaleNow, android.os.SystemClock.elapsedRealtime() - askedAt)) {
                getSharedPreferences(prefs, MODE_PRIVATE).edit().putBoolean("denied", true).apply();
                openSettings();   // Android showed nothing: the same tap goes to the settings, and the page hears the state on return
                return;
            }
            getSharedPreferences(prefs, MODE_PRIVATE).edit().putBoolean("denied", LocationAsk.deniedAfter(any, rationaleNow, deniedBefore())).apply();
            end();
        }

        void end() {
            pending.finish(granted() ? "granted" : "denied");
        }
    }

    private final Ask location = new Ask(new String[]{android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION},
            1988, "goserve_loc", Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
    private final Ask alerts = new Ask(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1990, "goserve_alerts", Settings.ACTION_APP_NOTIFICATION_SETTINGS);

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code == location.request) location.answered(results);
        else if (code == alerts.request) alerts.answered(results);
    }

    @Override
    protected void onResume() {
        super.onResume();
        for (Ask a : new Ask[]{location, alerts}) if (a.inSettings) { a.inSettings = false; a.end(); }   // back from settings: the page hears what is true now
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
