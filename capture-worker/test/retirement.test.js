import { describe, expect, it, vi } from "vitest";
import { runInNewContext } from "node:vm";
import { createHandler } from "../src/index.js";

const env = { CAREER_FEATURES_RETIRED: "true" };
const retiredRoutes = [
  ["POST", "/share"], ["POST", "/api/capture"],
  ["GET", "/api/captures"], ["GET", "/api/captures/detail"],
  ["POST", "/api/captures/status"],
  ["GET", "/api/self-understanding/questions"],
  ["POST", "/api/self-understanding/answers"],
  ["GET", "/api/self-understanding/insights"],
  ["POST", "/api/self-understanding/generation-jobs"],
  ["GET", "/api/self-understanding/generation-jobs/example"],
  ["GET", "/api/notifications/config"],
  ["POST", "/api/notifications/subscriptions"],
];

describe("career feature retirement", () => {
  it.each(retiredRoutes)("%s %s is gone without touching the vault", async (method, path) => {
    const dependencies = Object.fromEntries(
      ["writeCapture", "readVaultFile", "updateVaultFile", "listVaultFiles", "fetchUrlTitle"]
        .map((name) => [name, vi.fn(() => { throw new Error("Unexpected side effect"); })]),
    );
    const verifyAccessJwt = vi.fn().mockResolvedValue();
    const handler = createHandler({ ...dependencies, verifyAccessJwt });
    const response = await handler(new Request("https://capture.sota411.me" + path, { method }), env);
    expect(response.status).toBe(410);
    expect(verifyAccessJwt).toHaveBeenCalledOnce();
    for (const dependency of Object.values(dependencies)) expect(dependency).not.toHaveBeenCalled();
  });

  it("keeps authentication before retirement responses", async () => {
    const handler = createHandler();
    const response = await handler(new Request("https://capture.sota411.me/api/capture", { method: "POST" }), {
      ...env, TEAM_DOMAIN: "https://example.cloudflareaccess.com", POLICY_AUD: "test", ALLOWED_EMAIL: "test@example.com",
    });
    expect(response.status).toBe(403);
  });

  it("retains study and provides an explicit retirement page", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const study = await handler(new Request("https://capture.sota411.me/study"), env);
    expect(study.status).toBe(200);
    expect(await study.text()).toContain('id="study-deck-list"');
    for (const path of ["/", "/share?share_id=existing", "/memos", "/answers", "/self-understanding"]) {
      const response = await handler(new Request("https://capture.sota411.me" + path), env);
      expect(response.status).toBe(410);
      const html = await response.text();
      expect(html).toContain("終了しました");
      expect(html).toContain("保存されていません");
      expect(html).toContain('href="/study"');
    }
  });

  it("removes the share target while keeping the installed app identity", async () => {
    const handler = createHandler();
    const response = await handler(new Request("https://capture.sota411.me/manifest.webmanifest"), env);
    const manifest = await response.json();
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/study");
    expect(manifest.share_target).toBeUndefined();
  });

  it("does not register retired push or notification click handlers", async () => {
    const response = await createHandler()(new Request("https://capture.sota411.me/service-worker.js"), env);
    const events = [];
    runInNewContext(await response.text(), { self: { addEventListener: (name) => events.push(name) } });
    expect(events).toContain("fetch");
    expect(events).not.toContain("push");
    expect(events).not.toContain("notificationclick");
  });
});
