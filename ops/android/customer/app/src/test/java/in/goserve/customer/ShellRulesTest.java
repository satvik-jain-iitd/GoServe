package in.goserve.customer;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Epic 1986, W1 (ADR-029): only our own site opens inside the WebView; anything else goes to the phone's other apps. */
public class ShellRulesTest {
    private static final String HOST = "goserve-app.pages.dev";

    @Test public void ourSiteOverHttpsStaysInside() {
        assertEquals(true, ShellRules.inside("https://goserve-app.pages.dev/customer/?order_id=1", HOST));
    }

    @Test public void anythingElseGoesOutside() {
        for (String url : new String[]{
                "http://goserve-app.pages.dev/customer/",                 // not https
                "https://goserve-app.pages.dev.evil.example/customer/",  // a look-alike host
                "https://evil.example/?next=https://goserve-app.pages.dev",
                "https://goserve-app.pages.dev@evil.example/",             // user info in front of another host
                "https://goserve-app.pages.dev:8443/customer/",            // a port we do not serve
                "https://www.openstreetmap.org/copyright",
                "tel:+919000000000", "upi://pay?pa=x@y", "geo:28.4,77.0", "intent://x#Intent;end",
                "file:///sdcard/x.html", "javascript:alert(1)", "", null}) {
            assertEquals(String.valueOf(url), false, ShellRules.inside(url, HOST));
        }
    }

    @Test public void givenALinkThatLeavesTheAppWhenItIsTappedThenOnlyKnownSchemesOpenOutside() {
        for (String url : new String[]{"https://www.google.com/maps?q=1", "http://example.com", "tel:+919000000000", "mailto:a@b.in",
                "upi://pay?pa=x@y", "geo:28.4,77.0", "intent://location#Intent;scheme=goserve;end"}) {
            assertEquals(url, true, ShellRules.opensOutside(url));
        }
        for (String url : new String[]{"file:///sdcard/x.html", "content://x/y", "javascript:alert(1)", "data:text/html,hi", "market://details?id=x",
                "ftp://x", "", null, "not a url"}) {
            assertEquals(String.valueOf(url), false, ShellRules.opensOutside(url));
        }
    }

    @Test public void givenAMainFrameErrorWhenItIsTheNetworkThenNoInternetShowsAndACancelledLoadDoesNot() {
        // WebViewClient codes: -2 host lookup, -6 connect, -8 timeout, -7 IO are the network; -1 unknown (a cancelled load) and -11 SSL are not.
        for (int code : new int[]{-2, -6, -8, -7}) assertEquals(String.valueOf(code), true, ShellRules.noNetwork(code));
        for (int code : new int[]{-1, -11, -4, -12}) assertEquals(String.valueOf(code), false, ShellRules.noNetwork(code));
    }
}
