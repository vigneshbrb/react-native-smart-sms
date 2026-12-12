package app.smartsms.core

/** Intents the smart-reply layer understands. Labels match the on-device intent model. */
enum class ReplyIntent {
    YES_NO_QUESTION, TIME_QUESTION, LOCATION_QUESTION, WELLBEING_QUESTION, GREETING, THANKS,
    APOLOGY, CONGRATS, CALL_REQUEST, ACK_NEEDED, OTHER;
    companion object {
        fun parse(v: String?): ReplyIntent? = entries.firstOrNull { it.name.equals(v, ignoreCase = true) }
    }
}

/** Keyword intent detector (always available) + curated reply templates. */
object SmartReplies {

    private val rules: List<Pair<ReplyIntent, Regex>> = listOf(
        ReplyIntent.CONGRATS to Regex("\\b(got (the|a) job|promoted|passed|engaged|got married|it'?s a (boy|girl)|cleared|won the|got selected|birthday)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.THANKS to Regex("\\b(thanks|thank you|thx|ty|grateful|appreciate it)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.APOLOGY to Regex("\\b(sorry|apologi[sz]e|my bad|forgive me)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.CALL_REQUEST to Regex("\\b(call me|give me a call|can you call|call back|ring me|pick up)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.TIME_QUESTION to Regex("\\b(what time|when (are|will|should|do|can)|how long|eta|by when)\\b.*\\?|\\bwhat time\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.LOCATION_QUESTION to Regex("\\b(where (are|r|is|should|do|will)|which place|location|address|reached)\\b.*\\?|\\bwhere are you\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.WELLBEING_QUESTION to Regex("\\b(how are you|how r u|how('?s| is) it going|how have you been|you ok|are you okay|all good)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.YES_NO_QUESTION to Regex("^\\s*(are|is|can|could|will|would|do|does|did|shall|should|have|has|want|wanna|r u|u)\\b.*\\?\\s*$|\\b(are|can|will|do) you\\b.*\\?", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)),
        ReplyIntent.GREETING to Regex("^\\s*(hi|hello|hey|hii+|good (morning|afternoon|evening|night)|namaste|vanakkam|yo)\\b", RegexOption.IGNORE_CASE),
        ReplyIntent.ACK_NEEDED to Regex("\\b(let me know|please confirm|ok\\?|okay\\?|noted\\?|on my way|omw|i'?m here|reached|leaving now|see you)\\b", RegexOption.IGNORE_CASE),
    )

    private val templates: Map<ReplyIntent, List<String>> = mapOf(
        ReplyIntent.YES_NO_QUESTION to listOf("Yes", "No", "Not sure yet"),
        ReplyIntent.TIME_QUESTION to listOf("In 10 minutes", "In an hour", "I'll let you know"),
        ReplyIntent.LOCATION_QUESTION to listOf("On my way", "Almost there", "I'll share my location"),
        ReplyIntent.WELLBEING_QUESTION to listOf("I'm good, you?", "All good!", "Doing well, thanks"),
        ReplyIntent.GREETING to listOf("Hi!", "Hey, what's up?", "Hello!"),
        ReplyIntent.THANKS to listOf("You're welcome!", "Anytime", "No problem"),
        ReplyIntent.APOLOGY to listOf("No worries", "It's okay", "Don't worry about it"),
        ReplyIntent.CONGRATS to listOf("Congratulations!", "That's great news!", "So happy for you!"),
        ReplyIntent.CALL_REQUEST to listOf("Calling you now", "Will call in a bit", "Can't talk now, text me"),
        ReplyIntent.ACK_NEEDED to listOf("Okay", "Sure", "Got it"),
        ReplyIntent.OTHER to emptyList(),
    )

    /** Keyword-based intent, or null if none matched. */
    fun detect(text: String): ReplyIntent? = rules.firstOrNull { it.second.containsMatchIn(text) }?.first

    fun repliesFor(intent: ReplyIntent): List<String> = templates[intent].orEmpty()

    /**
     * Final suggestions. [modelIntent] comes from the on-device model when present; the keyword
     * detector wins when it matches because it is precise. Max 3, deduplicated.
     */
    fun suggest(text: String, modelIntent: ReplyIntent? = null): List<String> {
        if (text.isBlank()) return emptyList()
        val intent = detect(text) ?: modelIntent ?: return emptyList()
        return repliesFor(intent).distinct().take(3)
    }

    /**
     * Generic replies for the notification when no intent matched, so a Personal message always offers
     * one-tap answers in the notification shade.
     */
    val defaults: List<String> = listOf("Okay", "Thanks!", "Talk to you later")

    /** [suggest], or [defaults] when nothing matched. For the notification only; the thread keeps [suggest]. */
    fun suggestOrDefault(text: String, modelIntent: ReplyIntent? = null): List<String> =
        suggest(text, modelIntent).ifEmpty { if (text.isBlank()) emptyList() else defaults }

    /** A typed reply is possible to any phone number that is not marked spam. Machine senders cannot receive SMS. */
    fun canReply(sender: String, category: Category?): Boolean =
        CategoryRules.isPhoneNumber(sender) && category != Category.SPAM

    /** Suggestions only for Personal threads from numeric senders (spec: no replies to machine senders). */
    fun eligible(sender: String, category: Category?): Boolean =
        CategoryRules.isPhoneNumber(sender) && (category == null || category == Category.PERSONAL)
}
