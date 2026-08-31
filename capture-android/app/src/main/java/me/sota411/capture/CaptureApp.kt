package me.sota411.capture

import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController

@Composable
fun CaptureApp(viewModel: CaptureViewModel) {
    val activity = requireNotNull(LocalActivity.current) {
        "CaptureAppにはActivityが必要です"
    }
    val captureState by viewModel.state.collectAsStateWithLifecycle()
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val destination = AppDestination.entries.firstOrNull {
        it.route == backStackEntry?.destination?.route
    } ?: AppDestination.CAPTURE
    val webSession = remember(activity) {
        CaptureWebSession(
            activity = activity,
            onBridgeMessage = viewModel::handleBridgeMessage,
            onRequestInterrupted = viewModel::submitFailed,
        )
    }
    val webState by webSession.state.collectAsStateWithLifecycle()
    val webView by webSession.webView.collectAsStateWithLifecycle()

    DisposableEffect(webSession) {
        onDispose(webSession::destroy)
    }

    LaunchedEffect(captureState.shouldNavigateToCapture) {
        if (captureState.shouldNavigateToCapture) {
            navController.navigate(AppDestination.CAPTURE.route) {
                popUpTo(navController.graph.findStartDestination().id) {
                    saveState = true
                }
                launchSingleTop = true
                restoreState = true
            }
            viewModel.consumeCaptureNavigation()
        }
    }

    LaunchedEffect(captureState.savedPath) {
        if (captureState.savedPath != null) {
            (activity as? MainActivity)?.completeSubmission()
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                AppDestination.entries.forEach { item ->
                    NavigationBarItem(
                        selected = item == destination,
                        enabled = !captureState.isSubmitting,
                        onClick = {
                            navController.navigate(item.route) {
                                popUpTo(navController.graph.findStartDestination().id) {
                                    saveState = true
                                }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Text(item.glyph, fontSize = 18.sp) },
                        label = { Text(item.label) },
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            key(webView) {
                AndroidView(
                    factory = {
                        webView.apply {
                            (parent as? ViewGroup)?.removeView(this)
                        }
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            }

            NavHost(
                navController = navController,
                startDestination = AppDestination.CAPTURE.route,
                modifier = Modifier.fillMaxSize(),
            ) {
                AppDestination.entries.forEach { item ->
                    composable(item.route) {
                        DestinationContent(
                            destination = item,
                            captureState = captureState,
                            webState = webState,
                            webSession = webSession,
                            viewModel = viewModel,
                            mainActivity = activity as? MainActivity,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DestinationContent(
    destination: AppDestination,
    captureState: CaptureState,
    webState: WebSessionState,
    webSession: CaptureWebSession,
    viewModel: CaptureViewModel,
    mainActivity: MainActivity?,
) {
    LaunchedEffect(destination) {
        webSession.showDestination(destination)
    }

    Box(Modifier.fillMaxSize()) {
        if (destination == AppDestination.CAPTURE && webState.bridgeReady) {
            Surface(
                modifier = Modifier.fillMaxSize(),
                color = MaterialTheme.colorScheme.background,
            ) {
                CaptureScreen(
                    state = captureState,
                    bridgeReady = true,
                    onDraftChange = viewModel::updateDraft,
                    onClear = {
                        mainActivity?.apply {
                            discardPendingSubmission()
                            replaceConsumedShareTaskIntent()
                        }
                        viewModel.clearDraft()
                    },
                    onSubmit = {
                        if (viewModel.beginSubmit()) {
                            if (mainActivity == null || !mainActivity.prepareSubmission(captureState.draft)) {
                                viewModel.submitFailed(
                                    "下書きを端末へ保全できなかったため、保存を開始しませんでした",
                                )
                            } else if (!webSession.submit(captureState.draft)) {
                                mainActivity.discardPendingSubmission()
                                viewModel.submitFailed(
                                    "保存処理を開始できませんでした。ページを再読み込みして再試行してください",
                                )
                            }
                        }
                    },
                    onConfirmShare = {
                        mainActivity?.discardPendingSubmission()
                        viewModel.confirmShareReplacement()
                    },
                    onCancelShare = {
                        mainActivity?.replaceConsumedShareTaskIntent()
                        viewModel.cancelShareReplacement()
                    },
                )
            }
        }

        when (webState.status) {
            WebSessionStatus.LOADING -> LinearProgressIndicator(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.TopCenter),
            )

            WebSessionStatus.AUTHENTICATING -> Text(
                text = "Cloudflare Accessでログインしてください",
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.94f))
                    .padding(12.dp)
                    .align(Alignment.TopCenter),
            )

            WebSessionStatus.ERROR,
            WebSessionStatus.UNSUPPORTED,
            WebSessionStatus.CRASHED,
            -> SessionError(
                message = webState.message,
                onRetry = webSession::retry,
                onOpenBrowser = webSession::openCaptureInBrowser,
            )

            WebSessionStatus.READY -> Unit
        }
    }
}

@Composable
private fun SessionError(
    message: String,
    onRetry: () -> Unit,
    onOpenBrowser: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background,
    ) {
        Column(
            modifier = Modifier.padding(24.dp),
            horizontalAlignment = Alignment.Start,
        ) {
            Text("Captureを表示できません", style = MaterialTheme.typography.headlineSmall)
            Text(
                message,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(vertical = 16.dp),
            )
            Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) {
                Text("再試行")
            }
            Button(
                onClick = onOpenBrowser,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 8.dp),
            ) {
                Text("ブラウザーで開く")
            }
        }
    }
}
