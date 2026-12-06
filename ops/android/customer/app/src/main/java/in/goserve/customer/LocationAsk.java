package in.goserve.customer;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;

/**
 * Story 1988: Android 14 blocks the location popup when Chrome's location bridge opens it from the background
 * (GoogleChrome/android-browser-helper#499). The page opens goserve://location on the customer's tap instead; this activity is then
 * in the foreground, asks Android itself, and closes. The page reads the place again when it is shown.
 */
public class LocationAsk extends Activity {
    static final String DONE = "done", ASK = "ask", SETTINGS = "settings";
    private static final int REQUEST = 1988;
    private static final String[] PERMS = {android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION};

    /** What a tap does. After a "no" Android may stop asking ("don't ask again", or two noes): then only the app's settings page can turn it on. */
    static String step(boolean granted, boolean deniedBefore, boolean canAskAgain) {
        if (granted) return DONE;
        return deniedBefore && !canAskAgain ? SETTINGS : ASK;
    }

    /** Kept as a "no" only after a real one: Android says it can ask again (rationale) only after a "no", and a popup closed with no answer says false. */
    static boolean deniedAfter(boolean anyGranted, boolean rationaleNow, boolean deniedBefore) {
        return !anyGranted && (rationaleNow || deniedBefore);
    }

    static boolean isAsk(String scheme, String host) {
        return "goserve".equals(scheme) && "location".equals(host);
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Uri link = getIntent().getData();
        if (link == null || !isAsk(link.getScheme(), link.getHost())) { finish(); return; }
        boolean granted = checkSelfPermission(PERMS[1]) == PackageManager.PERMISSION_GRANTED;
        boolean deniedBefore = getSharedPreferences("goserve_loc", MODE_PRIVATE).getBoolean("denied", false);
        switch (step(granted, deniedBefore, shouldShowRequestPermissionRationale(PERMS[1]))) {
            case ASK: requestPermissions(PERMS, REQUEST); return;
            case SETTINGS: startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); finish(); return;
            default: finish();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        boolean any = false;
        for (int r : results) any |= r == PackageManager.PERMISSION_GRANTED;
        android.content.SharedPreferences prefs = getSharedPreferences("goserve_loc", MODE_PRIVATE);
        prefs.edit().putBoolean("denied", deniedAfter(any, shouldShowRequestPermissionRationale(PERMS[1]), prefs.getBoolean("denied", false))).apply();
        finish();
    }
}
