package in.goserve.customer;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Story 1988: the shell asks for location from its own activity, opened by the customer's tap, so Android 14 does not block the popup. */
public class LocationAskTest {
    @Test public void givenAFreshInstallATapOpensAndroidsPopup() {
        assertEquals(LocationAsk.ASK, LocationAsk.step(false, false, false));
    }

    @Test public void givenLocationIsAllowedATapAsksNothing() {
        assertEquals(LocationAsk.DONE, LocationAsk.step(true, false, false));
        assertEquals(LocationAsk.DONE, LocationAsk.step(true, true, false));
    }

    @Test public void givenOneNoASecondTapOpensThePopupAgain() {
        assertEquals(LocationAsk.ASK, LocationAsk.step(false, true, true));
    }

    @Test public void givenAndroidWillNotAskAgainASecondTapOpensTheAppsSettings() {
        assertEquals(LocationAsk.SETTINGS, LocationAsk.step(false, true, false));
    }

    @Test public void givenNoTapThePageReadsTheTrueStateFromTheApp() {
        assertEquals("granted", LocationAsk.state(true, true, false));
        assertEquals("denied", LocationAsk.state(false, true, false));    // only when Settings is the way
        assertEquals("prompt", LocationAsk.state(false, true, true));     // one real no, but Android can still ask: a tap shows the popup
        assertEquals("prompt", LocationAsk.state(false, false, true));
    }

    @Test public void aPopupClosedWithNoAnswerIsNotKeptAsANo() {
        assertEquals(false, LocationAsk.deniedAfter(false, false, false));
    }

    @Test public void aRealNoIsKeptAndASecondNoStaysKept() {
        assertEquals(true, LocationAsk.deniedAfter(false, true, false));
        assertEquals(true, LocationAsk.deniedAfter(false, false, true));
        assertEquals(false, LocationAsk.deniedAfter(true, false, true));
    }

    @Test public void givenAndroid12OrOlderTheAlertsNeedNoAskAndFollowTheAppsSwitch() {
        assertEquals("granted", LocationAsk.alertsBefore13(true));
        assertEquals("denied", LocationAsk.alertsBefore13(false));
    }
}
