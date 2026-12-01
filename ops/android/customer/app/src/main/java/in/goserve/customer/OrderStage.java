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
}
