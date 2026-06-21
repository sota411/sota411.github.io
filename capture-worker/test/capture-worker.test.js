import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { describe, expect, it, vi } from "vitest";
import {
  buildCapturePath,
  createHandler,
  fetchUrlTitleFromUrl,
  normalizeCapturePayload,
  resolveCaptureSource,
  verifyCloudflareAccessJwt,
  writeCaptureToGitHub,
} from "../src/index.js";

const BASE_ENV = {
  ALLOWED_ORIGIN: "https://capture.sota411.me",
  GITHUB_OWNER: "sota411",
  GITHUB_REPO: "vault",
  GITHUB_BRANCH: "main",
  GITHUB_AUTHOR_NAME: "sota411 capture",
  GITHUB_AUTHOR_EMAIL: "capture@sota411.me",
  ROUTE_CONTEXT_SECRET: "test-route-context-secret",
};

const ACCESS_ENV = {
  ...BASE_ENV,
  TEAM_DOMAIN: "https://sota411.cloudflareaccess.com",
  POLICY_AUD: "policy-aud",
  ALLOWED_EMAIL: "sota411@example.com",
};

async function accessToken({
  aud = ACCESS_ENV.POLICY_AUD,
  email = ACCESS_ENV.ALLOWED_EMAIL,
  issuer = ACCESS_ENV.TEAM_DOMAIN,
  kid = "test-key",
} = {}) {
  const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
  const publicJwk = await exportJWK(publicKey);
  const token = await new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256", kid })
    .setIssuer(issuer)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(privateKey);

  return {
    token,
    jwks: {
      keys: [{ ...publicJwk, kid, alg: "RS256", use: "sig" }],
    },
  };
}

function jsonRequest(path, body, headers = {}) {
  return new Request(`https://capture.sota411.me${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Origin": "https://capture.sota411.me",
      "X-Capture-Request": "1",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function shareRequest(body) {
  return new Request("https://capture.sota411.me/share", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Origin": "https://capture.sota411.me",
    },
    body: new URLSearchParams(body).toString(),
  });
}

function cookieValue(response, name = "capture_route_context") {
  const header = response.headers.get("set-cookie") || "";
  const match = header.match(new RegExp(`${name}=([^;]*)`));
  return match ? match[1] : "";
}

function nonceFromHtml(html) {
  const match = html.match(/name="route_nonce" value="([^"]+)"/);
  return match ? match[1] : "";
}

describe("normalizeCapturePayload", () => {
  it("requires an explicit target", () => {
    expect(() => normalizeCapturePayload({ text: "memo" })).toThrow("target is required");
  });

  it("accepts explicit target independent of URL presence", () => {
    expect(normalizeCapturePayload({ text: "memo https://example.com/a", target: "journal" })).toMatchObject({
      target: "journal",
      url: "https://example.com/a",
    });
    expect(normalizeCapturePayload({ text: "just memo", target: "knowledge" })).toMatchObject({
      target: "knowledge",
      url: "",
    });
  });

  it("requires text or URL content", () => {
    expect(() => normalizeCapturePayload({ text: "   ", target: "journal" })).toThrow("Text or URL is required");
    expect(() => normalizeCapturePayload({ title: "Title only", target: "knowledge" })).toThrow("Text or URL is required");
  });

  it("ignores source from the request body", () => {
    const capture = normalizeCapturePayload({
      text: "memo",
      target: "journal",
      source: "android",
    });

    expect(capture).not.toHaveProperty("source");
  });

  it("rejects unsupported URL schemes and invalid targets", () => {
    expect(() => normalizeCapturePayload({ text: "x", url: "javascript:alert(1)", target: "knowledge" })).toThrow(
      "url must use http or https",
    );
    expect(() => normalizeCapturePayload({ text: "x", target: "archive" })).toThrow("target is invalid");
  });
});

describe("verifyCloudflareAccessJwt", () => {
  it("accepts a valid Cloudflare Access JWT for the allowed email", async () => {
    const { token, jwks } = await accessToken();
    const fetchMock = vi.fn().mockResolvedValue(Response.json(jwks));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://sota411.cloudflareaccess.com/cdn-cgi/access/certs",
      expect.any(Object),
    );
    vi.unstubAllGlobals();
  });

  it("rejects a token with the wrong audience", async () => {
    const { token, jwks } = await accessToken({ aud: "wrong-audience" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(jwks)));

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).rejects.toMatchObject({
      status: 403,
      message: "Invalid Cloudflare Access token",
    });
    vi.unstubAllGlobals();
  });

  it("rejects a valid token for a different email", async () => {
    const { token, jwks } = await accessToken({ email: "other@example.com" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(jwks)));

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).rejects.toMatchObject({
      status: 403,
      message: "Email is not allowed",
    });
    vi.unstubAllGlobals();
  });
});

describe("writeCaptureToGitHub", () => {
  it("writes markdown content with GitHub Contents API and requires a 201 response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ commit: { sha: "abc123" } }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const sha = await writeCaptureToGitHub({
      env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
      path: "03_journal/inbox/2026/06/test.md",
      content: "hello vault",
    });

    expect(sha).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/sota411/vault/contents/03_journal/inbox/2026/06/test.md",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          "Authorization": "Bearer token-value",
          "X-GitHub-Api-Version": "2022-11-28",
        }),
      }),
    );
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(requestBody).toMatchObject({
      branch: "main",
      content: "aGVsbG8gdmF1bHQ=",
      message: "capture: add 03_journal/inbox/2026/06/test.md",
      author: {
        name: "sota411 capture",
        email: "capture@sota411.me",
      },
      committer: {
        name: "sota411 capture",
        email: "capture@sota411.me",
      },
    });
    vi.unstubAllGlobals();
  });

  it("maps GitHub path conflicts to a 409 CaptureError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message: "Already exists" }, { status: 409 })));

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 409,
      message: "Capture path already exists",
    });
    vi.unstubAllGlobals();
  });

  it("maps GitHub create validation conflicts to a 409 CaptureError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message: "\"sha\" wasn't supplied." }, { status: 422 })),
    );

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 409,
      message: "Capture path already exists",
    });
    vi.unstubAllGlobals();
  });

  it("maps other GitHub API failures to a 502 CaptureError", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message: "Bad credentials" }, { status: 401 })));

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 502,
      message: "GitHub write failed",
    });
    vi.unstubAllGlobals();
    errorSpy.mockRestore();
  });
});

describe("buildCapturePath", () => {
  it("creates short article filenames with Asia/Tokyo calendar parts", () => {
    const path = buildCapturePath(
      {
        target: "knowledge",
        url: "https://example.com/article?utm=tracking#section",
        sourceHost: "example.com",
        titleShort: "Example Article: Product Ideas With Very Long Tail",
      },
      new Date("2026-06-14T15:01:02.000Z"),
      "abc123ffff",
    );

    expect(path).toBe("04_knowledge/inbox/2026/06/2026-06-15_記事_example-article-product-ideas-wi_abc123.md");
    expect(path.split("/").at(-1).length).toBeLessThanOrEqual(64);
  });

  it("uses post and memo kinds", () => {
    expect(
      buildCapturePath(
        { target: "knowledge", url: "https://x.com/sota411/status/1", sourceHost: "x.com", titleShort: "X Post" },
        new Date("2026-06-14T15:01:02.000Z"),
        "abcdef1234",
      ),
    ).toBe("04_knowledge/inbox/2026/06/2026-06-15_投稿_x-post_abcdef.md");
    expect(
      buildCapturePath(
        { target: "journal", url: "", titleShort: "面接で聞くこと" },
        new Date("2026-06-14T15:01:02.000Z"),
        "abcdef1234",
      ),
    ).toBe("03_journal/inbox/2026/06/2026-06-15_メモ_面接で聞くこと_abcdef.md");
  });
});

describe("fetchUrlTitleFromUrl", () => {
  it("extracts and decodes an HTML title", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<!doctype html><title>Design &amp; Notes</title><main>body</main>", {
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );

    await expect(fetchUrlTitleFromUrl("https://example.com/article")).resolves.toBe("Design & Notes");
    vi.unstubAllGlobals();
  });

  it("skips direct SSRF targets", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const urls = [
      "http://localhost/a",
      "http://service.localhost/a",
      "http://127.0.0.1/a",
      "http://10.0.0.1/a",
      "http://172.16.0.1/a",
      "http://192.168.0.1/a",
      "http://169.254.0.1/a",
      "http://[::1]/a",
      "http://[::]/a",
      "http://[fe80::1]/a",
      "http://[fe90::1]/a",
      "http://[febf::1]/a",
      "http://[fc00::1]/a",
      "http://[::ffff:127.0.0.1]/a",
      "file:///etc/passwd",
    ];

    for (const url of urls) {
      await expect(fetchUrlTitleFromUrl(url)).resolves.toBe("");
    }
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("does not fetch a forbidden redirect target", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { Location: "http://[fe90::1]/private" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://example.com/redirect")).resolves.toBe("");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("follows up to three safe redirects", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/2" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/3" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/4" } }))
      .mockResolvedValueOnce(new Response("<title>Redirected Title</title>"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://a.example/1")).resolves.toBe("Redirected Title");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.unstubAllGlobals();
  });

  it("stops when a fourth redirect would be required", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/2" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/3" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/4" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/5" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://a.example/1")).resolves.toBe("");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.unstubAllGlobals();
  });
});

describe("createHandler PWA routes", () => {
  it("serves a manifest with a POST share target", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/manifest.webmanifest"), BASE_ENV);
    const manifest = await response.json();

    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    expect(manifest).toMatchObject({
      id: "/",
      name: "キャリアVault Capture",
      short_name: "Vault Capture",
      description: "Obsidian のキャリアVaultへメモとURLをすばやく保存するためのキャプチャ画面です。",
      start_url: "/",
      scope: "/",
      display: "standalone",
      share_target: {
        action: "/share",
        method: "POST",
        enctype: "application/x-www-form-urlencoded",
        params: { title: "title", text: "text", url: "url" },
      },
    });
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }),
        expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }),
      ]),
    );
  });

  it("serves installable PNG icons in 8-bit RGBA format", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const icon192 = await handler(new Request("https://capture.sota411.me/icons/icon-192.png"), BASE_ENV);
    const icon512 = await handler(new Request("https://capture.sota411.me/icons/icon-512.png"), BASE_ENV);

    for (const response of [icon192, icon512]) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(bytes.slice(0, 8)).toEqual(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(bytes[24]).toBe(8);
      expect(bytes[25]).toBe(6);
    }
  });

  it("serves the capture page with manifest and service worker registration", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/?title=Shared&url=https://example.com"), BASE_ENV);
    const html = await response.text();
    const csp = response.headers.get("content-security-policy");

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">');
    expect(html).toContain('name="route_nonce"');
    expect(html).toContain('id="install-diagnostics"');
    expect(html).toContain('id="install-app"');
    expect(html).toContain('<button id="install-app" class="install-button" type="button" aria-label="PWAとしてインストール" hidden>');
    expect(html).toContain("PWA状態を確認");
    expect(html).toContain("PWAとしてインストール");
    expect(html).toContain('<details id="metadata-panel" class="metadata-panel" open>');
    expect(html).toContain("<summary>詳細（任意）</summary>");
    expect(html).toContain('<fieldset class="target-control">');
    expect(html).toContain('<legend class="target-label">保存先</legend>');
    expect(html).toContain("navigator.serviceWorker.register");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toContain("worker-src 'self'");
  });

  it("serves non-sensitive PWA assets without Access JWT validation", async () => {
    const verifyAccessJwt = vi.fn().mockRejectedValue(new Error("Access should not be required"));
    const handler = createHandler({ verifyAccessJwt });
    const routes = [
      "/manifest.webmanifest",
      "/service-worker.js",
      "/assets/capture.css",
      "/assets/capture.js",
      "/favicon.svg",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
    ];

    for (const route of routes) {
      const response = await handler(new Request(`https://capture.sota411.me${route}`), BASE_ENV);
      expect(response.status).toBe(200);
    }
    expect(verifyAccessJwt).not.toHaveBeenCalled();
  });

  it("keeps the capture page protected by Cloudflare Access", async () => {
    const handler = createHandler();
    const response = await handler(new Request("https://capture.sota411.me/"), ACCESS_ENV);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe("Missing Cloudflare Access token");
  });

  it("serves an install prompt bridge in the page script", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await response.text();

    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('window.addEventListener("beforeinstallprompt"');
    expect(script).toContain('window.addEventListener("appinstalled"');
    expect(script).toContain("installButton.hidden = !installPrompt || isStandaloneDisplay();");
    expect(script).toContain("installPrompt = event;");
    expect(script).toContain("const choice = await promptEvent.prompt();");
    expect(script).toContain("collectInstallDiagnostics");
    expect(script).toContain("PWA診断");
    expect(script).not.toContain("Chrome のメニューから「ホーム画面に追加」→「インストール」を選んでください");
  });

  it("keeps the memo field as the primary flexible row", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();

    expect(css).toContain("grid-template-rows: auto minmax(220px, 1fr);");
    expect(css).toContain("grid-auto-rows: auto;");
    expect(css).toContain("grid-template-rows: auto minmax(180px, 1fr);");
    expect(css).toContain("overflow-y: auto;");
  });

  it("serves a service worker that rejects oversized share target payloads before storage", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/service-worker.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain("SHARE_MAX_TEXT_LENGTH = 1500");
    expect(script).toContain("share_error=too_large");
    expect(script.indexOf("share_error=too_large")).toBeLessThan(script.indexOf("await saveShare(record)"));
  });

  it("shows the oversized share error after service worker redirect", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/?share_error=too_large"), BASE_ENV);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("共有内容が長すぎます");
  });

  it("does not hide restored share cleanup failures in the page script", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain("共有一時データの削除に失敗しました");
    expect(script).toContain("await deleteShare(restoredShareId);");
    expect(script).toContain("tx.oncomplete = () => resolve();");
    expect(script).not.toContain("deleteShare(restoredShareId).catch(() => {})");
  });

  it("accepts POST /share and issues a signed route context", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createNonce: () => "nonce-123",
    });
    const response = await handler(
      shareRequest({ title: "Shared title", text: "Shared text", url: "https://example.com/a" }),
      BASE_ENV,
    );
    const html = await response.text();
    const cookie = response.headers.get("set-cookie");

    expect(response.status).toBe(200);
    expect(cookie).toContain("capture_route_context=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=600");
    expect(html).toContain("Shared title");
    expect(html).toContain("Shared text");
    expect(html).toContain("https://example.com/a");
    expect(nonceFromHtml(html)).toBe("nonce-123");
  });

  it("rejects oversized share payloads before capture submission", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });
    const response = await handler(shareRequest({ text: "x".repeat(1501) }), BASE_ENV);
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(html).toContain("共有内容が長すぎます");
    expect(writeCapture).not.toHaveBeenCalled();
  });
});

describe("createHandler capture flow", () => {
  it("writes captures synchronously even when execution context is provided", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const waitUntil = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Example Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "fixedid123",
    });

    const response = await handler(
      jsonRequest("/api/capture", {
        text: "memo",
        url: "https://example.com/post",
        target: "knowledge",
      }),
      BASE_ENV,
      { waitUntil },
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result).toEqual({
      ok: true,
      path: "04_knowledge/inbox/2026/06/2026-06-15_記事_example-post_fixedi.md",
      title: "Example Post",
      target: "knowledge",
      source: "web",
      commitSha: "commit-sha",
    });
    expect(result).not.toHaveProperty("queued");
    expect(waitUntil).not.toHaveBeenCalled();
    expect(writeCapture).toHaveBeenCalledWith({
      env: BASE_ENV,
      path: "04_knowledge/inbox/2026/06/2026-06-15_記事_example-post_fixedi.md",
      content: expect.stringContaining('source_url: "https://example.com/post"'),
    });
    const content = writeCapture.mock.calls[0][0].content;
    expect(content).toContain("type: capture");
    expect(content).toContain("target: knowledge");
    expect(content).toContain("status: inbox");
    expect(content).toContain('source: "web"');
    expect(content).toContain('source_host: "example.com"');
    expect(content).toContain('title: "Example Post"');
    expect(content).toContain('title_short: "example-post"');
    expect(content).toContain("# Example Post");
  });

  it("uses route context to save android source and clears the cookie after success", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Android Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "androidid",
      createNonce: () => "android-nonce",
    });
    const shareResponse = await handler(shareRequest({ url: "https://example.com/a" }), BASE_ENV);
    const routeCookie = cookieValue(shareResponse);

    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "",
          url: "https://example.com/a",
          target: "knowledge",
          routeNonce: "android-nonce",
          source: "web",
        },
        { Cookie: `capture_route_context=${routeCookie}` },
      ),
      BASE_ENV,
    );
    const result = await response.json();
    const content = writeCapture.mock.calls[0][0].content;

    expect(response.status).toBe(201);
    expect(result.source).toBe("android");
    expect(content).toContain('source: "android"');
    expect(response.headers.get("set-cookie")).toContain("capture_route_context=;");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("treats missing or mismatched route nonce as stale web context", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Stale Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "staleid",
      createNonce: () => "stale-nonce",
    });
    const shareResponse = await handler(shareRequest({ url: "https://example.com/a" }), BASE_ENV);
    const routeCookie = cookieValue(shareResponse);

    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "",
          url: "https://example.com/a",
          target: "knowledge",
          routeNonce: "other-nonce",
        },
        { Cookie: `capture_route_context=${routeCookie}` },
      ),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.source).toBe("web");
    expect(response.headers.get("set-cookie")).toContain("capture_route_context=;");
  });

  it("rejects tampered route context cookies without writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      now: () => new Date("2026-06-15T00:00:00.000Z"),
    });
    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "memo",
          target: "journal",
          routeNonce: "nonce",
        },
        { Cookie: "capture_route_context=tampered" },
      ),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.error).toBe("Invalid route context");
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("rejects missing and invalid targets before writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });

    const missing = await handler(jsonRequest("/api/capture", { text: "memo" }), BASE_ENV);
    const invalid = await handler(jsonRequest("/api/capture", { text: "memo", target: "later" }), BASE_ENV);

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("rejects empty captures before writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });

    const blank = await handler(jsonRequest("/api/capture", { text: "   ", target: "journal" }), BASE_ENV);
    const titleOnly = await handler(jsonRequest("/api/capture", { title: "Title only", target: "knowledge" }), BASE_ENV);

    expect(blank.status).toBe(400);
    expect(titleOnly.status).toBe(400);
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("falls back from URL title fetch to shared title, text, and source host", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue(""),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "fallback",
    });

    await handler(
      jsonRequest("/api/capture", {
        text: "",
        title: "Shared Title",
        url: "https://example.com/a",
        target: "knowledge",
      }),
      BASE_ENV,
    );
    await handler(
      jsonRequest("/api/capture", {
        text: "本文タイトル\nhttps://example.com/a",
        url: "https://example.com/a",
        target: "knowledge",
      }),
      BASE_ENV,
    );
    await handler(jsonRequest("/api/capture", { text: "", url: "https://example.com/a", target: "knowledge" }), BASE_ENV);

    expect(writeCapture.mock.calls[0][0].content).toContain('title: "Shared Title"');
    expect(writeCapture.mock.calls[1][0].content).toContain('title: "本文タイトル"');
    expect(writeCapture.mock.calls[2][0].content).toContain('title: "example.com"');
  });

  it("keeps ten sequential API-only captures within the local unit response-time target", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const fetchUrlTitle = vi.fn().mockResolvedValue("Measured Post");
    let id = 0;
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle,
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => `metric${String(id += 1).padStart(2, "0")}`,
    });
    const durations = [];

    for (let index = 0; index < 10; index += 1) {
      const startedAt = performance.now();
      const response = await handler(
        jsonRequest("/api/capture", {
          text: `memo ${index}`,
          url: `https://example.com/${index}`,
          target: "knowledge",
        }),
        BASE_ENV,
      );
      durations.push(performance.now() - startedAt);
      expect(response.status).toBe(201);
    }

    const averageMs = durations.reduce((sum, value) => sum + value, 0) / durations.length;
    const maxMs = Math.max(...durations);
    expect(writeCapture).toHaveBeenCalledTimes(10);
    expect(fetchUrlTitle).toHaveBeenCalledTimes(10);
    expect(averageMs).toBeLessThan(5000);
    expect(maxMs).toBeLessThan(10000);
  });
});

describe("resolveCaptureSource", () => {
  it("resolves web source without a route cookie", async () => {
    await expect(resolveCaptureSource(new Request("https://capture.sota411.me/"), BASE_ENV, "", new Date())).resolves.toEqual({
      source: "web",
      clearCookie: false,
    });
  });
});
