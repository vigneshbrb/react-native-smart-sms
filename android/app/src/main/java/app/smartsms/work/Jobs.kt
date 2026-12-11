package app.smartsms.work

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.PersistableBundle
import app.smartsms.core.OtpCache
import app.smartsms.core.OtpExtractor
import app.smartsms.core.SecureLog
import app.smartsms.data.MetadataDb
import app.smartsms.data.SmsRepository
import app.smartsms.ml.Categorizer
import app.smartsms.rn.Events
import java.util.concurrent.Executors

/**
 * Background work via the platform JobScheduler (no WorkManager: avoids merged WAKE_LOCK,
 * FOREGROUND_SERVICE and network-state permissions). The system holds the wake lock for jobs.
 */
class SmartSmsJobService : JobService() {
    @Volatile private var stopped = false

    override fun onStartJob(params: JobParameters): Boolean {
        stopped = false
        executor.execute {
            try {
                when (params.jobId) {
                    JOB_BACKFILL -> backfill()
                    JOB_OTP_PURGE -> purge()
                    JOB_DND_WATCH -> if (!app.smartsms.sms.Dnd.isActive(this)) app.smartsms.sms.Dnd.store(this).endSession()
                }
            } catch (t: Throwable) {
                SecureLog.e("Jobs", "job ${params.jobId} failed", t)
            } finally {
                jobFinished(params, stopped && params.jobId == JOB_BACKFILL)
                // A content-trigger job fires once; re-arm it while auto-reply is on.
                if (params.jobId == JOB_DND_WATCH) runCatching { app.smartsms.sms.Dnd.sync(this, rearm = true) }
            }
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean { stopped = true; return params.jobId == JOB_BACKFILL }

    private fun purge() {
        OtpCache.shared.purge()
        MetadataDb.get(this).purgeOtps(System.currentTimeMillis() - OtpCache.TTL_MS)
    }

    /** Classify existing inbox messages in batches of [BATCH]; already-classified ones are skipped. */
    private fun backfill() {
        val repo = SmsRepository(this)
        val db = MetadataDb.get(this)
        val cat = Categorizer(this)
        val total = repo.inboxCount()
        var done = 0
        var after = 0L
        while (!stopped) {
            val batch = repo.allInbox(after, BATCH)
            if (batch.isEmpty()) break
            for (m in batch) {
                if (stopped) break
                if (!db.isMessageClassified(m.id)) cat.classifyAndStore(m.id, m.threadId, m.address, m.body, OtpExtractor.extract(m.body))
                after = m.id
                done++
            }
            Events.emit(Events.Event(Events.CLASSIFY_PROGRESS, progress = done, total = total))
            Events.emit(Events.Event(Events.MESSAGES_CHANGED))
        }
        if (!stopped) Events.emit(Events.Event(Events.CLASSIFY_PROGRESS, progress = total, total = total))
    }

    companion object {
        const val JOB_BACKFILL = 1
        const val JOB_OTP_PURGE = 2
        const val BATCH = 500
        const val JOB_DND_WATCH = 40
        private val executor = Executors.newSingleThreadExecutor()

        private fun info(ctx: Context, id: Int) = JobInfo.Builder(id, ComponentName(ctx, SmartSmsJobService::class.java))
            .setExtras(PersistableBundle())

        fun startBackfill(ctx: Context) {
            val js = ctx.getSystemService(JobScheduler::class.java)
            if (js.getPendingJob(JOB_BACKFILL) != null) return
            js.schedule(info(ctx, JOB_BACKFILL).setOverrideDeadline(1_000).build())
        }

        /** Runs when the system's Do Not Disturb state changes, even if the app process is gone. */
        fun watchDnd(ctx: Context, rearm: Boolean = false) {
            val js = ctx.getSystemService(JobScheduler::class.java)
            // Right after the job ran it may still be listed as pending, so [rearm] replaces it.
            if (!rearm && js.getPendingJob(JOB_DND_WATCH) != null) return
            js.schedule(info(ctx, JOB_DND_WATCH)
                .addTriggerContentUri(JobInfo.TriggerContentUri(android.provider.Settings.Global.getUriFor("zen_mode"), 0))
                .setTriggerContentUpdateDelay(500).setTriggerContentMaxDelay(2_000)
                .build())
        }

        fun schedulePurge(ctx: Context) {
            ctx.getSystemService(JobScheduler::class.java).schedule(
                info(ctx, JOB_OTP_PURGE).setMinimumLatency(OtpCache.TTL_MS + 5_000).setOverrideDeadline(OtpCache.TTL_MS + 60_000).build(),
            )
        }
    }
}
