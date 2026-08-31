package me.sota411.capture

import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertSame
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class CaptureAppTest {
    @get:Rule
    val composeRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun webViewHostRemainsStableAcrossBottomNavigation() {
        val webView = composeRule.activity
            .findViewById<ViewGroup>(android.R.id.content)
            .findWebView()
        val initialParent = webView.parent

        composeRule.onNodeWithText("質問").performClick()
        composeRule.waitForIdle()

        assertSame(initialParent, webView.parent)
    }
}

private fun View.findWebView(): WebView {
    if (this is WebView) return this
    if (this is ViewGroup) {
        repeat(childCount) { index ->
            runCatching { return getChildAt(index).findWebView() }
        }
    }
    error("WebViewが見つかりません")
}
