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

    /** 24 Dec: the phone was offline, "On the way" comes after "Delivered". It is dropped. */
    @Test public void anOlderStepNeverCoversANewerOne() {
        for (int last = 0; last < SERVER.length; last++)
            for (int next = 0; next < SERVER.length; next++)
                assertEquals(SERVER[last] + " then " + SERVER[next], OrderStage.order(SERVER[next]) < OrderStage.order(SERVER[last]), OrderStage.isOld(OrderStage.order(SERVER[last]), SERVER[next]));
        assertTrue(OrderStage.isOld(OrderStage.order("delivered"), "out_for_delivery"));
        assertTrue(OrderStage.isOld(OrderStage.order("cancelled"), "arriving"));
        assertFalse(OrderStage.isOld(OrderStage.order("out_for_delivery"), "delivered"));
        assertFalse(OrderStage.isOld(OrderStage.order("out_for_delivery"), "out_for_delivery"));   // the minutes changed
        assertFalse(OrderStage.isOld(-1, "placed"));   // the first card of an order
        assertFalse(OrderStage.isOld(6, "teleporting"));   // not known: the card function itself does not draw it
    }

    /** 24 Dec: without a number the button dialled a made-up one. No number, no button. */
    @Test public void theCallButtonSaysWhoseNumberItIsAndIsAwayWithoutOne() {
        assertEquals("Call support", OrderStage.callWord("support", "ready", "9000000009"));
        assertEquals("Call the rider", OrderStage.callWord("rider", "out_for_delivery", "9000000002"));
        assertEquals("Call the kitchen", OrderStage.callWord("kitchen", "preparing", "9000000001"));
        for (String none : new String[]{null, "", "  "}) assertEquals(null, OrderStage.callWord("rider", "out_for_delivery", none));
        assertEquals("Call the rider", OrderStage.callWord("", "arriving", "9000000002"));   // a server from before 24 Dec
        assertEquals("Call the kitchen", OrderStage.callWord(null, "accepted", "9000000001"));
        assertEquals(null, OrderStage.callWord("kitchen", "delivered", "9000000001"));
        assertEquals(null, OrderStage.callWord("kitchen", "cancelled", "9000000001"));
    }
}
