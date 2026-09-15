package me.sota411.capture

object SharePayloadParser {
    private val httpUrl = Regex("""https?://[^\s<>"')\]]+""", RegexOption.IGNORE_CASE)
    private val whitespace = Regex("\\s+")

    fun parse(title: String?, subject: String?, text: String?): CaptureDraft {
        val rawText = text.orEmpty().trim()
        val match = httpUrl.find(rawText)
        val memo = if (match == null) {
            rawText
        } else {
            rawText.removeRange(match.range).replace(whitespace, " ").trim()
        }
        val resolvedTitle = title?.trim().takeUnless { it.isNullOrEmpty() }
            ?: subject?.trim().orEmpty()

        return CaptureDraft(
            title = resolvedTitle,
            text = memo,
            url = match?.value.orEmpty(),
            target = CaptureTarget.AUTO,
        )
    }

    fun boundedForValidation(value: CharSequence?, maxLength: Int): String? {
        value ?: return null
        val endIndex = minOf(value.length, maxLength + 1)
        return value.subSequence(0, endIndex).toString()
    }
}

object ShareIntentPolicy {
    fun shouldConsumeInitialShare(restored: Boolean): Boolean = !restored

    fun shouldReplaceTaskIntentAfterSave(action: String?): Boolean =
        action == "android.intent.action.SEND"
}
