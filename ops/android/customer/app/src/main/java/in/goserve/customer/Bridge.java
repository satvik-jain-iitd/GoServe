package in.goserve.customer;

import java.util.function.Consumer;

/**
 * Epic 1986, W4 (ADR-029): the page asks the app small questions through one message port. The port is posted with our https origin as the target,
 * so Android hands it only to a page of our own site; no Java object is put on the page. A message is "id|call"; the answer is "id|value". Plain Java,
 * tested on the Mac. Android's own WebMessagePort is used, so no extra library is downloaded. An ask (W3) answers later, when Android has answered.
 */
final class Bridge {
    private Bridge() {}

    static final String HELLO = "goserve-bridge";

    interface Native {
        String fcmToken();
        String alertsState();
        String locationState();
        /** Review of 1995: the phone's own location switch, "on" or "off", so the page says "off" for sure, not "may be off". */
        String locationOn();
        /** W3: Android's location popup, or the app's settings after a kept "no"; done gets "granted" or "denied". */
        void askLocation(Consumer<String> done);
        /** W5: Android's alerts popup (13+), or the app's notification settings when it will not ask again; done gets "granted" or "denied". */
        void askAlerts(Consumer<String> done);
        /** W6: Android's own Google account sheet; done gets "idToken rawNonce" or a cause word (GoogleAnswer). */
        void googleSignIn(Consumer<String> done);
    }

    static String origin(String host) {
        return "https://" + host;
    }

    /** Answers one message through send; a message that is not "id|call" with a number id gets no answer. */
    static void handle(String msg, Native phone, Consumer<String> send) {
        if (msg == null) return;
        int bar = msg.indexOf('|');
        if (bar < 1 || bar == msg.length() - 1) return;
        String id = msg.substring(0, bar);
        for (int i = 0; i < id.length(); i++) if (!Character.isDigit(id.charAt(i))) return;
        Consumer<String> reply = value -> send.accept(id + "|" + (value == null ? "" : value));
        switch (msg.substring(bar + 1)) {
            case "fcmToken": reply.accept(phone.fcmToken()); break;
            case "alertsState": reply.accept(phone.alertsState()); break;
            case "locationState": reply.accept(phone.locationState()); break;
            case "locationOn": reply.accept(phone.locationOn()); break;
            case "askLocation": phone.askLocation(reply); break;
            case "askAlerts": phone.askAlerts(reply); break;
            case "googleSignIn": phone.googleSignIn(reply); break;
            default: reply.accept("unknown");
        }
    }
}
