/*
 * Copyright 2020 Google Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
package in.goserve.customer;

import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import com.google.firebase.messaging.FirebaseMessaging;



public class LauncherActivity
        extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    

    

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Setting an orientation crashes the app due to the transparent background on Android 8.0
        // Oreo and below. We only set the orientation on Oreo and above. This only affects the
        // splash screen and Chrome will still respect the orientation.
        // See https://github.com/GoogleChromeLabs/bubblewrap/issues/496 for details.
        if (Build.VERSION.SDK_INT > Build.VERSION_CODES.O) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        }
        // Story 1846: the dialog is asked here, and the launch of Chrome waits for the answer (see shouldLaunchImmediately and
        // onRequestPermissionsResult). Before, both happened at once and Chrome covered the dialog 0.26 s later.
        if (mustAskForNotifications()) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQUEST_NOTIFICATIONS);
        }
        OrderNotificationHelper.createNotificationChannel(this);
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
            if (token != null && !token.isEmpty()) {
                getSharedPreferences("goserve_fcm", MODE_PRIVATE)
                        .edit()
                        .putString("token", token)
                        .apply();
            }
        });
    }

    private static final int REQUEST_NOTIFICATIONS = 1001;

    /** Android 13 and later, not allowed yet, and not asked before on this install (after a "no" the app opens at once; alerts can be turned on later). */
    private boolean mustAskForNotifications() {
        return Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
                && !getSharedPreferences("goserve_fcm", MODE_PRIVATE).getBoolean("notif_asked", false);
    }

    @Override
    protected boolean shouldLaunchImmediately() {
        return !mustAskForNotifications();   // hold Chrome while the dialog is due; onRequestPermissionsResult opens it
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_NOTIFICATIONS) {
            getSharedPreferences("goserve_fcm", MODE_PRIVATE).edit().putBoolean("notif_asked", true).apply();   // asked once per install
            launchTwa();   // allowed or not: a "no" still opens the app
        }
    }

    @Override
    protected Uri getLaunchingUrl() {
        // Get the original launch Url.
        Uri uri = super.getLaunchingUrl();
        SharedPreferences prefs = getSharedPreferences("goserve_fcm", MODE_PRIVATE);
        String fcmToken = prefs.getString("token", null);
        if (fcmToken != null && !fcmToken.isEmpty()) {
            return uri.buildUpon().appendQueryParameter("fcm_token", fcmToken).build();
        }
        return uri;
    }
}
