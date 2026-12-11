package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Test

class ChoiceSettingTest {
    @Test fun defaultsAreTodaysGestures() {
        assertEquals(
            mapOf("swipeLeft" to "delete", "swipeRight" to "read", "bubbleSwipeRight" to "reply"),
            GestureChoices.ALL.mapValues { it.value.read(null) },
        )
    }

    @Test fun readsAllowedValuesAndFallsBackOnUnknownOnes() {
        assertEquals("move", GestureChoices.SWIPE_LEFT.read("move"))
        assertEquals("none", GestureChoices.BUBBLE_SWIPE_RIGHT.read("none"))
        assertEquals("delete", GestureChoices.SWIPE_LEFT.read("archive"))
        assertEquals("reply", GestureChoices.BUBBLE_SWIPE_RIGHT.read("delete")) // not offered on bubbles
    }

    @Test(expected = IllegalArgumentException::class)
    fun defaultMustBeAllowed() {
        ChoiceSetting("k", "x", setOf("y"))
    }
}
