package in.goserve.customer;

import static org.junit.Assert.assertEquals;

import java.util.ArrayList;
import java.util.List;

import org.junit.Test;

/** Epic 1986, review of W3 by goserve-qa: while Android's popup is open a second tap does not ask again; every waiting tap hears the one answer. */
public class PendingAskTest {
    @Test public void givenThePopupIsOpenWhenITapAgainThenNoSecondAskStartsAndBothTapsHearTheOneAnswer() {
        PendingAsk ask = new PendingAsk();
        List<String> heard = new ArrayList<>();
        assertEquals(true, ask.add(heard::add));    // the first tap starts the popup
        assertEquals(false, ask.add(heard::add));   // the second waits for it
        ask.finish("granted");
        assertEquals(List.of("granted", "granted"), heard);
    }

    @Test public void givenTheAnswerCameWhenITapLaterThenANewAskStarts() {
        PendingAsk ask = new PendingAsk();
        ask.add(v -> {});
        ask.finish("refused");
        assertEquals(true, ask.add(v -> {}));
    }

    @Test public void givenNoAskIsOpenWhenAnAnswerArrivesThenNothingBreaks() {
        new PendingAsk().finish("granted");
    }
}
