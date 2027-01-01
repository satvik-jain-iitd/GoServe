package `in`.goserve.customer

/**
 * The ask rules, for location and (from Android 13) alerts (story 1988, epic 1986 W3, ADR-029). The WebView activity is in front, so it asks
 * Android itself. Plain code, tested on the Mac.
 */
object LocationAsk {
    const val DONE = "done"
    const val ASK = "ask"
    const val SETTINGS = "settings"

    /** What a tap does. After a "no" Android may stop asking: then only the app's settings page can turn it on. */
    @JvmStatic fun step(granted: Boolean, deniedBefore: Boolean, canAskAgain: Boolean): String =
        if (granted) DONE else if (deniedBefore && !canAskAgain) SETTINGS else ASK

    /** Kept as a "no" only after a real one: Android says it can ask again (rationale) only after a "no". */
    @JvmStatic fun deniedAfter(anyGranted: Boolean, rationaleNow: Boolean, deniedBefore: Boolean): Boolean = !anyGranted && (rationaleNow || deniedBefore)

    /** What the page reads with no tap. "denied" only when the app's settings are the one way left; after one "no" Android can still ask: "prompt". */
    @JvmStatic fun state(granted: Boolean, deniedBefore: Boolean, canAskAgain: Boolean): String =
        if (granted) "granted" else if (SETTINGS == step(false, deniedBefore, canAskAgain)) "denied" else "prompt"

    /** W5: on Android 12 and older alerts need no ask; they follow the app's notification switch. */
    @JvmStatic fun alertsBefore13(enabled: Boolean): String = if (enabled) "granted" else "denied"

    /**
     * Review of W5: Android can refuse with no popup at all, when its own record says "do not ask" and ours is empty. Then the answer comes back at
     * once. That is kept as a "no" and the same tap opens the settings. A person needs far longer than SILENT_MS to answer a popup.
     */
    const val SILENT_MS = 400L
    @JvmStatic fun silentNo(anyGranted: Boolean, rationaleBefore: Boolean, rationaleAfter: Boolean, ms: Long): Boolean =
        !anyGranted && !rationaleBefore && !rationaleAfter && ms < SILENT_MS
}
