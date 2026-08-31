package me.sota411.capture

import org.junit.Assert.assertEquals
import org.junit.Test

class WebNavigationPolicyTest {
    @Test
    fun `only the capture origin and Access authentication path stay in the WebView`() {
        assertEquals(
            NavigationDecision.INTERNAL,
            WebNavigationPolicy.decide("https://capture.sota411.me/memos?embed=1"),
        )
        assertEquals(
            NavigationDecision.INTERNAL,
            WebNavigationPolicy.decide(
                "https://sota411.cloudflareaccess.com/cdn-cgi/access/login/capture.sota411.me",
            ),
        )
        assertEquals(
            NavigationDecision.EXTERNAL,
            WebNavigationPolicy.decide("https://developer.android.com/"),
        )
        assertEquals(
            NavigationDecision.BLOCKED,
            WebNavigationPolicy.decide("http://capture.sota411.me/"),
        )
        assertEquals(
            NavigationDecision.BLOCKED,
            WebNavigationPolicy.decide("javascript:alert(1)"),
        )
    }

    @Test
    fun `unrelated Access paths do not inherit the authentication exception`() {
        assertEquals(
            NavigationDecision.EXTERNAL,
            WebNavigationPolicy.decide("https://sota411.cloudflareaccess.com/unrelated"),
        )
    }

    @Test
    fun `non-default ports never inherit trusted-host privileges`() {
        assertEquals(
            NavigationDecision.BLOCKED,
            WebNavigationPolicy.decide("https://capture.sota411.me:8443/share?embed=1"),
        )
        assertEquals(
            NavigationDecision.EXTERNAL,
            WebNavigationPolicy.decide(
                "https://sota411.cloudflareaccess.com:8443/cdn-cgi/access/login/capture.sota411.me",
            ),
        )
    }
}
