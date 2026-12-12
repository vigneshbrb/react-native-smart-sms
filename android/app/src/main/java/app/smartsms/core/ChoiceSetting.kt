package app.smartsms.core

/** A string setting with a fixed set of allowed values; anything missing or unknown reads as [default]. */
class ChoiceSetting(val key: String, val default: String, val allowed: Set<String>) {
    init {
        require(default in allowed) { "default must be allowed" }
    }

    fun read(stored: String?): String = stored?.takeIf { it in allowed } ?: default
}

/** What each swipe does. Values are shared with src/data/types.ts. */
object GestureChoices {
    private val INBOX = setOf("delete", "read", "move", "select", "none")

    val SWIPE_LEFT = ChoiceSetting("swipeLeft", "delete", INBOX)
    val SWIPE_RIGHT = ChoiceSetting("swipeRight", "read", INBOX)
    val BUBBLE_SWIPE_RIGHT = ChoiceSetting("bubbleSwipeRight", "reply", setOf("reply", "select", "none"))

    val ALL = listOf(SWIPE_LEFT, SWIPE_RIGHT, BUBBLE_SWIPE_RIGHT).associateBy { it.key }
}

/** Conversation text zoom (pinch in a thread). Values are shared with ZOOM_STEPS in src/util/zoom.ts. */
object ZoomChoices {
    val THREAD_ZOOM = ChoiceSetting("threadZoom", "1", setOf("0.8", "0.9", "1", "1.1", "1.25", "1.5", "1.75", "2"))
}
