package app.smartsms.rn

import java.util.concurrent.CopyOnWriteArraySet

/** In-process event bus from native receivers/workers to the JS bridge (if alive). */
object Events {
    data class Event(val type: String, val threadId: Long = -1, val progress: Int = 0, val total: Int = 0)
    private val listeners = CopyOnWriteArraySet<(Event) -> Unit>()
    fun add(l: (Event) -> Unit) = listeners.add(l)
    fun remove(l: (Event) -> Unit) = listeners.remove(l)
    fun emit(e: Event) = listeners.forEach { runCatching { it(e) } }

    const val MESSAGES_CHANGED = "messagesChanged"
    const val CLASSIFY_PROGRESS = "classifyProgress"
    const val ROLE_CHANGED = "roleChanged"
}
