package in.goserve.customer;

/**
 * The ask rules, for location and (from Android 13) alerts. Story 1988, moved into the WebView shell by epic 1986 W3 (ADR-029): the rules for the location ask. The WebView activity is in front, so it asks
 * Android itself (no Chrome bridge, no goserve:// link). Plain Java, tested on the Mac.
 */
final class LocationAsk {
    private LocationAsk() {}

    static final String DONE = "done", ASK = "ask", SETTINGS = "settings";

    /** What a tap does. After a "no" Android may stop asking ("don't ask again", or two noes): then only the app's settings page can turn it on. */
    static String step(boolean granted, boolean deniedBefore, boolean canAskAgain) {
        if (granted) return DONE;
        return deniedBefore && !canAskAgain ? SETTINGS : ASK;
    }

    /** Kept as a "no" only after a real one: Android says it can ask again (rationale) only after a "no", and a popup closed with no answer says false. */
    static boolean deniedAfter(boolean anyGranted, boolean rationaleNow, boolean deniedBefore) {
        return !anyGranted && (rationaleNow || deniedBefore);
    }

    /**
     * What the page reads with no tap. "denied" only when the app's settings are the one way left (a kept real "no" and Android will not ask again), so the
     * page's "allow it in settings" is true. After one "no" Android can still ask, so that is "prompt": a tap shows the popup (review of W3).
     */
    static String state(boolean granted, boolean deniedBefore, boolean canAskAgain) {
        if (granted) return "granted";
        return SETTINGS.equals(step(false, deniedBefore, canAskAgain)) ? "denied" : "prompt";
    }

    /** W5: on Android 12 and older alerts need no ask; they follow the app's notification switch. The same rules as location apply from 13 on. */
    static String alertsBefore13(boolean enabled) {
        return enabled ? "granted" : "denied";
    }
}
