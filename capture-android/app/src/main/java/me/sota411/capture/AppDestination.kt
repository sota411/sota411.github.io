package me.sota411.capture

enum class AppDestination(
    val route: String,
    val label: String,
    val glyph: String,
    val webPath: String?,
) {
    CAPTURE("capture", "Capture", "+", null),
    QUESTION("question", "質問", "?", "/self-understanding?embed=1"),
    MEMO("memo", "Memo", "□", "/memos?embed=1"),
    ANSWERS("answers", "回答", "✓", "/answers?embed=1"),
    STUDY("study", "学習", "学", "/study?embed=1"),
}
