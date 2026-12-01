package in.goserve.customer;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Story 1901: every status the server sends has a word and a step; an unknown status is not drawn as "Placed". */
public class OrderStageTest {
    private static final String[] SERVER = {"placed", "accepted", "preparing", "ready", "out_for_delivery", "arriving", "delivered", "cancelled"};
    private static final String[] WORDS = {"Placed", "Accepted", "Cooking", "Ready", "On the way", "At your door", "Delivered", "Cancelled"};
    private static final int[] STEPS = {0, 1, 2, 3, 4, 4, 4, 0};

    @Test public void everyServerStatusIsKnownWithItsWordAndStep() {
        for (int i = 0; i < SERVER.length; i++) {
            assertTrue(SERVER[i], OrderStage.known(SERVER[i]));
            assertEquals(SERVER[i], WORDS[i], OrderStage.word(SERVER[i]));
            assertEquals(SERVER[i], STEPS[i], OrderStage.step(SERVER[i]));
        }
    }

    @Test public void atTheDoorFillsEveryStepAndCallsTheRider() {
        assertEquals(4, OrderStage.step("arriving"));
        assertTrue(OrderStage.callsRider("arriving"));
        assertTrue(OrderStage.callsRider("ready"));
        assertTrue(OrderStage.callsRider("out_for_delivery"));
        assertFalse(OrderStage.callsRider("preparing"));
    }

    @Test public void anUnknownStatusIsNotKnown() {
        assertFalse(OrderStage.known("teleporting"));
        assertFalse(OrderStage.known(""));
        assertFalse(OrderStage.known(null));
    }
}
