package app.smartsms.core

import android.util.Log
import app.smartsms.BuildConfig

/** Logging wrapper: debug builds only, and never with message content. Release builds log nothing. */
object SecureLog {
    fun d(tag: String, msg: String) { if (BuildConfig.DEBUG) Log.d(tag, msg) }
    fun w(tag: String, msg: String, t: Throwable? = null) { if (BuildConfig.DEBUG) Log.w(tag, msg, t) }
    fun e(tag: String, msg: String, t: Throwable? = null) { if (BuildConfig.DEBUG) Log.e(tag, msg, t) }
}
