package me.sota411.capture

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class CaptureViewModel(
    private val savedStateHandle: SavedStateHandle,
) : ViewModel() {
    private val _state = MutableStateFlow(loadState())
    val state: StateFlow<CaptureState> = _state.asStateFlow()

    fun updateDraft(draft: CaptureDraft) {
        draft.validationError()?.let { message ->
            update(_state.value.copy(
                message = message,
                messageKind = CaptureMessageKind.ERROR,
            ))
            return
        }
        update(_state.value.copy(
            draft = draft,
            message = "",
            messageKind = CaptureMessageKind.NONE,
            savedPath = null,
            savedSource = null,
        ))
    }

    fun receiveShare(draft: CaptureDraft) {
        draft.validationError()?.let { message ->
            update(_state.value.copy(
                message = "共有内容を取り込めませんでした。$message",
                messageKind = CaptureMessageKind.ERROR,
            ))
            return
        }
        update(CaptureReducer.receiveShare(_state.value, draft))
    }

    fun confirmShareReplacement() {
        update(CaptureReducer.confirmShareReplacement(_state.value))
    }

    fun cancelShareReplacement() {
        update(CaptureReducer.cancelShareReplacement(_state.value))
    }

    fun consumeCaptureNavigation() {
        update(CaptureReducer.consumeCaptureNavigation(_state.value))
    }

    fun restoreUncertainSubmission(draft: CaptureDraft) {
        update(_state.value.copy(
            draft = draft,
            isSubmitting = false,
            message = "前回の保存結果を確認できませんでした。Memo画面で重複がないことを確認してから再試行してください",
            messageKind = CaptureMessageKind.WARNING,
            savedPath = null,
            savedSource = null,
        ))
    }

    fun clearDraft() {
        update(CaptureState(
            message = "入力を消去しました",
            messageKind = CaptureMessageKind.INFO,
        ))
    }

    fun beginSubmit(): Boolean {
        val current = _state.value
        if (current.isSubmitting || !current.draft.hasContent || current.draft.validationError() != null) {
            return false
        }
        update(CaptureReducer.beginSubmit(current))
        return true
    }

    fun submitFailed(message: String) {
        update(CaptureReducer.submitFailed(_state.value, message))
    }

    fun handleBridgeMessage(message: BridgeIncoming) {
        when (message) {
            BridgeIncoming.Ready -> Unit
            is BridgeIncoming.CaptureResult -> {
                if (message.ok && message.path.isNotBlank()) {
                    update(CaptureReducer.submitSucceeded(
                        _state.value,
                        path = message.path,
                        source = message.source,
                    ))
                } else {
                    val reason = message.message.ifBlank { "保存に失敗しました" }
                    submitFailed("$reason。入力内容を確認して再試行してください")
                }
            }
            is BridgeIncoming.AuthRequired -> submitFailed(
                "${message.message}。ログイン後にもう一度保存してください",
            )
            is BridgeIncoming.Invalid -> submitFailed(
                "Android連携でエラーが発生しました。アプリを開き直してください",
            )
        }
    }

    private fun loadState(): CaptureState {
        val target = savedStateHandle.get<String>(KEY_TARGET)
            ?.let { stored -> CaptureTarget.entries.firstOrNull { it.wireValue == stored } }
            ?: CaptureTarget.AUTO
        return CaptureState(
            draft = CaptureDraft(
                title = savedStateHandle[KEY_TITLE] ?: "",
                text = savedStateHandle[KEY_TEXT] ?: "",
                url = savedStateHandle[KEY_URL] ?: "",
                target = target,
            ),
        )
    }

    private fun update(state: CaptureState) {
        _state.value = state
        savedStateHandle[KEY_TITLE] = state.draft.title
        savedStateHandle[KEY_TEXT] = state.draft.text
        savedStateHandle[KEY_URL] = state.draft.url
        savedStateHandle[KEY_TARGET] = state.draft.target.wireValue
    }

    private companion object {
        const val KEY_TITLE = "capture.title"
        const val KEY_TEXT = "capture.text"
        const val KEY_URL = "capture.url"
        const val KEY_TARGET = "capture.target"
    }
}
