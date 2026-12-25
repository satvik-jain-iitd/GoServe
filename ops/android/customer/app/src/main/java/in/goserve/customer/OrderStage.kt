package `in`.goserve.customer

/** Story 1901: the order stages the server sends, with the card's word and step for each. No Android types, so a plain JUnit test can run it. */
object OrderStage {
    /** Every status the server can send (push_job_v2). A status not listed here never redraws the card. */
    @JvmStatic fun known(status: String?): Boolean = order(status) >= 0

    /** The five steps of the app. "At your door" has every step filled. */
    @JvmStatic fun step(status: String?): Int = when (status) {
        "accepted" -> 1
        "preparing" -> 2
        "ready" -> 3
        "out_for_delivery", "arriving", "delivered" -> 4
        else -> 0
    }

    @JvmStatic fun word(status: String?): String = when (status) {
        "accepted" -> "Accepted"
        "preparing" -> "Cooking"
        "ready" -> "Ready"
        "out_for_delivery" -> "On the way"
        "arriving" -> "At your door"
        "delivered" -> "Delivered"
        "cancelled" -> "Cancelled"
        else -> "Placed"
    }

    /** From Ready on the one button calls the rider; before that, the kitchen. */
    @JvmStatic fun callsRider(status: String?): Boolean = status == "ready" || status == "out_for_delivery" || status == "arriving"

    /** How far an order is, 0 to 6; -1 for a status this app does not know. Delivered and Cancelled are both the end. */
    @JvmStatic fun order(status: String?): Int = when (status) {
        "placed" -> 0
        "accepted" -> 1
        "preparing" -> 2
        "ready" -> 3
        "out_for_delivery" -> 4
        "arriving" -> 5
        "delivered", "cancelled" -> 6
        else -> -1
    }

    /** Old news never covers new: a late message for a step before the last drawn one is dropped. The same step again is drawn: its minutes may be new. */
    @JvmStatic fun isOld(lastDrawn: Int, status: String?): Boolean = known(status) && order(status) < lastDrawn

    /** The words of the call button, or null for no button. No number, no button: never a made-up one. `call` says whose number it is. */
    @JvmStatic fun callWord(call: String?, status: String?, phone: String?): String? {
        if (phone.isNullOrBlank() || order(status) == 6) return null
        return when (call) {
            "support" -> "Call support"
            "rider" -> "Call the rider"
            "kitchen" -> "Call the kitchen"
            else -> if (callsRider(status)) "Call the rider" else "Call the kitchen"
        }
    }
}
