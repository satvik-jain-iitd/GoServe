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
        getSharedPreferences("goserve_loc", MODE_PRIVATE).edit().putBoolean("denied", !any).apply();
        finish();
    }
}
