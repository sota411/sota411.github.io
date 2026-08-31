package me.sota411.capture

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebResourceErrorCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewFeature
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class WebSessionStatus {
    LOADING,
    AUTHENTICATING,
    READY,
    ERROR,
    UNSUPPORTED,
    CRASHED,
}

data class WebSessionState(
    val status: WebSessionStatus = WebSessionStatus.LOADING,
    val bridgeReady: Boolean = false,
    val message: String = "",
)

class CaptureWebSession(
    private val activity: Activity,
    private val onBridgeMessage: (BridgeIncoming) -> Unit,
    private val onRequestInterrupted: (String) -> Unit,
) {
    private val _state = MutableStateFlow(WebSessionState())
    val state: StateFlow<WebSessionState> = _state.asStateFlow()

    private val timeoutHandler = Handler(Looper.getMainLooper())
    private val _webView = MutableStateFlow(createWebView())
    val webView: StateFlow<WebView> = _webView.asStateFlow()

    private var replyProxy: JavaScriptReplyProxy? = null
    private var pendingRequestId: String? = null
    private var pendingTimeout: Runnable? = null
    private var requestedUrl: String? = null

    fun showDestination(destination: AppDestination) {
        val targetUrl = destination.webPath?.let { path ->
            "${WebNavigationPolicy.CAPTURE_ORIGIN}$path"
        } ?: "${WebNavigationPolicy.CAPTURE_ORIGIN}/share?embed=1"

        val view = _webView.value
        if (requestedUrl == targetUrl && view.url != null) return
        requestedUrl = targetUrl
        view.loadUrl(targetUrl)
    }

    fun submit(draft: CaptureDraft): Boolean {
        if (draft.validationError() != null) return false
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return false
        val proxy = replyProxy ?: return false
        if (!_state.value.bridgeReady || pendingRequestId != null) return false

        val requestId = UUID.randomUUID().toString()
        pendingRequestId = requestId
        return runCatching {
            proxy.postMessage(BridgeMessageCodec.encodeSubmit(requestId, draft))
            schedulePendingTimeout(requestId)
            true
        }.getOrElse {
            cancelPendingRequest()
            replyProxy = null
            false
        }
    }

    fun retry() {
        if (_state.value.status == WebSessionStatus.CRASHED) {
            recreateWebView()
            return
        }
        requestedUrl = null
        _webView.value.reload()
    }

    fun openCaptureInBrowser() {
        activity.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse(WebNavigationPolicy.CAPTURE_ORIGIN)),
        )
    }

    fun detach() {
        val view = _webView.value
        (view.parent as? ViewGroup)?.removeView(view)
    }

    fun destroy() {
        detach()
        replyProxy = null
        interruptPendingRequest(
            "画面の再作成で保存処理を中断しました。入力を確認して再試行してください",
        )
        val view = _webView.value
        view.stopLoading()
        view.destroy()
    }

    private fun schedulePendingTimeout(requestId: String) {
        val timeout = Runnable {
            if (pendingRequestId != requestId) return@Runnable
            cancelPendingRequest()
            replyProxy = null
            onRequestInterrupted(
                "保存結果を確認できませんでした。Memo画面で重複がないことを確認してから再試行してください",
            )
            requestedUrl = null
            _webView.value.reload()
        }
        pendingTimeout = timeout
        timeoutHandler.postDelayed(timeout, REQUEST_TIMEOUT_MS)
    }

    private fun cancelPendingRequest() {
        pendingTimeout?.let(timeoutHandler::removeCallbacks)
        pendingTimeout = null
        pendingRequestId = null
    }

    private fun interruptPendingRequest(message: String) {
        if (pendingRequestId == null) return
        cancelPendingRequest()
        onRequestInterrupted(message)
    }

    private fun recreateWebView() {
        val targetUrl = requestedUrl
            ?: "${WebNavigationPolicy.CAPTURE_ORIGIN}/share?embed=1"
        replyProxy = null
        cancelPendingRequest()
        requestedUrl = targetUrl
        val replacement = createWebView()
        _webView.value = replacement
        if (_state.value.status != WebSessionStatus.UNSUPPORTED) {
            _state.value = WebSessionState(
                status = WebSessionStatus.LOADING,
                message = "読み込み中...",
            )
        }
        replacement.loadUrl(targetUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView(): WebView {
        val view = WebView(activity)
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(view, false)
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            view.settings.safeBrowsingEnabled = true
        }
        view.webViewClient = captureWebViewClient()

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            addBridgeListener(view)
        } else {
            _state.value = WebSessionState(
                status = WebSessionStatus.UNSUPPORTED,
                message = "この端末のWebViewは安全なAndroid連携に対応していません。",
            )
        }

        return view
    }

    private fun addBridgeListener(view: WebView) {
        WebViewCompat.addWebMessageListener(
            view,
            BRIDGE_NAME,
            setOf(WebNavigationPolicy.CAPTURE_ORIGIN),
        ) { _, message, sourceOrigin, isMainFrame, proxy ->
            if (!isMainFrame || message.type != WebMessageCompat.TYPE_STRING) return@addWebMessageListener
            if (!WebNavigationPolicy.isCaptureOrigin(
                    sourceOrigin.scheme,
                    sourceOrigin.host,
                    sourceOrigin.port,
                )
            ) {
                return@addWebMessageListener
            }

            when (val incoming = BridgeMessageCodec.decode(message.data.orEmpty())) {
                BridgeIncoming.Ready -> {
                    replyProxy = proxy
                    cancelPendingRequest()
                    _state.value = WebSessionState(
                        status = WebSessionStatus.READY,
                        bridgeReady = true,
                    )
                    onBridgeMessage(incoming)
                }

                is BridgeIncoming.CaptureResult -> {
                    if (incoming.requestId != pendingRequestId) return@addWebMessageListener
                    cancelPendingRequest()
                    onBridgeMessage(incoming)
                }

                is BridgeIncoming.AuthRequired -> {
                    if (incoming.requestId != pendingRequestId) return@addWebMessageListener
                    cancelPendingRequest()
                    replyProxy = null
                    _state.value = WebSessionState(
                        status = WebSessionStatus.AUTHENTICATING,
                        message = incoming.message,
                    )
                    onBridgeMessage(incoming)
                    requestedUrl = null
                    view.loadUrl("${WebNavigationPolicy.CAPTURE_ORIGIN}/share?embed=1")
                }

                is BridgeIncoming.Invalid -> {
                    cancelPendingRequest()
                    onBridgeMessage(incoming)
                }
            }
        }
    }

    private fun captureWebViewClient(): WebViewClient = object : WebViewClientCompat() {
        override fun shouldOverrideUrlLoading(
            view: WebView,
            request: WebResourceRequest,
        ): Boolean {
            if (!request.isForMainFrame) return false
            return when (WebNavigationPolicy.decide(request.url.toString())) {
                NavigationDecision.INTERNAL -> false
                NavigationDecision.EXTERNAL -> {
                    activity.startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    true
                }
                NavigationDecision.BLOCKED -> true
            }
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            when (WebNavigationPolicy.decide(url)) {
                NavigationDecision.INTERNAL -> Unit
                NavigationDecision.EXTERNAL -> {
                    view.stopLoading()
                    interruptPendingRequest("保存処理が外部ページへの移動で中断されました")
                    activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    return
                }
                NavigationDecision.BLOCKED -> {
                    view.stopLoading()
                    interruptPendingRequest("安全でないページ遷移のため保存処理を中断しました")
                    _state.value = WebSessionState(
                        status = WebSessionStatus.ERROR,
                        message = "安全でないページ遷移をブロックしました。",
                    )
                    return
                }
            }
            if (_state.value.status == WebSessionStatus.UNSUPPORTED) return
            interruptPendingRequest("ページ移動のため保存処理を中断しました。もう一度保存してください")
            replyProxy = null
            val host = Uri.parse(url).host
            _state.value = WebSessionState(
                status = if (host.equals(WebNavigationPolicy.ACCESS_HOST, ignoreCase = true)) {
                    WebSessionStatus.AUTHENTICATING
                } else {
                    WebSessionStatus.LOADING
                },
                message = if (host.equals(WebNavigationPolicy.ACCESS_HOST, ignoreCase = true)) {
                    "Cloudflare Accessでログインしてください。"
                } else {
                    "読み込み中..."
                },
            )
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (_state.value.status == WebSessionStatus.UNSUPPORTED) return
            val uri = Uri.parse(url)
            if (uri.host.equals(WebNavigationPolicy.CAPTURE_HOST, ignoreCase = true) &&
                !uri.path.orEmpty().startsWith("/share")
            ) {
                _state.value = WebSessionState(status = WebSessionStatus.READY)
            }
        }

        override fun onReceivedError(
            view: WebView,
            request: WebResourceRequest,
            error: WebResourceErrorCompat,
        ) {
            if (!request.isForMainFrame) return
            replyProxy = null
            interruptPendingRequest(
                "通信エラーで保存処理を中断しました。入力を確認して再試行してください",
            )
            _state.value = WebSessionState(
                status = WebSessionStatus.ERROR,
                message = "ページを読み込めませんでした。通信を確認して再試行してください。",
            )
        }

        override fun onRenderProcessGone(
            view: WebView,
            detail: RenderProcessGoneDetail,
        ): Boolean {
            replyProxy = null
            interruptPendingRequest(
                "表示処理の停止で保存処理を中断しました。アプリを開き直してください",
            )
            (view.parent as? ViewGroup)?.removeView(view)
            view.destroy()
            _state.value = WebSessionState(
                status = WebSessionStatus.CRASHED,
                message = "表示処理が停止しました。アプリを開き直してください。",
            )
            return true
        }
    }

    private companion object {
        const val BRIDGE_NAME = "CaptureAndroid"
        const val REQUEST_TIMEOUT_MS = 45_000L
    }
}
