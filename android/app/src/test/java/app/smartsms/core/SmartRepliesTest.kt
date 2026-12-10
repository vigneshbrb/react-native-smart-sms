package app.smartsms.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SmartRepliesTest {
    @Test fun dinnerQuestion() {
        val s = SmartReplies.suggest("Are you coming for dinner tonight?")
        assertEquals(3, s.size)
        assertTrue(s.contains("Yes"))
    }
    @Test fun thanks() = assertEquals(ReplyIntent.THANKS, SmartReplies.detect("Thanks a lot!"))
    @Test fun time() = assertEquals(ReplyIntent.TIME_QUESTION, SmartReplies.detect("What time should I come?"))
    @Test fun location() = assertEquals(ReplyIntent.LOCATION_QUESTION, SmartReplies.detect("Where are you?"))
    @Test fun modelIntentUsedWhenNoKeyword() =
        assertEquals(SmartReplies.repliesFor(ReplyIntent.CONGRATS), SmartReplies.suggest("guess what happened", ReplyIntent.CONGRATS))
    @Test fun nothingForUnknown() = assertTrue(SmartReplies.suggest("blue elephant").isEmpty())
    @Test fun maxThree() = assertTrue(SmartReplies.suggest("hi").size <= 3)
    @Test fun notEligibleForMachineSender() = assertFalse(SmartReplies.eligible("VM-ICICIB", null))
    @Test fun notEligibleForPromotions() = assertFalse(SmartReplies.eligible("+919876543210", Category.PROMOTIONS))
    @Test fun eligibleForPersonal() = assertTrue(SmartReplies.eligible("+919876543210", Category.PERSONAL))
}
