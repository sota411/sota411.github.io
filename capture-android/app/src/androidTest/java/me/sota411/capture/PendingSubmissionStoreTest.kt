package me.sota411.capture

import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PendingSubmissionStoreTest {
    @Test
    fun pendingDraftSurvivesStoreRecreationUntilExplicitlyCleared() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val store = PendingSubmissionStore(context, "capture_pending_submission_test")
        val draft = CaptureDraft(
            title = "Android共有",
            text = "保存結果を確認する",
            url = "https://example.com/article",
            target = CaptureTarget.KNOWLEDGE,
        )
        store.clear()

        assertTrue(store.save(draft))
        assertEquals(
            draft,
            PendingSubmissionStore(context, "capture_pending_submission_test").load(),
        )
        assertTrue(store.clear())
        assertNull(store.load())
    }
}
