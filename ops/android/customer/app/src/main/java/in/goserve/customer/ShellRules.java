package in.goserve.customer;

import java.net.URI;

/** Epic 1986, W1 (ADR-029): what may open inside the app's WebView. Plain Java, so it is tested on the Mac. */
final class ShellRules {
    private ShellRules() {}

    /** Only our own site, over https, with the exact host. Everything else (tel:, upi:, maps, other sites) opens in the phone's other apps. */
    static boolean inside(String url, String host) {
        if (url == null || url.isEmpty()) return false;
        try {
            URI u = new URI(url);
            return "https".equals(u.getScheme()) && host.equalsIgnoreCase(u.getHost()) && u.getPort() == -1 && u.getUserInfo() == null;
        } catch (Exception e) {
            return false;
        }
    }

    private static final java.util.Set<String> OUTSIDE = new java.util.HashSet<>(java.util.Arrays.asList("https", "http", "tel", "mailto", "upi", "geo", "intent"));

    /** A link that leaves the app opens in another app only with a known scheme; file:, content:, javascript:, data: and the rest are dropped (they can crash or leak). */
    static boolean opensOutside(String url) {
        if (url == null) return false;
        try {
            String scheme = new URI(url).getScheme();
            return scheme != null && OUTSIDE.contains(scheme.toLowerCase(java.util.Locale.ROOT));
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Review of W8: "No internet" shows only for a network failure of the page (WebViewClient codes: host lookup, connect, timeout, IO). A cancelled
     * load (a fast second navigation, an alert tap during a load) reports another code and must not flash it.
     */
    static boolean noNetwork(int code) {
        return code == -2 || code == -6 || code == -8 || code == -7;
    }
}
