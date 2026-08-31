package me.sota411.capture

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptureReducerTest {
    @Test
    fun `auto target follows URLs in either the URL field or memo text`() {
        assertEquals(CaptureTarget.JOURNAL, CaptureDraft(text = "買い物メモ").resolvedTarget())
        assertEquals(
            CaptureTarget.KNOWLEDGE,
            CaptureDraft(url = "https://example.com/article").resolvedTarget(),
        )
        assertEquals(
            CaptureTarget.KNOWLEDGE,
            CaptureDraft(text = "あとで読む https://example.com/article").resolvedTarget(),
        )
        assertEquals(
            CaptureTarget.JOURNAL,
            CaptureDraft(
                text = "https://example.com/article",
                target = CaptureTarget.JOURNAL,
            ).resolvedTarget(),
        )
    }

    @Test
    fun `incoming share does not overwrite an existing draft without confirmation`() {
        val current = CaptureState(draft = CaptureDraft(text = "書きかけ"))
        val incoming = CaptureDraft(text = "共有された内容")

        val result = CaptureReducer.receiveShare(current, incoming)

        assertEquals("書きかけ", result.draft.text)
        assertEquals(incoming, result.pendingShare)
        assertTrue(result.shouldNavigateToCapture)
    }

    @Test
    fun `confirming replacement applies the pending share`() {
        val incoming = CaptureDraft(text = "共有された内容")
        val current = CaptureState(
            draft = CaptureDraft(text = "書きかけ"),
            pendingShare = incoming,
        )

        val result = CaptureReducer.confirmShareReplacement(current)

        assertEquals(incoming, result.draft)
        assertNull(result.pendingShare)
    }

    @Test
    fun `confirming replacement cannot discard an in-flight save`() {
        val incoming = CaptureDraft(text = "新しい共有")
        val current = CaptureState(
            draft = CaptureDraft(text = "保存中の下書き"),
            pendingShare = incoming,
            isSubmitting = true,
        )

        val result = CaptureReducer.confirmShareReplacement(current)

        assertEquals(current, result)
    }

    @Test
    fun `save is disabled until content exists and the bridge is ready`() {
        assertFalse(CaptureReducer.canSubmit(CaptureState(), bridgeReady = true))
        assertFalse(
            CaptureReducer.canSubmit(
                CaptureState(draft = CaptureDraft(text = "memo")),
                bridgeReady = false,
            ),
        )
        assertTrue(
            CaptureReducer.canSubmit(
                CaptureState(draft = CaptureDraft(text = "memo")),
                bridgeReady = true,
            ),
        )
        assertFalse(
            CaptureReducer.canSubmit(
                CaptureState(draft = CaptureDraft(text = "x".repeat(CaptureLimits.MAX_TEXT_LENGTH + 1))),
                bridgeReady = true,
            ),
        )
    }

    @Test
    fun `failure preserves the draft and success clears it`() {
        val submitting = CaptureState(
            draft = CaptureDraft(text = "失ってはいけない入力"),
            isSubmitting = true,
        )

        val failed = CaptureReducer.submitFailed(submitting, "保存できませんでした")
        assertEquals("失ってはいけない入力", failed.draft.text)
        assertEquals("保存できませんでした", failed.message)
        assertFalse(failed.isSubmitting)

        val succeeded = CaptureReducer.submitSucceeded(
            submitting,
            path = "04_knowledge/inbox/demo.md",
            source = "android",
        )
        assertEquals(CaptureDraft(), succeeded.draft)
        assertEquals("04_knowledge/inbox/demo.md", succeeded.savedPath)
        assertEquals("android", succeeded.savedSource)
        assertTrue(succeeded.message.contains("source: android"))
    }
}
