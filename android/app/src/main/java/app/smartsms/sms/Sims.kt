package app.smartsms.sms

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.telephony.ServiceState
import android.telephony.SmsManager
import android.telephony.SubscriptionInfo
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import app.smartsms.core.SimChoice

/**
 * The phone's active SIMs. Listing them needs READ_PHONE_STATE, which the default SMS role grants;
 * without it the list is empty and messages go out on the system default SIM as before.
 */
class Sims(private val context: Context) {
    data class Info(
        val subId: Int, val slot: Int, val name: String, val carrier: String, val number: String,
        val color: String, val status: SimChoice.Status,
    ) {
        fun toChoice() = SimChoice.Sim(subId, slot, status)
    }

    fun defaultSmsId(): Int = SmsManager.getDefaultSmsSubscriptionId()

    @SuppressLint("MissingPermission")
    fun active(): List<Info> {
        if (context.checkSelfPermission(Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) return emptyList()
        val subs = context.getSystemService(SubscriptionManager::class.java) ?: return emptyList()
        val list = runCatching { subs.activeSubscriptionInfoList }.getOrNull() ?: return emptyList()
        return list.sortedBy { it.simSlotIndex }.map { info(subs, it) }
    }

    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    private fun info(subs: SubscriptionManager, s: SubscriptionInfo): Info {
        // The default SMS app may read the SIM's own number; many Indian SIMs report none.
        val number = runCatching {
            if (Build.VERSION.SDK_INT >= 33) subs.getPhoneNumber(s.subscriptionId) else s.number
        }.getOrNull().orEmpty()
        return Info(
            s.subscriptionId, s.simSlotIndex, s.displayName?.toString().orEmpty(), s.carrierName?.toString().orEmpty(), number,
            String.format("#%06X", 0xFFFFFF and s.iconTint), status(s.subscriptionId),
        )
    }

    /** Anything the platform will not tell us counts as usable, so a send is never blocked on a guess. */
    @SuppressLint("MissingPermission")
    private fun status(subId: Int): SimChoice.Status {
        val tm = context.getSystemService(TelephonyManager::class.java)?.createForSubscriptionId(subId)
            ?: return SimChoice.Status.READY
        val state = runCatching { tm.serviceState?.state }.getOrNull()
        val data = runCatching { tm.dataNetworkType }.getOrDefault(TelephonyManager.NETWORK_TYPE_UNKNOWN)
        @Suppress("DEPRECATION")
        val capable = runCatching { tm.isSmsCapable }.getOrDefault(true)
        return SimChoice.status(
            inService = state == null || state == ServiceState.STATE_IN_SERVICE,
            dataRegistered = data != TelephonyManager.NETWORK_TYPE_UNKNOWN,
            airplaneMode = Settings.Global.getInt(context.contentResolver, Settings.Global.AIRPLANE_MODE_ON, 0) != 0,
            smsCapable = capable,
        )
    }

    /** The SmsManager for [subId], or the system default one for [SimChoice.NONE]. */
    @Suppress("DEPRECATION")
    fun smsManager(subId: Int): SmsManager = when {
        Build.VERSION.SDK_INT >= 31 -> context.getSystemService(SmsManager::class.java)
            .let { if (subId == SimChoice.NONE) it else it.createForSubscriptionId(subId) }
        subId == SimChoice.NONE -> SmsManager.getDefault()
        else -> SmsManager.getSmsManagerForSubscriptionId(subId)
    }
}
