package me.sota411.capture

enum class CaptureTarget(val wireValue: String) {
    AUTO("auto"),
    JOURNAL("journal"),
    KNOWLEDGE("knowledge"),
}

object CaptureLimits {
    const val MAX_TITLE_LENGTH = 500
    const val MAX_TEXT_LENGTH = 20_000
    const val MAX_URL_LENGTH = 2_048
}

data class CaptureDraft(
    val title: String = "",
    val text: String = "",
    val url: String = "",
    val target: CaptureTarget = CaptureTarget.AUTO,
) {
    val hasContent: Boolean
        get() = text.isNotBlank() || url.isNotBlank()

    fun validationError(): String? = when {
        title.length > CaptureLimits.MAX_TITLE_LENGTH ->
            "Titleは${CaptureLimits.MAX_TITLE_LENGTH}文字以内で入力してください"
        text.length > CaptureLimits.MAX_TEXT_LENGTH ->
            "Memoは${CaptureLimits.MAX_TEXT_LENGTH}文字以内で入力してください"
        url.length > CaptureLimits.MAX_URL_LENGTH ->
            "URLは${CaptureLimits.MAX_URL_LENGTH}文字以内で入力してください"
        else -> null
    }

    fun resolvedTarget(): CaptureTarget = when (target) {
        CaptureTarget.JOURNAL -> CaptureTarget.JOURNAL
        CaptureTarget.KNOWLEDGE -> CaptureTarget.KNOWLEDGE
        CaptureTarget.AUTO -> if (url.isNotBlank() || HTTP_URL.containsMatchIn(text)) {
            CaptureTarget.KNOWLEDGE
        } else {
            CaptureTarget.JOURNAL
        }
    }

    private companion object {
        val HTTP_URL = Regex("""https?://[^\s<>"')\]]+""", RegexOption.IGNORE_CASE)
    }
}

enum class CaptureMessageKind {
    NONE,
    INFO,
    SUCCESS,
    WARNING,
    ERROR,
}

data class CaptureState(
    val draft: CaptureDraft = CaptureDraft(),
    val pendingShare: CaptureDraft? = null,
    val shouldNavigateToCapture: Boolean = false,
    val isSubmitting: Boolean = false,
    val message: String = "",
    val messageKind: CaptureMessageKind = CaptureMessageKind.NONE,
    val savedPath: String? = null,
    val savedSource: String? = null,
)

object CaptureReducer {
    fun receiveShare(state: CaptureState, incoming: CaptureDraft): CaptureState =
        if (state.draft.hasContent || state.draft.title.isNotBlank()) {
            state.copy(
                pendingShare = incoming,
                shouldNavigateToCapture = true,
            )
        } else {
            state.copy(
                draft = incoming,
                pendingShare = null,
                shouldNavigateToCapture = true,
                message = "共有内容を受け取りました",
                messageKind = CaptureMessageKind.INFO,
            )
        }

    fun confirmShareReplacement(state: CaptureState): CaptureState {
        if (state.isSubmitting) return state
        val pending = state.pendingShare ?: return state
        return state.copy(
            draft = pending,
            pendingShare = null,
            isSubmitting = false,
            message = "共有内容で下書きを置き換えました",
            messageKind = CaptureMessageKind.INFO,
            savedPath = null,
            savedSource = null,
        )
    }

    fun cancelShareReplacement(state: CaptureState): CaptureState =
        state.copy(pendingShare = null)

    fun consumeCaptureNavigation(state: CaptureState): CaptureState =
        state.copy(shouldNavigateToCapture = false)

    fun canSubmit(state: CaptureState, bridgeReady: Boolean): Boolean =
        state.draft.hasContent &&
            state.draft.validationError() == null &&
            bridgeReady &&
            !state.isSubmitting

    fun beginSubmit(state: CaptureState): CaptureState = state.copy(
        isSubmitting = true,
        message = "保存中...",
        messageKind = CaptureMessageKind.INFO,
        savedPath = null,
        savedSource = null,
    )

    fun submitFailed(state: CaptureState, message: String): CaptureState = state.copy(
        isSubmitting = false,
        message = message,
        messageKind = CaptureMessageKind.ERROR,
    )

    fun submitSucceeded(state: CaptureState, path: String, source: String): CaptureState = state.copy(
        draft = CaptureDraft(),
        isSubmitting = false,
        message = if (source == "android") {
            "保存しました: $path\nsource: android"
        } else {
            "保存しましたが、Android経由の記録を確認できませんでした: $path\nsource: ${source.ifBlank { "不明" }}"
        },
        messageKind = if (source == "android") {
            CaptureMessageKind.SUCCESS
        } else {
            CaptureMessageKind.WARNING
        },
        savedPath = path,
        savedSource = source,
    )
}
