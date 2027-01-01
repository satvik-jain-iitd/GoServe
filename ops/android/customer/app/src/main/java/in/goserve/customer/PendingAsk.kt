package `in`.goserve.customer

import java.util.function.Consumer

/** Epic 1986 (review of W3): one Android ask at a time. A tap while the popup is open waits for it; every waiting tap hears the one answer. */
class PendingAsk {
    private val waiting = ArrayList<Consumer<String>>()

    /** True when this caller must start the ask; false when one is already open and this caller only waits. */
    fun add(done: Consumer<String>): Boolean { waiting.add(done); return waiting.size == 1 }

    fun open(): Boolean = waiting.isNotEmpty()

    fun finish(answer: String) {
        val now = ArrayList(waiting)
        waiting.clear()
        for (c in now) c.accept(answer)
    }
}
