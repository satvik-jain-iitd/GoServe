package in.goserve.customer;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

/** Epic 1986, W4 (ADR-029): the page asks the app small questions through one message port, and only our own site gets the port. */
public class BridgeTest {
    private static final Bridge.Native PHONE = new Bridge.Native() {
        @Override public String fcmToken() { return "tok-1"; }
        @Override public String alertsState() { return "granted"; }
        @Override public String locationState() { return "prompt"; }
    };

    @Test public void givenOurSiteWhenThePortIsSentThenItGoesOnlyToOurHttpsOrigin() {
        assertEquals("https://goserve-app.pages.dev", Bridge.origin("goserve-app.pages.dev"));
    }

    @Test public void givenAKnownCallWhenThePageAsksThenTheAnswerCarriesTheSameId() {
        assertEquals("7|tok-1", Bridge.answer("7|fcmToken", PHONE));
        assertEquals("8|granted", Bridge.answer("8|alertsState", PHONE));
        assertEquals("9|prompt", Bridge.answer("9|locationState", PHONE));
    }

    @Test public void givenAnUnknownCallWhenThePageAsksThenItHearsUnknownNotSilence() {
        assertEquals("3|unknown", Bridge.answer("3|readContacts", PHONE));
    }

    @Test public void givenNoTokenYetWhenThePageAsksThenTheAnswerIsEmpty() {
        Bridge.Native noToken = new Bridge.Native() {
            @Override public String fcmToken() { return null; }
            @Override public String alertsState() { return "prompt"; }
            @Override public String locationState() { return "prompt"; }
        };
        assertEquals("1|", Bridge.answer("1|fcmToken", noToken));
    }

    @Test public void givenABrokenMessageWhenItArrivesThenNothingIsAnswered() {
        for (String m : new String[]{null, "", "fcmToken", "|fcmToken", "x|fcmToken", "1|"}) assertNull(String.valueOf(m), Bridge.answer(m, PHONE));
    }
}
