package me.sota411.capture

import android.content.Context

class PendingSubmissionStore(
    context: Context,
    preferencesName: String = PREFERENCES_NAME,
) {
    private val preferences = context.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)

    fun save(draft: CaptureDraft): Boolean = preferences.edit()
        .putBoolean(KEY_PRESENT, true)
        .putString(KEY_TITLE, draft.title)
        .putString(KEY_TEXT, draft.text)
        .putString(KEY_URL, draft.url)
        .putString(KEY_TARGET, draft.target.wireValue)
        .commit()

    fun load(): CaptureDraft? {
        if (!preferences.getBoolean(KEY_PRESENT, false)) return null
        val targetValue = preferences.getString(KEY_TARGET, null)
            ?: error("保留中の保存先がありません")
        val target = CaptureTarget.entries.firstOrNull { it.wireValue == targetValue }
            ?: error("保留中の保存先が不正です")
        return CaptureDraft(
            title = preferences.getString(KEY_TITLE, "").orEmpty(),
            text = preferences.getString(KEY_TEXT, "").orEmpty(),
            url = preferences.getString(KEY_URL, "").orEmpty(),
            target = target,
        )
    }

    fun clear(): Boolean = preferences.edit().clear().commit()

    private companion object {
        const val PREFERENCES_NAME = "capture_pending_submission"
        const val KEY_PRESENT = "present"
        const val KEY_TITLE = "title"
        const val KEY_TEXT = "text"
        const val KEY_URL = "url"
        const val KEY_TARGET = "target"
    }
}
