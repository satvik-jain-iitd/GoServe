package `in`.goserve.customer

import java.net.URI
import java.util.Locale

/** Epic 1986, W1 (ADR-029): what may open inside the app's WebView. Plain code, tested on the Mac. */
object ShellRules {
    /** Only our own site, over https, with the exact host. Everything else (tel:, upi:, maps, other sites) opens in the phone's other apps. */
    @JvmStatic fun inside(url: String?, host: String): Boolean {
        if (url.isNullOrEmpty()) return false
        return try {
            val u = URI(url)
            "https" == u.scheme && host.equals(u.host, ignoreCase = true) && u.port == -1 && u.userInfo == null
        } catch (e: Exception) { false }
    }

    private val OUTSIDE = setOf("https", "http", "tel", "mailto", "upi", "geo", "intent")

    /** A link that leaves the app opens in another app only with a known scheme; file:, content:, javascript:, data: and the rest are dropped. */
    @JvmStatic fun opensOutside(url: String?): Boolean {
        if (url == null) return false
        return try { URI(url).scheme?.lowercase(Locale.ROOT) in OUTSIDE } catch (e: Exception) { false }
    }

    /** "No internet" shows only for a network failure of the page (host lookup, connect, timeout, IO), never for a cancelled load. */
    @JvmStatic fun noNetwork(code: Int): Boolean = code == -2 || code == -6 || code == -8 || code == -7
}
