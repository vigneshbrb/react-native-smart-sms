package app.smartsms.core

/** Conversation categories. "All" is a view in the UI, not a category. */
enum class Category { PERSONAL, OTP, TRANSACTIONS, UPDATES, PROMOTIONS, SPAM;
    companion object {
        fun parse(v: String?): Category? = entries.firstOrNull { it.name.equals(v, ignoreCase = true) }
    }
}
