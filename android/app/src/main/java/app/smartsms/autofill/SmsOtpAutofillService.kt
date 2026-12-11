package app.smartsms.autofill

import android.app.PendingIntent
import android.app.assist.AssistStructure
import android.content.Intent
import android.os.Build
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.service.autofill.AutofillService
import android.service.autofill.Dataset
import android.service.autofill.Field
import android.service.autofill.FillCallback
import android.service.autofill.FillEventHistory
import android.service.autofill.FillRequest
import android.service.autofill.FillResponse
import android.service.autofill.InlinePresentation
import android.service.autofill.Presentations
import android.service.autofill.SaveCallback
import android.service.autofill.SaveRequest
import android.text.InputType
import android.view.View
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.widget.RemoteViews
import android.widget.inline.InlinePresentationSpec
import androidx.autofill.inline.UiVersions
import androidx.autofill.inline.v1.InlineSuggestionUi
import app.smartsms.R
import app.smartsms.core.OtpCache
import app.smartsms.data.MetadataDb
import app.smartsms.notify.OtpNotifier

/**
 * Opt-in Autofill provider. Offers only the latest unexpired OTP, only for OTP-like fields.
 * Inline suggestion (keyboard strip) on Android 11+, dropdown otherwise. Never saves data.
 */
class SmsOtpAutofillService : AutofillService() {

    override fun onFillRequest(request: FillRequest, cancel: CancellationSignal, callback: FillCallback) {
        val otp = latestOtp()
        val structure = request.fillContexts.lastOrNull()?.structure
        if (otp == null || structure == null) return callback.onSuccess(null)
        val fields = mutableListOf<AutofillId>()
        for (i in 0 until structure.windowNodeCount) collect(structure.getWindowNodeAt(i).rootViewNode, fields)
        if (fields.isEmpty()) return callback.onSuccess(null)

        val label = getString(R.string.autofill_otp_label, otp.code)
        val menu = RemoteViews(packageName, android.R.layout.simple_list_item_1).apply { setTextViewText(android.R.id.text1, label) }
        val inline = if (Build.VERSION.SDK_INT >= 30) {
            request.inlineSuggestionsRequest?.inlinePresentationSpecs?.firstOrNull()?.let { spec -> inlinePresentation(spec, otp.code) }
        } else null

        val ds = if (Build.VERSION.SDK_INT >= 33) {
            val p = Presentations.Builder().setMenuPresentation(menu).apply { inline?.let(::setInlinePresentation) }.build()
            Dataset.Builder(p).apply {
                fields.forEach { setField(it, Field.Builder().setValue(AutofillValue.forText(otp.code)).build()) }
            }.build()
        } else {
            @Suppress("DEPRECATION")
            Dataset.Builder().apply {
                fields.forEach { id ->
                    if (Build.VERSION.SDK_INT >= 30 && inline != null) setValue(id, AutofillValue.forText(otp.code), menu, inline)
                    else setValue(id, AutofillValue.forText(otp.code), menu)
                }
            }.build()
        }
        callback.onSuccess(FillResponse.Builder().addDataset(ds).build())
        dismissWhenUsed(otp.code)
    }

    /** The system reports a picked suggestion only through the fill history, so look a few times. */
    private fun dismissWhenUsed(code: String) {
        val app = applicationContext
        val handler = Handler(Looper.getMainLooper())
        for (delay in USED_CHECKS_MS) handler.postDelayed({
            runCatching {
                if (fillEventHistory?.events?.any { it.type == FillEventHistory.Event.TYPE_DATASET_SELECTED } == true) {
                    OtpNotifier.cancelCode(app, code)
                }
            }
        }, delay)
    }

    /**
     * In-memory cache first; if the process was killed after the SMS arrived (common on OEM
     * battery savers), fall back to the encrypted DB, which keeps OTPs for the same 10 minutes.
     */
    private fun latestOtp(): OtpCache.Entry? = OtpCache.shared.latest() ?: runCatching {
        MetadataDb.get(this).latestOtp(System.currentTimeMillis() - OtpCache.TTL_MS)?.also(OtpCache.shared::put)
    }.getOrNull()

    override fun onSaveRequest(request: SaveRequest, callback: SaveCallback) = callback.onSuccess()

    private fun inlinePresentation(spec: InlinePresentationSpec, code: String): InlinePresentation? {
        if (Build.VERSION.SDK_INT < 30) return null
        if (!UiVersions.getVersions(spec.style).contains(UiVersions.INLINE_UI_VERSION_1)) return null
        val attribution = PendingIntent.getActivity(this, 0, Intent(), PendingIntent.FLAG_IMMUTABLE)
        val slice = InlineSuggestionUi.newContentBuilder(attribution)
            .setTitle(code)
            .setContentDescription(getString(R.string.autofill_otp_label, code))
            .build().slice
        return InlinePresentation(slice, spec, false)
    }

    private fun collect(node: AssistStructure.ViewNode, out: MutableList<AutofillId>) {
        val id = node.autofillId
        if (id != null && node.autofillType == View.AUTOFILL_TYPE_TEXT && OtpFieldMatcher.isOtpField(
                hints = node.autofillHints?.toList().orEmpty(),
                htmlAutocomplete = node.htmlInfo?.attributes?.firstOrNull { it.first == "autocomplete" }?.second,
                idEntry = node.idEntry, hint = node.hint?.toString(),
                numeric = (node.inputType and InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_NUMBER,
                maxLength = node.maxTextLength,
            )) out += id
        for (i in 0 until node.childCount) collect(node.getChildAt(i), out)
    }

    private companion object {
        val USED_CHECKS_MS = longArrayOf(2_000, 5_000, 10_000, 30_000, 60_000)
    }
}
