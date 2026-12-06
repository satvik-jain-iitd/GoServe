package in.goserve.customer;

/**
 * Epic 1986, W4 (ADR-029): the page asks the app small questions through one message port. The port is posted with our https origin as the target,
 * so Android hands it only to a page of our own site; no Java object is put on the page. A message is "id|call"; the answer is "id|value". Plain Java, tested on
 * the Mac. Android's own WebMessagePort is used, so no extra library is downloaded.
 */
final class Bridge {
    private Bridge() {}

    static final String HELLO = "goserve-bridge";

    interface Native {
        String fcmToken();
        String alertsState();
        String locationState();
    }

    static String origin(String host) {
        return "https://" + host;
    }

    /** The answer to one message, or null for a message that is not "id|call" with a number id. */
    static String answer(String msg, Native phone) {
        if (msg == null) return null;
        int bar = msg.indexOf('|');
        if (bar < 1 || bar == msg.length() - 1) return null;
        String id = msg.substring(0, bar);
        for (int i = 0; i < id.length(); i++) if (!Character.isDigit(id.charAt(i))) return null;
        String value;
        switch (msg.substring(bar + 1)) {
            case "fcmToken": value = phone.fcmToken(); break;
            case "alertsState": value = phone.alertsState(); break;
            case "locationState": value = phone.locationState(); break;
            default: value = "unknown";
        }
        return id + "|" + (value == null ? "" : value);
    }
}
