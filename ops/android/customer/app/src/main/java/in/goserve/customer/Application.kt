package `in`.goserve.customer

class Application : android.app.Application() {
    override fun onCreate() {
        super.onCreate()
        OrderNotificationHelper.createNotificationChannel(this)
    }
}
