package in.goserve.customer;

import static org.junit.Assert.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

import org.junit.Test;

/** Epic 1986, W4 and W3 (ADR-029): the page asks the app small questions through one message port, and only our own site gets the port. */
public class BridgeTest {
    private static class Phone implements Bridge.Native {
        String token = "tok-1";
        Consumer<String> pendingAsk;
        @Override public String fcmToken() { return token; }
        @Override public String alertsState() { return "granted"; }
        @Override public String locationState() { return "prompt"; }
        @Override public String locationOn() { return "off"; }
        @Override public void askLocation(Consumer<String> done) { pendingAsk = done; }
        @Override public void askAlerts(Consumer<String> done) { pendingAsk = done; }
        @Override public void googleSignIn(Consumer<String> done) { pendingAsk = done; }
    }

    private static List<String> handle(String msg, Bridge.Native phone) {
        List<String> sent = new ArrayList<>();
        Bridge.handle(msg, phone, sent::add);
        return sent;
    }

    @Test public void givenOurSiteWhenThePortIsSentThenItGoesOnlyToOurHttpsOrigin() {
        assertEquals("https://goserve-app.pages.dev", Bridge.origin("goserve-app.pages.dev"));
    }

    @Test public void givenAKnownCallWhenThePageAsksThenTheAnswerCarriesTheSameId() {
        Phone p = new Phone();
        assertEquals(List.of("7|tok-1"), handle("7|fcmToken", p));
        assertEquals(List.of("8|granted"), handle("8|alertsState", p));
        assertEquals(List.of("9|prompt"), handle("9|locationState", p));
    }

    @Test public void givenThePhonesLocationSwitchIsOffWhenThePageAsksThenItHearsOff() {
        assertEquals(List.of("6|off"), handle("6|locationOn", new Phone()));
    }

    @Test public void givenAnUnknownCallWhenThePageAsksThenItHearsUnknownNotSilence() {
        assertEquals(List.of("3|unknown"), handle("3|readContacts", new Phone()));
    }

    @Test public void givenNoTokenYetWhenThePageAsksThenTheAnswerIsEmpty() {
        Phone p = new Phone();
        p.token = null;
        assertEquals(List.of("1|"), handle("1|fcmToken", p));
    }

    @Test public void givenABrokenMessageWhenItArrivesThenNothingIsAnswered() {
        for (String m : new String[]{null, "", "fcmToken", "|fcmToken", "x|fcmToken", "1|"}) assertEquals(String.valueOf(m), List.of(), handle(m, new Phone()));
    }

    @Test public void givenATapOnUseMyLocationWhenAndroidAnswersLaterThenThePageHearsItWithItsId() {
        Phone p = new Phone();
        List<String> sent = new ArrayList<>();
        Bridge.handle("4|askLocation", p, sent::add);
        assertEquals(List.of(), sent);   // the popup is open; nothing yet
        p.pendingAsk.accept("granted");
        assertEquals(List.of("4|granted"), sent);
    }

    @Test public void givenATapOnTheAlertsStepWhenAndroidAnswersLaterThenThePageHearsItWithItsId() {
        Phone p = new Phone();
        List<String> sent = new ArrayList<>();
        Bridge.handle("5|askAlerts", p, sent::add);
        assertEquals(List.of(), sent);
        p.pendingAsk.accept("denied");
        assertEquals(List.of("5|denied"), sent);
    }

    @Test public void givenATapOnContinueWithGoogleWhenAndroidsSheetAnswersLaterThenThePageHearsTheTokenAndNonceWithItsId() {
        Phone p = new Phone();
        List<String> sent = new ArrayList<>();
        Bridge.handle("9|googleSignIn", p, sent::add);
        assertEquals(List.of(), sent);
        p.pendingAsk.accept("tok raw");
        assertEquals(List.of("9|tok raw"), sent);
    }
}
