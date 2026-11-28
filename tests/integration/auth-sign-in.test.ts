import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { aggregate } = vi.hoisted(() => ({
  aggregate: vi.fn(() => ({ toArray: async () => [] })),
}));

vi.mock("@/lib/db/mongodb", () => ({
  getAuthDb: () => ({ collection: () => ({ aggregate }) }),
}));

function signInRequest(origin: string) {
  return new NextRequest(`${origin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({
      email: "missing@example.com",
      password: "test-password",
      callbackURL: "/auth/post-signin-redirect",
    }),
  });
}

describe("deployed email sign-in", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MONGODB_URI", "mongodb://unused.example/propfusion");
    vi.stubEnv("BETTER_AUTH_SECRET", "local-test-key-h7Y!qF8zK$T2cG6m-2026");
    vi.stubEnv("BETTER_AUTH_SECRETS", undefined);
    vi.stubEnv("AUTH_SECRET", undefined);
    vi.stubEnv("BETTER_AUTH_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://old.propfusion.example");
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    vi.stubEnv("VERCEL_URL", undefined);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("uses the configured auth origin even when the public app URL is stale", async () => {
    const origin = "https://propfusion.example";
    vi.stubEnv("BETTER_AUTH_URL", origin);
    const { POST } = await import("@/app/api/auth/[...all]/route");

    const response = await POST(signInRequest(origin));

    expect(response.status).toBe(401);
    expect(aggregate).toHaveBeenCalled();
  });

  it("uses the current preview host when no auth URL is configured", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "propfusion.example");
    vi.stubEnv("VERCEL_URL", "propfusion-preview.vercel.app");
    const { POST } = await import("@/app/api/auth/[...all]/route");

    const response = await POST(signInRequest("https://propfusion-preview.vercel.app"));

    expect(response.status).toBe(401);
    expect(aggregate).toHaveBeenCalled();
  });

  it("reports an unavailable service when production has no signing secret", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", undefined);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST } = await import("@/app/api/auth/[...all]/route");

    const response = await POST(signInRequest("https://propfusion.example"));

    expect(response.status).toBe(503);
    expect(log).toHaveBeenCalledWith("[AUTH] Authentication unavailable:", "BETTER_AUTH_SECRET is missing");
    expect(aggregate).not.toHaveBeenCalled();
  });
});
