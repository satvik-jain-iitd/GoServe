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
            return "https".equals(u.getScheme()) && host.equalsIgnoreCase(u.getHost());
        } catch (Exception e) {
            return false;
        }
    }
}
