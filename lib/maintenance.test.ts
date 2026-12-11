import { afterEach, describe, expect, it, vi } from "vitest";
import { isMaintenanceExempt, isMaintenanceOn } from "./maintenance";

describe("isMaintenanceExempt", () => {
  it("keeps admin, sign-in and webhooks reachable", () => {
    for (const p of ["/adminopusgenai", "/api/admin/maintenance", "/login", "/auth/callback", "/mfa-challenge", "/api/webhooks/polar"]) {
      expect(isMaintenanceExempt(p), p).toBe(true);
    }
  });

  it("blocks public pages and APIs", () => {
    for (const p of ["/", "/generate", "/gallery", "/privacy", "/signup", "/api/generate", "/api/waitlist", "/login-anything"]) {
      expect(isMaintenanceExempt(p), p).toBe(false);
    }
  });
});

describe("isMaintenanceOn", () => {
  afterEach(() => vi.unstubAllGlobals());
  const respond = (body: unknown, status = 200) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("is on only for a stored boolean true", async () => {
    respond([{ value: true }]);
    expect(await isMaintenanceOn()).toBe(true);
    respond([{ value: false }]);
    expect(await isMaintenanceOn()).toBe(false);
    respond([]);
    expect(await isMaintenanceOn()).toBe(false);
  });

  it("fails open", async () => {
    respond({}, 500);
    expect(await isMaintenanceOn()).toBe(false);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await isMaintenanceOn()).toBe(false);
  });
});
