package me.sota411.capture

import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import me.sota411.capture.ui.theme.CaptureTheme
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test

class CaptureScreenTest {
    @get:Rule
    val composeRule = createComposeRule()

    @Test
    fun emptyDraftPreventsSaveAndKeepsActionsTouchSized() {
        composeRule.setContent {
            CaptureTheme {
                CaptureScreen(
                    state = CaptureState(),
                    bridgeReady = true,
                    onDraftChange = {},
                    onClear = {},
                    onSubmit = {},
                    onConfirmShare = {},
                    onCancelShare = {},
                )
            }
        }

        composeRule.onNodeWithTag("save_button")
            .assertIsNotEnabled()
            .assertHeightIsAtLeast(48.dp)
        composeRule.onNodeWithTag("clear_button").assertHeightIsAtLeast(48.dp)
    }

    @Test
    fun validDraftSubmitsAndShowsNearbyConstructiveFeedback() {
        var submitted = false
        composeRule.setContent {
            CaptureTheme {
                CaptureScreen(
                    state = CaptureState(
                        draft = CaptureDraft(text = "デモ用のメモ"),
                        message = "保存できませんでした。通信を確認して再試行してください",
                        messageKind = CaptureMessageKind.ERROR,
                    ),
                    bridgeReady = true,
                    onDraftChange = {},
                    onClear = {},
                    onSubmit = { submitted = true },
                    onConfirmShare = {},
                    onCancelShare = {},
                )
            }
        }

        composeRule.onNodeWithText("保存できませんでした。通信を確認して再試行してください")
            .assertIsDisplayed()
        composeRule.onNodeWithTag("save_button").assertIsEnabled().performClick()

        composeRule.runOnIdle { assertTrue(submitted) }
    }

    @Test
    fun pendingShareCannotReplaceDraftWhileSaveIsInFlight() {
        composeRule.setContent {
            CaptureTheme {
                CaptureScreen(
                    state = CaptureState(
                        draft = CaptureDraft(text = "保存中の下書き"),
                        pendingShare = CaptureDraft(text = "新しい共有"),
                        isSubmitting = true,
                    ),
                    bridgeReady = true,
                    onDraftChange = {},
                    onClear = {},
                    onSubmit = {},
                    onConfirmShare = {},
                    onCancelShare = {},
                )
            }
        }

        composeRule.onNodeWithText("置き換える").assertIsNotEnabled()
    }
}
