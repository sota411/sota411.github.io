package me.sota411.capture

import org.junit.Assert.assertEquals
import org.junit.Test

class SharePayloadParserTest {
    @Test
    fun `URL and surrounding text are split into the matching fields`() {
        val result = SharePayloadParser.parse(
            title = null,
            subject = "Android Developers",
            text = "あとで読む https://developer.android.com/develop/ui/compose 重要",
        )

        assertEquals("Android Developers", result.title)
        assertEquals("https://developer.android.com/develop/ui/compose", result.url)
        assertEquals("あとで読む 重要", result.text)
        assertEquals(CaptureTarget.AUTO, result.target)
    }

    @Test
    fun `URL delimiters remain in the surrounding text`() {
        for ((prefix, suffix) in listOf("(" to ").", "[" to "]", "\"" to "\"", "'" to "'", "<" to ">")) {
            val result = SharePayloadParser.parse(
                title = null,
                subject = null,
                text = "読む ${prefix}https://example.com/article${suffix}",
            )

            assertEquals("https://example.com/article", result.url)
            assertEquals("読む $prefix$suffix", result.text)
        }
    }

    @Test
    fun `plain text remains a journal candidate`() {
        val result = SharePayloadParser.parse(
            title = "",
            subject = null,
            text = "移植のデモ構成を考える",
        )

        assertEquals("", result.url)
        assertEquals("移植のデモ構成を考える", result.text)
        assertEquals(CaptureTarget.AUTO, result.target)
    }

    @Test
    fun `only http and https are extracted as URLs`() {
        val result = SharePayloadParser.parse(
            title = null,
            subject = null,
            text = "javascript:alert(1)",
        )

        assertEquals("", result.url)
        assertEquals("javascript:alert(1)", result.text)
    }

    @Test
    fun `restored activity does not consume its original share intent again`() {
        assertEquals(true, ShareIntentPolicy.shouldConsumeInitialShare(restored = false))
        assertEquals(false, ShareIntentPolicy.shouldConsumeInitialShare(restored = true))
        assertEquals(
            true,
            ShareIntentPolicy.shouldReplaceTaskIntentAfterSave("android.intent.action.SEND"),
        )
        assertEquals(
            false,
            ShareIntentPolicy.shouldReplaceTaskIntentAfterSave("android.intent.action.MAIN"),
        )
    }

    @Test
    fun `oversized extras are bounded before parsing`() {
        val bounded = SharePayloadParser.boundedForValidation(
            value = "x".repeat(CaptureLimits.MAX_TEXT_LENGTH * 3),
            maxLength = CaptureLimits.MAX_TEXT_LENGTH,
        )

        assertEquals(CaptureLimits.MAX_TEXT_LENGTH + 1, bounded?.length)
    }
}
