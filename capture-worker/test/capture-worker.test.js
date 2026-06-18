import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { describe, expect, it, vi } from "vitest";
import {
  buildCapturePath,
  createHandler,
  fetchUrlTitleFromUrl,
  normalizeCapturePayload,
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

function request(path, body, headers = {}) {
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

describe("normalizeCapturePayload", () => {
  it("routes URL captures to knowledge inbox", () => {
    const capture = normalizeCapturePayload({
      text: "Read later https://example.com/a",
      source: "android",
    });

    expect(capture.target).toBe("knowledge");
    expect(capture.url).toBe("https://example.com/a");
    expect(capture.source).toBe("android");
  });

  it("routes text-only captures to journal inbox", () => {
    const capture = normalizeCapturePayload({
      text: "やりたいことを整理する",
      source: "web",
    });

    expect(capture.target).toBe("journal");
    expect(capture.url).toBe("");
  });

  it("rejects unsupported URL schemes", () => {
    expect(() => normalizeCapturePayload({ text: "x", url: "javascript:alert(1)" })).toThrow(
      "url must use http or https",
    );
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
  it("writes markdown content with GitHub Contents API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ commit: { sha: "abc123" } }));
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

  it("maps GitHub API failures to a 502 CaptureError", async () => {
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
  it("uses Asia/Tokyo calendar parts", () => {
    const path = buildCapturePath(
      { target: "knowledge" },
      new Date("2026-06-14T15:01:02.000Z"),
      "abc123",
    );

    expect(path).toBe("04_knowledge/inbox/2026/06/20260615-000102-abc123.md");
  });

  it("adds a URL title slug to knowledge capture filenames", () => {
    const path = buildCapturePath(
      { target: "knowledge", title: "Example Article: Product Ideas" },
      new Date("2026-06-14T15:01:02.000Z"),
      "abc123",
    );

    expect(path).toBe("04_knowledge/inbox/2026/06/20260615-000102-example-article-product-ideas-abc123.md");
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
});

describe("createHandler", () => {
  it("writes URL captures to GitHub with the generated path", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Example Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "fixedid",
    });

    const response = await handler(
      request("/api/capture", {
        text: "memo",
        url: "https://example.com/post",
        source: "web",
      }),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result).toEqual({
      ok: true,
      path: "04_knowledge/inbox/2026/06/20260615-090000-example-post-fixedid.md",
      title: "Example Post",
      commitSha: "commit-sha",
    });
    expect(writeCapture).toHaveBeenCalledWith({
      env: BASE_ENV,
      path: "04_knowledge/inbox/2026/06/20260615-090000-example-post-fixedid.md",
      content: expect.stringContaining("url: \"https://example.com/post\""),
    });
    expect(writeCapture.mock.calls[0][0].content).toContain("title: \"Example Post\"");
    expect(writeCapture.mock.calls[0][0].content).toContain("# Example Post");
  });

  it("queues GitHub writes with waitUntil when execution context is available", async () => {
    let resolveWrite;
    const writePromise = new Promise((resolve) => {
      resolveWrite = resolve;
    });
    const writeCapture = vi.fn().mockReturnValue(writePromise);
    const waitUntil = vi.fn();
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Queued Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "queuedid",
    });

    const response = await handler(
      request("/api/capture", {
        text: "memo https://example.com/post",
        source: "web",
      }),
      BASE_ENV,
      { waitUntil },
    );
    const result = await response.json();

    expect(response.status).toBe(202);
    expect(response.headers.get("Server-Timing")).toContain("total;dur=");
    expect(result).toEqual({
      ok: true,
      queued: true,
      target: "knowledge",
    });
    expect(waitUntil).toHaveBeenCalledTimes(1);

    resolveWrite("commit-sha");
    await waitUntil.mock.calls[0][0];
    expect(writeCapture).toHaveBeenCalledWith({
      env: BASE_ENV,
      path: "04_knowledge/inbox/2026/06/20260615-090000-queued-post-queuedid.md",
      content: expect.stringContaining("url: \"https://example.com/post\""),
    });
    expect(logSpy).toHaveBeenCalledWith(
      "capture write completed",
      expect.objectContaining({
        path: "04_knowledge/inbox/2026/06/20260615-090000-queued-post-queuedid.md",
        commitSha: "commit-sha",
        title: "Queued Post",
      }),
    );
    logSpy.mockRestore();
  });

  it("rejects POST requests from a different origin", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture: vi.fn(),
    });

    const response = await handler(
      request("/api/capture", { text: "memo" }, { Origin: "https://attacker.example" }),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(403);
    expect(result.error).toBe("Invalid origin");
  });

  it("rejects POST requests without the capture header", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture: vi.fn(),
    });

    const response = await handler(
      request("/api/capture", { text: "memo" }, { "X-Capture-Request": "" }),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(403);
    expect(result.error).toBe("Missing capture header");
  });

  it("rejects requests without Cloudflare Access JWT by default", async () => {
    const handler = createHandler({
      writeCapture: vi.fn(),
    });

    const response = await handler(new Request("https://capture.sota411.me/"), ACCESS_ENV);
    const result = await response.json();

    expect(response.status).toBe(403);
    expect(result.error).toBe("Missing Cloudflare Access token");
  });
});
