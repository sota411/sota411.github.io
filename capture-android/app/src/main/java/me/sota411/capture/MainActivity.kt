package me.sota411.capture

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import me.sota411.capture.ui.theme.CaptureTheme

class MainActivity : ComponentActivity() {
    private val viewModel: CaptureViewModel by viewModels()
    private val pendingSubmissionStore by lazy {
        PendingSubmissionStore(applicationContext)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CaptureTheme {
                CaptureApp(viewModel)
            }
        }
        val restoredSubmission = if (savedInstanceState == null) {
            pendingSubmissionStore.load()
        } else {
            null
        }
        if (restoredSubmission != null) {
            viewModel.restoreUncertainSubmission(restoredSubmission)
            replaceConsumedShareTaskIntent()
        } else if (ShareIntentPolicy.shouldConsumeInitialShare(restored = savedInstanceState != null)) {
            consumeShareIntent(intent)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeShareIntent(intent)
    }

    fun replaceConsumedShareTaskIntent() {
        if (!ShareIntentPolicy.shouldReplaceTaskIntentAfterSave(intent.action)) return
        startActivity(
            Intent(this, MainActivity::class.java).apply {
                action = Intent.ACTION_MAIN
                addCategory(Intent.CATEGORY_LAUNCHER)
                addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            },
        )
    }

    fun prepareSubmission(draft: CaptureDraft): Boolean {
        val persisted = pendingSubmissionStore.save(draft)
        if (persisted) {
            replaceConsumedShareTaskIntent()
        }
        return persisted
    }

    fun completeSubmission(): Boolean = pendingSubmissionStore.clear()

    fun discardPendingSubmission(): Boolean = pendingSubmissionStore.clear()

    private fun consumeShareIntent(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND || intent.type != "text/plain") return

        val draft = SharePayloadParser.parse(
            title = SharePayloadParser.boundedForValidation(
                intent.getCharSequenceExtra(Intent.EXTRA_TITLE),
                CaptureLimits.MAX_TITLE_LENGTH,
            ),
            subject = SharePayloadParser.boundedForValidation(
                intent.getCharSequenceExtra(Intent.EXTRA_SUBJECT),
                CaptureLimits.MAX_TITLE_LENGTH,
            ),
            text = SharePayloadParser.boundedForValidation(
                intent.getCharSequenceExtra(Intent.EXTRA_TEXT),
                CaptureLimits.MAX_TEXT_LENGTH,
            ),
        )
        viewModel.receiveShare(draft)
    }
}
