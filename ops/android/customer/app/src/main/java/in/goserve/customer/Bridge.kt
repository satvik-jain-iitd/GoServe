package `in`.goserve.customer

import java.util.function.Consumer

/**
 * Epic 1986, W4 (ADR-029): the page asks the app small questions through one message port. The port is posted with our https origin as the target,
 * so Android hands it only to a page of our own site; no object is put on the page. A message is "id|call"; the answer is "id|value". Plain code,
 * tested on the Mac. An ask (W3) answers later, when Android has answered.
 */
object Bridge {
    const val HELLO = "goserve-bridge"

    interface Native {
        fun fcmToken(): String?
        fun alertsState(): String?
        fun locationState(): String?
        /** The phone's own location switch, "on" or "off". */
        fun locationOn(): String?
        /** W3: Android's location popup, or the app's settings after a kept "no"; done gets "granted" or "denied". */
        fun askLocation(done: Consumer<String>)
        /** W5: Android's alerts popup (13+), or the app's notification settings; done gets "granted" or "denied". */
        fun askAlerts(done: Consumer<String>)
        /** W6: Android's own Google account sheet; done gets "idToken rawNonce" or a cause word (GoogleAnswer). */
        fun googleSignIn(done: Consumer<String>)
        /** 26 Dec 2026, the staff apps: setup, setup:<part>, speaks, phone:<app>:<id>:<key>, hear, place:start:<sign-in>, place:stop. False: this app does not know the call. */
        fun more(call: String, done: Consumer<String>): Boolean = false
    }

    @JvmStatic fun origin(host: String): String = "https://$host"

    /** Answers one message through send; a message that is not "id|call" with a number id gets no answer. */
    @JvmStatic fun handle(msg: String?, phone: Native, send: Consumer<String>) {
        if (msg == null) return
        val bar = msg.indexOf('|')
        if (bar < 1 || bar == msg.length - 1) return
        val id = msg.substring(0, bar)
        if (!id.all { Character.isDigit(it) }) return
        val reply = Consumer<String> { value: String? -> send.accept("$id|${value ?: ""}") }
        val call = msg.substring(bar + 1)
        when (call) {
            "fcmToken" -> reply.accept(phone.fcmToken() ?: "")
            "alertsState" -> reply.accept(phone.alertsState() ?: "")
            "locationState" -> reply.accept(phone.locationState() ?: "")
            "locationOn" -> reply.accept(phone.locationOn() ?: "")
            "askLocation" -> phone.askLocation(reply)
            "askAlerts" -> phone.askAlerts(reply)
            "googleSignIn" -> phone.googleSignIn(reply)
            else -> if (!phone.more(call, reply)) reply.accept("unknown")
        }
    }
}
