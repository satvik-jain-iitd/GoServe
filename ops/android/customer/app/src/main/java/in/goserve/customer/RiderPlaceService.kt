package `in`.goserve.customer

import android.Manifest
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

/**
 * The rider's place while he is online, also with the app closed (CR-0181, the notice ph-r-loc he agreed to): every 10 seconds, to the same rule as the page
 * (rider_ping). It starts when the page says he went online ("place:start:<his sign-in>") and stops when he goes offline, or when the server no longer
 * accepts his sign-in (about an hour after the app was last open): then it says so on its card and stops. Nothing is kept on the phone.
 */
class RiderPlaceService : Service(), LocationListener {
    private var token: String? = null
    private var last = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) { end(); return START_NOT_STICKY }
        token = intent?.getStringExtra("token") ?: token
        StaffAlert.channels(this)
        val open = android.app.PendingIntent.getActivity(this, 0, Intent(this, LauncherActivity::class.java), android.app.PendingIntent.FLAG_IMMUTABLE)
        val card = NotificationCompat.Builder(this, "goserve_quiet_v1").setSmallIcon(R.drawable.ic_notification_icon).setContentTitle("You are online")
            .setContentText("Your place is sent every 10 seconds. Go offline to stop.").setOngoing(true).setContentIntent(open).build()
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(4811, card, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION) else startForeground(4811, card)
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) { end(); return START_NOT_STICKY }
            val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
            lm.removeUpdates(this)
            for (p in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) if (lm.allProviders.contains(p)) lm.requestLocationUpdates(p, 10_000L, 0f, this, mainLooper)
        } catch (e: Exception) { end() }
        return START_REDELIVER_INTENT
    }

    override fun onLocationChanged(l: Location) {
        val now = android.os.SystemClock.elapsedRealtime()
        if (now - last < 9_000) return   // two providers: one place every 10 seconds
        last = now
        Server.call(this, "rider_ping", """{"p_lat":${l.latitude},"p_lng":${l.longitude}}""", token) { code -> if (code == 401 || code == 403) end() }
    }

    @Deprecated("Deprecated in Java") override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) {}
    override fun onProviderEnabled(provider: String) {}
    override fun onProviderDisabled(provider: String) {}

    private fun end() {
        try { (getSystemService(Context.LOCATION_SERVICE) as LocationManager).removeUpdates(this) } catch (e: Exception) { /* none */ }
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE) else stopForeground(true)
        stopSelf()
    }

    override fun onDestroy() { try { (getSystemService(Context.LOCATION_SERVICE) as LocationManager).removeUpdates(this) } catch (e: Exception) { /* none */ }; super.onDestroy() }

    companion object {
        private const val STOP = "in.goserve.PLACE_STOP"
        @JvmStatic fun start(context: Context, token: String) {
            val i = Intent(context, RiderPlaceService::class.java).putExtra("token", token)
            try { if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(i) else context.startService(i) } catch (e: Exception) { /* the page still sends it while it is open */ }
        }
        @JvmStatic fun stop(context: Context) { try { context.startService(Intent(context, RiderPlaceService::class.java).setAction(STOP)) } catch (e: Exception) { /* not running */ } }
    }
}
