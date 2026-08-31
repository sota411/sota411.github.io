package me.sota411.capture

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CaptureScreen(
    state: CaptureState,
    bridgeReady: Boolean,
    onDraftChange: (CaptureDraft) -> Unit,
    onClear: () -> Unit,
    onSubmit: () -> Unit,
    onConfirmShare: () -> Unit,
    onCancelShare: () -> Unit,
) {
    var detailsOpen by rememberSaveable { mutableStateOf(false) }
    val destination = remember(state.draft.target, state.draft.url, state.draft.text) {
        when (state.draft.resolvedTarget()) {
            CaptureTarget.KNOWLEDGE -> "knowledgeへ保存"
            CaptureTarget.JOURNAL,
            CaptureTarget.AUTO,
            -> "journalへ保存"
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .imePadding()
            .padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Spacer(Modifier.height(10.dp))
            Text(
                text = "Capture",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "思いつきやURLを、忘れる前に残します。",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 14.sp,
            )
        }

        item {
            OutlinedTextField(
                value = state.draft.text,
                onValueChange = { onDraftChange(state.draft.copy(text = it)) },
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("memo_field"),
                label = { Text("Memo") },
                placeholder = { Text("メモやURLを入力...") },
                minLines = 7,
                maxLines = 12,
                enabled = !state.isSubmitting,
            )
        }

        item {
            TextButton(
                onClick = { detailsOpen = !detailsOpen },
                modifier = Modifier.height(48.dp),
            ) {
                Text(if (detailsOpen) "詳細を閉じる" else "詳細（任意）")
            }
            AnimatedVisibility(visible = detailsOpen) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedTextField(
                        value = state.draft.title,
                        onValueChange = { onDraftChange(state.draft.copy(title = it)) },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Title") },
                        singleLine = true,
                        enabled = !state.isSubmitting,
                    )
                    OutlinedTextField(
                        value = state.draft.url,
                        onValueChange = { onDraftChange(state.draft.copy(url = it)) },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("URL") },
                        placeholder = { Text("https://example.com/article") },
                        singleLine = true,
                        enabled = !state.isSubmitting,
                    )
                }
            }
        }

        item {
            Text(
                text = "保存先",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                CaptureTarget.entries.forEach { target ->
                    FilterChip(
                        selected = state.draft.target == target,
                        onClick = { onDraftChange(state.draft.copy(target = target)) },
                        label = {
                            Text(
                                when (target) {
                                    CaptureTarget.AUTO -> "自動"
                                    CaptureTarget.JOURNAL -> "journal"
                                    CaptureTarget.KNOWLEDGE -> "knowledge"
                                },
                            )
                        },
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp),
                        enabled = !state.isSubmitting,
                    )
                }
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                ),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        text = destination,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = if (state.draft.target == CaptureTarget.AUTO) {
                            "URLの有無から保存先を自動判定します"
                        } else {
                            "指定した保存先を優先します"
                        },
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 13.sp,
                    )
                }
            }
        }

        if (state.isSubmitting) {
            item {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = MaterialTheme.colorScheme.primary,
                )
            }
        }

        if (state.message.isNotBlank()) {
            item {
                Text(
                    text = state.message,
                    color = messageColor(state.messageKind),
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("capture_status"),
                )
            }
        }

        item {
            HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
            ) {
                OutlinedButton(
                    onClick = onClear,
                    enabled = !state.isSubmitting && (state.draft.hasContent || state.draft.title.isNotBlank()),
                    modifier = Modifier
                        .weight(1f)
                        .height(52.dp)
                        .testTag("clear_button"),
                ) {
                    Text("消去")
                }
                Spacer(Modifier.width(12.dp))
                Button(
                    onClick = onSubmit,
                    enabled = CaptureReducer.canSubmit(state, bridgeReady),
                    modifier = Modifier
                        .weight(1.4f)
                        .height(52.dp)
                        .testTag("save_button"),
                ) {
                    Text(if (state.isSubmitting) "保存中..." else "保存")
                }
            }
            Spacer(Modifier.height(16.dp))
        }
    }

    if (state.pendingShare != null) {
        AlertDialog(
            onDismissRequest = onCancelShare,
            title = { Text("下書きを置き換えますか？") },
            text = { Text("現在の入力は保存されていません。共有された内容へ置き換える前に確認してください。") },
            confirmButton = {
                TextButton(
                    onClick = onConfirmShare,
                    enabled = !state.isSubmitting,
                    modifier = Modifier.height(48.dp),
                ) {
                    Text("置き換える")
                }
            },
            dismissButton = {
                TextButton(onClick = onCancelShare, modifier = Modifier.height(48.dp)) {
                    Text("キャンセル")
                }
            },
        )
    }
}

@Composable
private fun messageColor(kind: CaptureMessageKind): Color = when (kind) {
    CaptureMessageKind.ERROR -> MaterialTheme.colorScheme.error
    CaptureMessageKind.SUCCESS -> Color(0xFF3F7A54)
    CaptureMessageKind.WARNING -> Color(0xFF8A651F)
    else -> MaterialTheme.colorScheme.onSurfaceVariant
}
