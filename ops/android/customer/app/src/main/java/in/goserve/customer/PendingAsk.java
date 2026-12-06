package in.goserve.customer;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** Epic 1986 (review of W3): one Android ask at a time. A tap while the popup is open waits for it; every waiting tap hears the one answer. */
final class PendingAsk {
    private final List<Consumer<String>> waiting = new ArrayList<>();

    /** True when this caller must start the ask; false when one is already open and this caller only waits. */
    boolean add(Consumer<String> done) {
        waiting.add(done);
        return waiting.size() == 1;
    }

    boolean open() {
        return !waiting.isEmpty();
    }

    void finish(String answer) {
        List<Consumer<String>> now = new ArrayList<>(waiting);
        waiting.clear();
        for (Consumer<String> c : now) c.accept(answer);
    }
}
