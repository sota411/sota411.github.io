package me.sota411.capture

import java.net.URI

enum class NavigationDecision {
    INTERNAL,
    EXTERNAL,
    BLOCKED,
}

object WebNavigationPolicy {
    const val CAPTURE_ORIGIN = "https://capture.sota411.me"
    const val CAPTURE_HOST = "capture.sota411.me"
    const val ACCESS_HOST = "sota411.cloudflareaccess.com"

    fun decide(rawUrl: String): NavigationDecision {
        if (rawUrl == "about:blank") return NavigationDecision.INTERNAL

        val uri = runCatching { URI(rawUrl) }.getOrNull() ?: return NavigationDecision.BLOCKED
        if (!uri.scheme.equals("https", ignoreCase = true)) return NavigationDecision.BLOCKED

        val host = uri.host?.lowercase() ?: return NavigationDecision.BLOCKED
        return when {
            isCaptureOrigin(uri.scheme, host, uri.port) -> NavigationDecision.INTERNAL
            host == CAPTURE_HOST -> NavigationDecision.BLOCKED
            host == ACCESS_HOST &&
                hasDefaultHttpsPort(uri.port) &&
                uri.path.orEmpty().startsWith("/cdn-cgi/access/") -> {
                NavigationDecision.INTERNAL
            }
            else -> NavigationDecision.EXTERNAL
        }
    }

    fun isCaptureOrigin(scheme: String?, host: String?, port: Int): Boolean =
        scheme.equals("https", ignoreCase = true) &&
            host.equals(CAPTURE_HOST, ignoreCase = true) &&
            hasDefaultHttpsPort(port)

    private fun hasDefaultHttpsPort(port: Int): Boolean = port == -1 || port == 443
}
