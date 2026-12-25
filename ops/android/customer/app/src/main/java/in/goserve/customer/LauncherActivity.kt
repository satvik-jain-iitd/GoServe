package `in`.goserve.customer

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.os.SystemClock
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebMessage
import android.webkit.WebMessagePort
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.messaging.FirebaseMessaging
import java.util.function.Consumer

/**
 * Epic 1986, W1 (ADR-029): the customer app is a plain Android WebView around the web app. Our own activity is always in front, so the asks
 * (location, alerts, Google) are plain Android. The page knows it is in the app by "GoServeApp/<version>" in its user agent.
 * Kotlin since 26 Dec 2026 (owner: Android native code is Kotlin always); the rules are unchanged.
 */
class LauncherActivity : Activity() {
    private lateinit var web: WebView

    // W8: when our page cannot load (no network), the app shows its own page; Try again loads the same page again.
    private var failedUrl: String? = null
    private var offline = false
    private var clearAfterRetry = false

    private val host: String get() = getString(R.string.hostName)
    private val fcm get() = getSharedPreferences("goserve_fcm", MODE_PRIVATE)

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        OrderNotificationHelper.createNotificationChannel(this)
        FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
            if (!token.isNullOrEmpty()) fcm.edit().putString("token", token).apply()
        }
        if (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)   // debug builds only
        makeWeb()
        if (saved != null) web.restoreState(saved) else web.loadUrl(startUrl(intent))
    }

    private fun showOffline(url: String) {
        failedUrl = url
        offline = true
        web.loadUrl(OFFLINE)
    }

    private fun tryAgain() {
        offline = false
        clearAfterRetry = true   // once our page is back, "No internet" leaves the history, so Back does not show it again
        web.loadUrl(failedUrl ?: startUrl(intent))   // an alert's order link is kept
    }

    @Suppress("DEPRECATION")
    private fun makeWeb() {
        web = WebView(this)
        web.setBackgroundColor(Color.TRANSPARENT)   // story 1999: the window's waiting mark shows through until the page paints
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true   // the session lives in localStorage, as on the web
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            textZoom = 100   // the look does not move with the phone's font size
            userAgentString = "$userAgentString GoServeApp/${versionName()}"
            if (Build.VERSION.SDK_INT >= 33) isAlgorithmicDarkeningAllowed = false   // the phone's dark mode does not repaint the page
            else if (Build.VERSION.SDK_INT >= 29) forceDark = WebSettings.FORCE_DARK_OFF
        }
        CookieManager.getInstance().setAcceptCookie(true)
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url.toString()
                if (url.startsWith("goserve-retry:")) { tryAgain(); return true }
                if (ShellRules.inside(url, host)) return false
                openOutside(url)
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                val url = request.url.toString()
                if (request.isForMainFrame && ShellRules.inside(url, host) && ShellRules.noNetwork(error.errorCode)) showOffline(url)
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                // Android killed the page's process (a low phone): a new WebView loads the page again instead of the app closing.
                val url = if (offline) failedUrl else view.url
                (view.parent as? ViewGroup)?.removeView(view)
                view.destroy()
                makeWeb()
                web.loadUrl(if (url != null && ShellRules.inside(url, host)) url else startUrl(intent))
                return true
            }

            override fun onPageFinished(view: WebView, url: String?) {
                if (!ShellRules.inside(url, host)) return
                if (clearAfterRetry && !offline) { clearAfterRetry = false; view.clearHistory() }
                givePort(view)
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                // The page gets the place when Android already allows it, and only when the asker is our own site. The ask itself is LocationAsk's.
                val ours = ShellRules.inside(origin, host) || ShellRules.inside("$origin/", host)
                callback.invoke(origin, ours && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED, false)
            }
        }
        setContentView(web)
    }

    /** An alert tap while the app is open brings its order link here. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val link = intent.data?.toString()
        if (link != null && ShellRules.inside(link, host)) { offline = false; web.loadUrl(link) }
    }

    @Deprecated("Deprecated in Java")
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (!offline && web.canGoBack()) web.goBack()   // on "No internet" Back leaves the app
        else super.onBackPressed()
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        web.saveState(out)
    }

    override fun onDestroy() {
        (web.parent as? ViewGroup)?.removeView(web)
        web.destroy()   // the page's process and its timers go with the screen
        super.onDestroy()
    }

    /** W4: one message port per page load, posted with our https origin as the target, so only our own page can ask (Bridge). */
    private fun givePort(view: WebView) {
        val ports = view.createWebMessageChannel()
        ports[0].setWebMessageCallback(object : WebMessagePort.WebMessageCallback() {
            override fun onMessage(port: WebMessagePort, message: WebMessage) {
                Bridge.handle(message.data, phone) { reply -> runOnUiThread { try { port.postMessage(WebMessage(reply)) } catch (e: IllegalStateException) { /* the page left: its port is closed */ } } }
            }
        })
        view.postWebMessage(WebMessage(Bridge.HELLO, arrayOf(ports[1])), Uri.parse(Bridge.origin(host)))
    }

    private val phone = object : Bridge.Native {
        override fun fcmToken(): String? = fcm.getString("token", null)
        override fun alertsState(): String =
            if (Build.VERSION.SDK_INT < 33) LocationAsk.alertsBefore13((getSystemService(NOTIFICATION_SERVICE) as NotificationManager).areNotificationsEnabled()) else alerts.state()
        override fun locationState(): String = location.state()
        override fun locationOn(): String {
            val lm = getSystemService(LOCATION_SERVICE) as? LocationManager ?: return "unknown"
            val on = if (Build.VERSION.SDK_INT >= 28) lm.isLocationEnabled else lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
            return if (on) "on" else "off"
        }
        override fun googleSignIn(done: Consumer<String>) = signInWithGoogle(done)
        override fun askLocation(done: Consumer<String>) = location.ask(done)
        override fun askAlerts(done: Consumer<String>) {
            if (Build.VERSION.SDK_INT >= 33) return alerts.ask(done)
            // no popup before 13: the app's notification settings are the one way to turn them on
            if (alertsState() == "granted") done.accept("granted") else alerts.settings(done)
        }
    }

    // W6 (ADR-029): Google refuses its sign-in page inside a WebView, so Android's own account sheet (Credential Manager) gives an ID token for our web
    // client. A new nonce every ask; Google signs its hash, the page hands the raw one to the auth server.
    private val googleAsk = PendingAsk()   // a second tap while the sheet is open waits for the same answer

    private fun signInWithGoogle(done: Consumer<String>) {
        if (!googleAsk.add(done)) return
        val raw = GoogleAnswer.nonce()
        try {
            val option = GetSignInWithGoogleOption.Builder(getString(R.string.googleWebClientId)).setNonce(GoogleAnswer.sha256Hex(raw)).build()
            val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
            CredentialManager.create(this).getCredentialAsync(this, request, CancellationSignal(), { runOnUiThread(it) },
                object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                    override fun onResult(result: GetCredentialResponse) {
                        val c = result.credential
                        googleAsk.finish(if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
                            GoogleAnswer.answer({ GoogleIdTokenCredential.createFrom(c.data).idToken }, raw) else "failed")
                    }
                    override fun onError(e: GetCredentialException) = googleAsk.finish(GoogleAnswer.cause(e))
                })
        } catch (e: RuntimeException) {
            googleAsk.finish("failed")   // the sheet could not even start: the page hears it, the tap is not left waiting for ever
        }
    }

    // W3 and W5 (story 1988 rules, LocationAsk): our activity is in front, so Android's popup always shows. One ask at a time (PendingAsk); the answer goes
    // back to every waiting page ask through the bridge. A real "no" is kept; when Android will not ask again, the tap opens the app's settings instead.
    private inner class Ask(val perms: Array<String>, val request: Int, val prefs: String, val settingsAction: String) {
        val pending = PendingAsk()
        var inSettings = false
        var rationaleBefore = false
        var askedAt = 0L
        private val last get() = perms[perms.size - 1]   // location: coarse (Approximate) counts
        private val store get() = getSharedPreferences(prefs, MODE_PRIVATE)
        private fun keep(denied: Boolean) = store.edit().putBoolean("denied", denied).apply()

        fun granted() = checkSelfPermission(last) == PackageManager.PERMISSION_GRANTED
        fun deniedBefore(): Boolean {
            if (granted()) keep(false)   // allowed in Settings since: the kept "no" is over
            return store.getBoolean("denied", false)
        }
        fun state() = LocationAsk.state(granted(), deniedBefore(), shouldShowRequestPermissionRationale(last))

        fun ask(done: Consumer<String>) {
            if (!pending.add(done)) return   // the popup is already open: this tap waits for its answer
            when (LocationAsk.step(granted(), deniedBefore(), shouldShowRequestPermissionRationale(last))) {
                LocationAsk.ASK -> {
                    rationaleBefore = shouldShowRequestPermissionRationale(last)
                    askedAt = SystemClock.elapsedRealtime()
                    requestPermissions(perms, request)
                }
                LocationAsk.SETTINGS -> openSettings()
                else -> end()
            }
        }
        fun settings(done: Consumer<String>) { if (pending.add(done)) openSettings() }
        fun openSettings() {
            inSettings = true
            val i = if (settingsAction == Settings.ACTION_APP_NOTIFICATION_SETTINGS && Build.VERSION.SDK_INT >= 26) Intent(settingsAction).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))
            try { startActivity(i) } catch (e: RuntimeException) { inSettings = false; end() }
        }
        fun answered(results: IntArray) {
            if (results.isEmpty() && !pending.open()) return
            val any = results.any { it == PackageManager.PERMISSION_GRANTED }
            val rationaleNow = shouldShowRequestPermissionRationale(last)
            if (LocationAsk.silentNo(any, rationaleBefore, rationaleNow, SystemClock.elapsedRealtime() - askedAt)) {
                keep(true)
                openSettings()   // Android showed nothing: the same tap goes to the settings, and the page hears the state on return
                return
            }
            keep(LocationAsk.deniedAfter(any, rationaleNow, deniedBefore()))
            end()
        }
        fun end() = pending.finish(if (granted()) "granted" else "denied")
    }

    private val location = Ask(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 1988, "goserve_loc", Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
    private val alerts = Ask(arrayOf("android.permission.POST_NOTIFICATIONS"), 1990, "goserve_alerts", Settings.ACTION_APP_NOTIFICATION_SETTINGS)

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, results: IntArray) {
        if (code == location.request) location.answered(results)
        else if (code == alerts.request) alerts.answered(results)
    }

    override fun onResume() {
        super.onResume()
        for (a in arrayOf(location, alerts)) if (a.inSettings) { a.inSettings = false; a.end() }   // back from settings: the page hears what is true now
    }

    private fun startUrl(intent: Intent?): String {
        val link = intent?.data?.toString()
        if (link != null && ShellRules.inside(link, host)) return link   // an alert tap with the app closed
        val start = Uri.parse(getString(R.string.launchUrl))
        val token = fcm.getString("token", null)
        return if (token.isNullOrEmpty()) start.toString() else start.buildUpon().appendQueryParameter("fcm_token", token).build().toString()
    }

    /** tel:, mailto:, upi:, geo:, intent: and other sites open in the phone's other apps. An intent: link whose app is missing opens its own fallback page, if that is a web page. */
    private fun openOutside(url: String) {
        if (!ShellRules.opensOutside(url)) return   // file:, content:, javascript:, data: and others are dropped
        var fallback: String? = null
        try {
            val out = if (url.startsWith("intent:")) Intent.parseUri(url, Intent.URI_INTENT_SCHEME).also { fallback = it.getStringExtra("browser_fallback_url") } else Intent(Intent.ACTION_VIEW, Uri.parse(url))
            out.addCategory(Intent.CATEGORY_BROWSABLE)
            out.component = null
            out.selector = null   // a selector could aim the intent at a part the outer intent does not show
            out.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(out)
        } catch (e: Exception) {
            // no app opens it, or Android refuses it: the fallback page if there is one, else the page stays as it is
            val f = fallback ?: return
            if (ShellRules.inside(f, host)) web.loadUrl(f)
            else if (f.startsWith("https://")) try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(f)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e2: Exception) { /* nothing opens it */ }
        }
    }

    private fun versionName(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "0" } catch (e: PackageManager.NameNotFoundException) { "0" }

    private companion object { const val OFFLINE = "file:///android_asset/offline.html" }
}
