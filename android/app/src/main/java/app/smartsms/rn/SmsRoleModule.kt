package app.smartsms.rn

import android.app.Activity
import android.app.role.RoleManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.provider.Telephony
import android.content.ClipData
import android.content.ClipboardManager
import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.UiThreadUtil
import android.view.autofill.AutofillManager
import androidx.core.app.NotificationManagerCompat
import app.smartsms.rn.spec.NativeSmsRoleSpec
import app.smartsms.sms.RoleState
import app.smartsms.work.SmartSmsJobService
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

class SmsRoleModule(private val ctx: ReactApplicationContext) : NativeSmsRoleSpec(ctx), ActivityEventListener {
    private var pending: Promise? = null

    init { ctx.addActivityEventListener(this) }

    override fun isDefaultSmsApp(): Boolean = RoleState.isDefaultSms(ctx)

    override fun requestDefaultSmsApp(promise: Promise) {
        if (RoleState.isDefaultSms(ctx)) return promise.resolve(true)
        val activity = ctx.currentActivity ?: return promise.reject("no_activity", "No foreground activity")
        val intent = if (Build.VERSION.SDK_INT >= 29) {
            ctx.getSystemService(RoleManager::class.java).createRequestRoleIntent(RoleManager.ROLE_SMS)
        } else {
            @Suppress("DEPRECATION")
            Intent(Telephony.Sms.Intents.ACTION_CHANGE_DEFAULT).putExtra(Telephony.Sms.Intents.EXTRA_PACKAGE_NAME, ctx.packageName)
        }
        pending = promise
        activity.startActivityForResult(intent, REQ_ROLE)
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode != REQ_ROLE) return
        val granted = RoleState.isDefaultSms(ctx)
        if (granted) SmartSmsJobService.startBackfill(ctx)
        pending?.resolve(granted)
        pending = null
        Events.emit(Events.Event(Events.ROLE_CHANGED))
    }

    override fun onNewIntent(intent: Intent) = Unit

    override fun openDefaultAppsSettings() = start(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))

    override fun openAppNotificationSettings() =
        start(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName))

    override fun openAppSettings() =
        start(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}")))

    override fun isAutofillEnabled(): Boolean =
        ctx.getSystemService(AutofillManager::class.java)?.hasEnabledAutofillServices() == true

    override fun openAutofillSettings() =
        start(Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE, Uri.parse("package:${ctx.packageName}")))

    override fun notificationsEnabled(): Boolean = NotificationManagerCompat.from(ctx).areNotificationsEnabled()

    override fun getSystemColors(): WritableMap {
        val out = Arguments.createMap()
        if (Build.VERSION.SDK_INT < 31) return out
        val res = ctx.resources
        for (group in listOf("accent1", "accent2", "accent3", "neutral1", "neutral2")) {
            for (shade in SHADES) {
                val name = "system_${group}_$shade"
                val id = res.getIdentifier(name, "color", "android")
                if (id != 0) out.putString(name, String.format("#%06X", 0xFFFFFF and ctx.getColor(id)))
            }
        }
        return out
    }

    override fun haptic(kind: String) {
        val view = ctx.currentActivity?.window?.decorView ?: return
        val constant = when {
            kind == "threshold" && Build.VERSION.SDK_INT >= 34 -> HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE
            kind == "threshold" -> HapticFeedbackConstants.CLOCK_TICK
            else -> HapticFeedbackConstants.LONG_PRESS
        }
        UiThreadUtil.runOnUiThread { view.performHapticFeedback(constant) }
    }

    override fun copyText(text: String) {
        ctx.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("Message", text))
    }

    private fun start(i: Intent) {
        val a = ctx.currentActivity
        if (a != null) a.startActivity(i) else ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    companion object {
        private const val REQ_ROLE = 4711
        private val SHADES = listOf(0, 10, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000)
    }
}
