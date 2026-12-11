package app.smartsms.otp

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class ClipboardOtpTest {
    private val ctx: Context = ApplicationProvider.getApplicationContext()
    private val cm get() = ctx.getSystemService(ClipboardManager::class.java)

    @Test fun copyMarksSensitive() {
        ClipboardOtp.copy(ctx, "845210", scheduleClear = false)
        val clip = cm.primaryClip!!
        assertEquals("845210", clip.getItemAt(0).text)
        assertTrue(clip.description.extras!!.getBoolean(ClipDescription.EXTRA_IS_SENSITIVE))
    }

    @Test fun clearsWhenStillOurs() {
        ClipboardOtp.copy(ctx, "845210", scheduleClear = false)
        assertTrue(ClipboardOtp.clearIfOurs(ctx, "845210"))
    }

    @Test fun leavesForeignClipAlone() {
        ClipboardOtp.copy(ctx, "845210", scheduleClear = false)
        cm.setPrimaryClip(ClipData.newPlainText("note", "user text"))
        assertFalse(ClipboardOtp.clearIfOurs(ctx, "845210"))
        assertEquals("user text", cm.primaryClip!!.getItemAt(0).text)
    }

    @Test fun leavesNewerOtpAlone() {
        ClipboardOtp.copy(ctx, "111111", scheduleClear = false)
        ClipboardOtp.copy(ctx, "222222", scheduleClear = false)
        assertFalse(ClipboardOtp.clearIfOurs(ctx, "111111"))
        assertEquals("222222", cm.primaryClip!!.getItemAt(0).text)
    }
}
