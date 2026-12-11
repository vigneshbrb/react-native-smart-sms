package app.smartsms.data

import app.smartsms.core.DndPolicy
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The settings JSON shared with the JS screen (org.json needs the Android runtime). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = android.app.Application::class)
class DndStoreTest {
    @Test fun configRoundTripsAndDefaultsMissingFields() {
        val c = DndPolicy.Config(
            enabled = true, autoReply = true, message = "Back \"soon\"", recipients = DndPolicy.Recipients.SELECTED,
            replyTo = listOf(DndPolicy.Pick("A", "9876543210")), replyAgainMinutes = 60, onlyAllowed = true,
            allowed = listOf(DndPolicy.Pick("", "9000000001")),
        )
        assertEquals(c, DndStore.decode(DndStore.encode(c)))
        assertEquals(DndPolicy.Config(), DndStore.decode("{}"))
    }
}
