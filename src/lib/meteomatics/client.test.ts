import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * These tests use obviously-fake, test-only credentials
 * ("test-fake-user" / "test-fake-password-123") to exercise our own
 * request-construction and error-handling logic. They never call the
 * real Meteomatics API - fetch is mocked throughout. This integration
 * has NOT been tested against a real Meteomatics account in this
 * environment (no credentials were requested or available) - see
 * research/10_risk_register.md.
 */
const FAKE_USERNAME = "test-fake-user";
const FAKE_PASSWORD = "test-fake-password-123";

function validResponseBody() {
  return {
    version: "3.0",
    user: FAKE_USERNAME,
    dateGenerated: "2026-11-14T00:00:00Z",
    status: "OK",
    data: [
      {
        parameter: "t_2m:C",
        coordinates: [{ lat: -1.88, lon: 30.65, dates: [{ date: "2026-11-14T00:00:00Z", value: 21.5 }] }],
      },
    ],
  };
}

describe("fetchMeteomatics - disabled by default", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("throws MeteomaticsDisabledError and never calls fetch when no env vars are set", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { fetchMeteomatics, MeteomaticsDisabledError } = await import("./client");

    await expect(
      fetchMeteomatics({ parameters: ["t_2m:C"], validDateTime: "2026-11-14T00:00:00Z", latitude: -1.88, longitude: 30.65 })
    ).rejects.toThrow(MeteomaticsDisabledError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stays disabled if ENABLED=true but credentials are missing (never partially configured)", async () => {
    vi.stubEnv("METEOMATICS_ENABLED", "true");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { fetchMeteomatics, MeteomaticsDisabledError } = await import("./client");

    await expect(
      fetchMeteomatics({ parameters: ["t_2m:C"], validDateTime: "2026-11-14T00:00:00Z", latitude: -1.88, longitude: 30.65 })
    ).rejects.toThrow(MeteomaticsDisabledError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("fetchMeteomatics - enabled with fake test credentials, fetch mocked", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.stubEnv("METEOMATICS_ENABLED", "true");
    vi.stubEnv("METEOMATICS_USERNAME", FAKE_USERNAME);
    vi.stubEnv("METEOMATICS_PASSWORD", FAKE_PASSWORD);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("refuses a parameter not on the explicit allow-list, without calling fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { fetchMeteomatics, MeteomaticsApiError } = await import("./client");

    await expect(
      fetchMeteomatics({
        parameters: ["wind_speed_10m:ms"], // not in METEOMATICS_ALLOWED_PARAMETERS
        validDateTime: "2026-11-14T00:00:00Z",
        latitude: -1.88,
        longitude: 30.65,
      })
    ).rejects.toThrow(MeteomaticsApiError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends Basic auth built from the configured credentials and parses a valid response", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validResponseBody()), { status: 200 })
    );
    const { fetchMeteomatics } = await import("./client");

    const result = await fetchMeteomatics({
      parameters: ["t_2m:C"],
      validDateTime: "2026-11-14T00:00:00Z",
      latitude: -1.88,
      longitude: 30.65,
    });

    expect(result.data[0].parameter).toBe("t_2m:C");
    const [, options] = fetchSpy.mock.calls[0];
    const expectedAuth = "Basic " + Buffer.from(`${FAKE_USERNAME}:${FAKE_PASSWORD}`).toString("base64");
    expect((options?.headers as Record<string, string>).Authorization).toBe(expectedAuth);
  });

  it("never includes the raw username or password in a thrown error message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 401 }));
    const { fetchMeteomatics, MeteomaticsApiError } = await import("./client");

    try {
      await fetchMeteomatics({
        parameters: ["t_2m:C"],
        validDateTime: "2026-11-14T00:00:00Z",
        latitude: -1.88,
        longitude: 30.65,
      });
      expect.unreachable("expected fetchMeteomatics to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(MeteomaticsApiError);
      const message = (err as Error).message;
      expect(message).not.toContain(FAKE_USERNAME);
      expect(message).not.toContain(FAKE_PASSWORD);
      expect(message).toMatch(/authentication failed/i);
    }
  });

  it("maps 429 to a clear rate-limit error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 429 }));
    const { fetchMeteomatics } = await import("./client");

    await expect(
      fetchMeteomatics({ parameters: ["t_2m:C"], validDateTime: "2026-11-14T00:00:01Z", latitude: -1.88, longitude: 30.65 })
    ).rejects.toThrow(/rate limit/i);
  });

  it("rejects a response that does not match the documented schema", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ unexpected: "shape" }), { status: 200 })
    );
    const { fetchMeteomatics, MeteomaticsApiError } = await import("./client");

    await expect(
      fetchMeteomatics({ parameters: ["t_2m:C"], validDateTime: "2026-11-14T00:00:02Z", latitude: -1.88, longitude: 30.65 })
    ).rejects.toThrow(MeteomaticsApiError);
  });

  it("caches a successful response so an identical request does not call fetch twice", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validResponseBody()), { status: 200 })
    );
    const { fetchMeteomatics } = await import("./client");
    const args = { parameters: ["t_2m:C"], validDateTime: "2026-11-14T00:00:03Z", latitude: -1.88, longitude: 30.65 };

    await fetchMeteomatics(args);
    await fetchMeteomatics(args);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
