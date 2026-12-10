package app.smartsms.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import app.smartsms.rn.Events

/**
 * WAP_PUSH_DELIVER for MMS (required for the default SMS role). The platform MMS service
 * downloads and persists the PDU into the Telephony MMS store on supported devices; we refresh the UI.
 * Full MMS download/compose (group MMS) is out of scope per spec.
 */
class MmsWapPushReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (!RoleState.isDefaultSms(context)) return
        Events.emit(Events.Event(Events.MESSAGES_CHANGED))
    }
}
