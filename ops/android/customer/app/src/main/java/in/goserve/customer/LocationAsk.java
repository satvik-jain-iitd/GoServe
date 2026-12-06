package in.goserve.customer;

/**
 * Story 1988, moved into the WebView shell by epic 1986 W3 (ADR-029): the rules for the location ask. The WebView activity is in front, so it asks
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

    /** What the page reads with no tap: "granted", "denied" after a kept real "no", else "prompt" (never asked, or closed with no answer). */
    static String state(boolean granted, boolean deniedBefore) {
        return granted ? "granted" : deniedBefore ? "denied" : "prompt";
    }
}
