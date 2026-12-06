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
                "https://www.openstreetmap.org/copyright",
                "tel:+919000000000", "upi://pay?pa=x@y", "geo:28.4,77.0", "intent://x#Intent;end",
                "file:///sdcard/x.html", "javascript:alert(1)", "", null}) {
            assertEquals(String.valueOf(url), false, ShellRules.inside(url, HOST));
        }
    }
}
