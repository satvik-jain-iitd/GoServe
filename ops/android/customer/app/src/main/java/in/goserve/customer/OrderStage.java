package in.goserve.customer;

/** Story 1901: the order stages the server sends, with the card's word and step for each. No Android types, so a plain JUnit test can run it. */
final class OrderStage {
    private OrderStage() {}

    /** Every status the server can send (push_job_v2). A status not listed here never redraws the card. */
    static boolean known(String status) {
        switch (status == null ? "" : status) {
            case "placed": case "accepted": case "preparing": case "ready":
            case "out_for_delivery": case "arriving": case "delivered": case "cancelled":
                return true;
            default:
                return false;
        }
    }

    /** The five steps of the app, in the app's words (item 39). "At your door" has every step filled. */
    static int step(String status) {
        switch (status == null ? "" : status) {
            case "accepted": return 1;
            case "preparing": return 2;
            case "ready": return 3;
            case "out_for_delivery": case "arriving": case "delivered": return 4;
            default: return 0;
        }
    }

    static String word(String status) {
        switch (status == null ? "" : status) {
            case "accepted": return "Accepted";
            case "preparing": return "Cooking";
            case "ready": return "Ready";
            case "out_for_delivery": return "On the way";
            case "arriving": return "At your door";
            case "delivered": return "Delivered";
            case "cancelled": return "Cancelled";
            default: return "Placed";
        }
    }

    /** From Ready on the one button calls the rider; before that, the kitchen. */
    static boolean callsRider(String status) {
        return "ready".equals(status) || "out_for_delivery".equals(status) || "arriving".equals(status);
    }

    /** 24 Dec: how far an order is, 0 to 6; -1 for a status this app does not know. Delivered and Cancelled are both the end. */
    static int order(String status) {
        switch (status == null ? "" : status) {
            case "placed": return 0;
            case "accepted": return 1;
            case "preparing": return 2;
            case "ready": return 3;
            case "out_for_delivery": return 4;
            case "arriving": return 5;
            case "delivered": case "cancelled": return 6;
            default: return -1;
        }
    }

    /** Old news never covers new: a late message for a step before the last drawn one is dropped. An order never goes back a step (orders_status_rule). The same step again is drawn: its minutes may be new. */
    static boolean isOld(int lastDrawn, String status) {
        return known(status) && order(status) < lastDrawn;
    }

    /**
     * The words of the call button, or null for no button. No number, no button: never a made-up one.
     * `call` says whose number it is (kitchen, rider, support); a server that does not say it yet gives the number of the stage.
     */
    static String callWord(String call, String status, String phone) {
        if (phone == null || phone.trim().isEmpty() || order(status) == 6) return null;
        if ("support".equals(call)) return "Call support";
        if ("rider".equals(call)) return "Call the rider";
        if ("kitchen".equals(call)) return "Call the kitchen";
        return callsRider(status) ? "Call the rider" : "Call the kitchen";
    }
}
