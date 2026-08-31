package me.sota411.capture

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

sealed interface BridgeIncoming {
    data object Ready : BridgeIncoming

    data class CaptureResult(
        val requestId: String,
        val ok: Boolean,
        val path: String,
        val source: String,
        val status: Int,
        val message: String,
    ) : BridgeIncoming

    data class AuthRequired(
        val requestId: String,
        val message: String,
    ) : BridgeIncoming
    data class Invalid(val reason: String) : BridgeIncoming
}

object BridgeMessageCodec {
    private val json = Json { ignoreUnknownKeys = false }

    fun decode(raw: String): BridgeIncoming = runCatching {
        val root = json.parseToJsonElement(raw).jsonObject
        if (root.int("v") != 1) return BridgeIncoming.Invalid("未対応のbridge versionです")

        when (root.string("type")) {
            "ready" -> BridgeIncoming.Ready
            "capture.result" -> decodeCaptureResult(root)
            "auth.required" -> BridgeIncoming.AuthRequired(
                requestId = root.string("requestId"),
                message = root.optionalString("message").ifBlank { "ログインし直してください" },
            )
            else -> BridgeIncoming.Invalid("未対応のbridge messageです")
        }
    }.getOrElse { error ->
        BridgeIncoming.Invalid(error.message ?: "bridge messageを解析できません")
    }

    fun encodeSubmit(requestId: String, draft: CaptureDraft): String = buildJsonObject {
        put("v", 1)
        put("type", "capture.submit")
        put("requestId", requestId)
        put("payload", buildJsonObject {
            put("title", draft.title)
            put("text", draft.text)
            put("url", draft.url)
            put("target", draft.resolvedTarget().wireValue)
        })
    }.toString()

    private fun decodeCaptureResult(root: JsonObject): BridgeIncoming {
        val requestId = root.string("requestId")
        val ok = root["ok"]?.jsonPrimitive?.booleanOrNull
            ?: return BridgeIncoming.Invalid("capture.resultのokが不正です")
        return BridgeIncoming.CaptureResult(
            requestId = requestId,
            ok = ok,
            path = root.optionalString("path"),
            source = root.optionalString("source"),
            status = root["status"]?.jsonPrimitive?.intOrNull ?: 0,
            message = root.optionalString("message"),
        )
    }

    private fun JsonObject.string(key: String): String =
        this[key]?.jsonPrimitive?.contentOrNull?.takeIf { it.isNotBlank() }
            ?: error("$key がありません")

    private fun JsonObject.optionalString(key: String): String =
        this[key]?.jsonPrimitive?.contentOrNull.orEmpty()

    private fun JsonObject.int(key: String): Int? = this[key]?.jsonPrimitive?.intOrNull
}
