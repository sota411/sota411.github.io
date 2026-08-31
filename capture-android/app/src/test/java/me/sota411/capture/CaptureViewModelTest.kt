package me.sota411.capture

import androidx.lifecycle.SavedStateHandle
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptureViewModelTest {
    @Test
    fun `oversized shared text is rejected before it reaches saved state`() {
        val savedState = SavedStateHandle()
        val viewModel = CaptureViewModel(savedState)

        viewModel.receiveShare(
            CaptureDraft(text = "x".repeat(CaptureLimits.MAX_TEXT_LENGTH + 1)),
        )

        assertEquals("", viewModel.state.value.draft.text)
        assertEquals("", savedState.get<String>("capture.text"))
        assertTrue(viewModel.state.value.message.contains("共有内容を取り込めませんでした"))
    }

    @Test
    fun `a second submit cannot unlock an in-flight request`() {
        val viewModel = CaptureViewModel(SavedStateHandle())
        viewModel.updateDraft(CaptureDraft(text = "保存対象"))

        assertTrue(viewModel.beginSubmit())
        assertFalse(viewModel.beginSubmit())
        assertTrue(viewModel.state.value.isSubmitting)
    }

    @Test
    fun `an uncertain persisted submission is restored without automatic resend`() {
        val viewModel = CaptureViewModel(SavedStateHandle())
        val draft = CaptureDraft(text = "保存結果が不明な下書き")

        viewModel.restoreUncertainSubmission(draft)

        assertEquals(draft, viewModel.state.value.draft)
        assertFalse(viewModel.state.value.isSubmitting)
        assertTrue(viewModel.state.value.message.contains("Memo画面"))
    }
}
