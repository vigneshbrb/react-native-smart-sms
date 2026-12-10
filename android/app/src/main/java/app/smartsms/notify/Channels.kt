package app.smartsms.notify

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.provider.Settings
import app.smartsms.R

object Channels {
    const val OTP = "otp"
    const val MESSAGES = "messages"
    const val SPAM = "spam"

    fun ensure(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java) ?: return
        val audio = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT).build()
        nm.createNotificationChannels(listOf(
            NotificationChannel(OTP, context.getString(R.string.channel_otp), NotificationManager.IMPORTANCE_HIGH).apply {
                description = context.getString(R.string.channel_otp_desc)
                lockscreenVisibility = android.app.Notification.VISIBILITY_PRIVATE
                setSound(Settings.System.DEFAULT_NOTIFICATION_URI, audio)
                enableVibration(true)
            },
            NotificationChannel(MESSAGES, context.getString(R.string.channel_messages), NotificationManager.IMPORTANCE_HIGH).apply {
                lockscreenVisibility = android.app.Notification.VISIBILITY_PRIVATE
                setSound(Settings.System.DEFAULT_NOTIFICATION_URI, audio)
            },
            NotificationChannel(SPAM, context.getString(R.string.channel_spam), NotificationManager.IMPORTANCE_MIN).apply {
                setSound(null, null); enableVibration(false); setShowBadge(false)
            },
        ))
    }
}
