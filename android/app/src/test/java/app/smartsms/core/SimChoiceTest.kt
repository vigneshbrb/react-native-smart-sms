package app.smartsms.core

import app.smartsms.core.SimChoice.NONE
import app.smartsms.core.SimChoice.Status.AIRPLANE_MODE
import app.smartsms.core.SimChoice.Status.NO_SERVICE
import app.smartsms.core.SimChoice.Status.NO_SMS
import app.smartsms.core.SimChoice.Status.READY
import org.junit.Assert.assertEquals
import org.junit.Test

class SimChoiceTest {
    private fun sim(id: Int, slot: Int, status: SimChoice.Status = READY) = SimChoice.Sim(id, slot, status)
    private val dual = listOf(sim(3, 0), sim(7, 1))
    private fun choose(sims: List<SimChoice.Sim> = dual, picked: Int = NONE, lastUsed: Int = NONE, default: Int = NONE) =
        SimChoice.choose(sims, picked, lastUsed, default)

    @Test fun systemDefaultForANewConversation() = assertEquals(SimChoice.Choice(7, 7), choose(default = 7))

    @Test fun lastUsedBeatsSystemDefault() = assertEquals(SimChoice.Choice(3, 3), choose(lastUsed = 3, default = 7))

    @Test fun pickOnScreenBeatsEverything() = assertEquals(SimChoice.Choice(7, 7), choose(picked = 7, lastUsed = 3, default = 3))

    @Test fun askEveryTimeFallsBackToTheFirstSlot() = assertEquals(SimChoice.Choice(3, 3), choose(sims = dual.reversed()))

    @Test fun removedSimIsIgnored() = assertEquals(SimChoice.Choice(7, 7), choose(lastUsed = 99, default = 7))

    @Test fun unavailablePreferredSwitchesToTheReadyOne() {
        val sims = listOf(sim(3, 0, NO_SERVICE), sim(7, 1))
        assertEquals(SimChoice.Choice(selected = 7, preferred = 3), choose(sims, lastUsed = 3, default = 7))
        assertEquals(SimChoice.Choice(selected = 7, preferred = 3), choose(sims, picked = 3))
    }

    @Test fun nothingReadyKeepsThePreferredSim() {
        val sims = listOf(sim(3, 0, AIRPLANE_MODE), sim(7, 1, NO_SMS))
        assertEquals(SimChoice.Choice(7, 7), choose(sims, default = 7))
    }

    @Test fun noSims() = assertEquals(SimChoice.Choice(NONE, NONE), choose(emptyList(), picked = 1))

    @Test fun retryUsesTheOriginalSimEvenWhenADifferentOneIsPreferred() {
        assertEquals(3, SimChoice.forRetry(listOf(3, 7), original = 3, fallback = 7))
        assertEquals(3, SimChoice.forRetry(emptyList(), original = 3, fallback = 7)) // SIM list unreadable
        assertEquals(7, SimChoice.forRetry(listOf(7), original = 3, fallback = 7)) // SIM removed
        assertEquals(7, SimChoice.forRetry(listOf(3, 7), original = NONE, fallback = 7))
    }

    @Test fun status() {
        assertEquals(READY, SimChoice.status(inService = true, dataRegistered = false, airplaneMode = false, smsCapable = true))
        assertEquals(READY, SimChoice.status(inService = false, dataRegistered = true, airplaneMode = false, smsCapable = true))
        assertEquals(READY, SimChoice.status(inService = false, dataRegistered = true, airplaneMode = true, smsCapable = true)) // Wi-Fi calling
        assertEquals(AIRPLANE_MODE, SimChoice.status(inService = false, dataRegistered = false, airplaneMode = true, smsCapable = true))
        assertEquals(NO_SERVICE, SimChoice.status(inService = false, dataRegistered = false, airplaneMode = false, smsCapable = true))
        assertEquals(NO_SMS, SimChoice.status(inService = true, dataRegistered = true, airplaneMode = false, smsCapable = false))
    }
}
