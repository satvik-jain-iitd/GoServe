package `in`.goserve.customer

import android.content.Context
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/** 26 Dec 2026: the few things a staff app tells the server by itself, with the app closed: "heard", a button's tap, "I am here", the rider's place. */
object Server {
    private val line = Executors.newSingleThreadExecutor()

    /** Calls one rule of the server. `token` is the rider's own sign-in for his place; every other call carries its own receipt. Answers the HTTP code, 0 when nothing came. */
    @JvmStatic fun call(context: Context, rule: String, json: String, token: String? = null, done: ((Int) -> Unit)? = null) {
        val base = context.getString(R.string.supabaseUrl)
        val anon = context.getString(R.string.supabaseAnon)
        if (base.isEmpty() || anon.isEmpty()) { done?.invoke(0); return }
        line.execute {
            var code = 0
            try {
                val c = URL("$base/rest/v1/rpc/$rule").openConnection() as HttpURLConnection
                c.requestMethod = "POST"
                c.connectTimeout = 8000
                c.readTimeout = 8000
                c.doOutput = true
                c.setRequestProperty("apikey", anon)
                c.setRequestProperty("Authorization", "Bearer ${token ?: anon}")
                c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
                code = c.responseCode
                c.disconnect()
            } catch (e: Exception) { /* no network: the server sends again */ }
            done?.invoke(code)
        }
    }

    /** A JSON text value, safely. */
    @JvmStatic fun q(s: String?): String = if (s == null) "null" else org.json.JSONObject.quote(s)
}
