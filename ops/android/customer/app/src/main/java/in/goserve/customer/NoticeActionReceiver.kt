package `in`.goserve.customer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.widget.Toast

/** A button on an alert (OK, Ready, I am coming ...): the server does it with the receipt that came in the message. A tap that failed says so and opens the app. */
class NoticeActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val tag = intent.getStringExtra("tag")
        val pending = goAsync()
        Server.call(context, "notice_act_v1", """{"p_send":${intent.getStringExtra("send")?.toLongOrNull() ?: 0},"p_receipt":${Server.q(intent.getStringExtra("receipt"))},"p_do":${Server.q(intent.getStringExtra("do"))}}""") { code ->
            if (code in 200..299) StaffAlert.answered(context, tag)
            else android.os.Handler(context.mainLooper).post {
                Toast.makeText(context, "Could not send it. Open the app.", Toast.LENGTH_LONG).show()
                RingService.stop(context, tag)
                try { context.startActivity(Intent(context, LauncherActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { /* the card stays */ }
            }
            pending.finish()
        }
    }
}
