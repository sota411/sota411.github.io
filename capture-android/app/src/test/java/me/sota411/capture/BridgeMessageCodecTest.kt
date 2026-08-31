package me.sota411.capture

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BridgeMessageCodecTest {
    @Test
    fun `ready message accepts only protocol version one`() {
        assertEquals(BridgeIncoming.Ready, BridgeMessageCodec.decode("{\"v\":1,\"type\":\"ready\"}"))
        assertTrue(BridgeMessageCodec.decode("{\"v\":2,\"type\":\"ready\"}") is BridgeIncoming.Invalid)
    }

    @Test
    fun `capture result keeps the request correlation and server evidence`() {
        val decoded = BridgeMessageCodec.decode(
            """{"v":1,"type":"capture.result","requestId":"req-1","ok":true,"path":"04_knowledge/inbox/demo.md","source":"android","status":201,"message":""}""",
        )

        assertEquals(
            BridgeIncoming.CaptureResult(
                requestId = "req-1",
                ok = true,
                path = "04_knowledge/inbox/demo.md",
                source = "android",
                status = 201,
                message = "",
            ),
            decoded,
        )
    }

    @Test
    fun `submit payload never contains a route nonce`() {
        val encoded = BridgeMessageCodec.encodeSubmit(
            requestId = "req-2",
            draft = CaptureDraft(title = "title", text = "memo", url = "https://example.com"),
        )

        assertTrue(encoded.contains("\"type\":\"capture.submit\""))
        assertFalseWithMessage(encoded.contains("nonce"), encoded)
    }

    @Test
    fun `submit resolves the same automatic target shown by the native preview`() {
        val knowledge = BridgeMessageCodec.encodeSubmit(
            requestId = "req-knowledge",
            draft = CaptureDraft(text = "あとで読む https://example.com/article"),
        )
        val journal = BridgeMessageCodec.encodeSubmit(
            requestId = "req-journal",
            draft = CaptureDraft(text = "See https://"),
        )

        assertTrue(knowledge.contains("\"target\":\"knowledge\""))
        assertTrue(journal.contains("\"target\":\"journal\""))
    }

    @Test
    fun `auth required retains its request correlation`() {
        val decoded = BridgeMessageCodec.decode(
            """{"v":1,"type":"auth.required","requestId":"req-auth","message":"再認証してください"}""",
        )

        assertEquals(
            BridgeIncoming.AuthRequired(
                requestId = "req-auth",
                message = "再認証してください",
            ),
            decoded,
        )
    }

    private fun assertFalseWithMessage(value: Boolean, message: String) {
        assertTrue(message, !value)
    }
}
