import { describe, expect, it } from "vitest";
import type { MeteomaticsResponse } from "./schema";
import { normalizeMeteomaticsResponse } from "./normalize";

function rawResponse(): MeteomaticsResponse {
  return {
    version: "3.0",
    user: "some-hackathon-account-identifier",
    dateGenerated: "2026-11-14T09:00:00Z",
    status: "OK",
    data: [
      {
        parameter: "t_2m:C",
        coordinates: [
          {
            lat: -1.88,
            lon: 30.65,
            dates: [
              { date: "2026-11-14T09:00:00Z", value: 24.1 },
              { date: "2026-11-14T12:00:00Z", value: 22.2 },
            ],
          },
        ],
      },
      {
        parameter: "precip_3h:mm",
        coordinates: [
          {
            lat: -1.88,
            lon: 30.65,
            dates: [
              { date: "2026-11-14T09:00:00Z", value: 0 },
              { date: "2026-11-14T12:00:00Z", value: 0.26 },
            ],
          },
        ],
      },
    ],
  };
}

describe("normalizeMeteomaticsResponse", () => {
  it("never includes the raw account identifier (`user` field) anywhere in the output", () => {
    const result = normalizeMeteomaticsResponse(rawResponse(), "2026-11-14T09:05:00Z", "Kayonza, Rwanda");
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("some-hackathon-account-identifier");
    expect(result).not.toHaveProperty("user");
    expect(result).not.toHaveProperty("version");
  });

  it("computes a right-bounded precipitation window (value covers the 3h ENDING at the timestamp)", () => {
    const result = normalizeMeteomaticsResponse(rawResponse(), "2026-11-14T09:05:00Z", "Kayonza, Rwanda");
    const secondWindow = result.precipitation[1];
    expect(secondWindow.windowEndUtc).toBe("2026-11-14T12:00:00.000Z");
    expect(secondWindow.windowStartUtc).toBe("2026-11-14T09:00:00.000Z"); // end minus 3h, not equal to end
    expect(secondWindow.valueMm).toBe(0.26);
  });

  it("carries issuedAt (from the provider) and retrievedAt (our own fetch time) as distinct fields", () => {
    const result = normalizeMeteomaticsResponse(rawResponse(), "2026-11-14T09:05:00Z", "Kayonza, Rwanda");
    expect(result.issuedAtUtc).toBe("2026-11-14T09:00:00Z");
    expect(result.retrievedAtUtc).toBe("2026-11-14T09:05:00Z");
    expect(result.issuedAtUtc).not.toBe(result.retrievedAtUtc);
  });

  it("maps temperature points 1:1 with their real values", () => {
    const result = normalizeMeteomaticsResponse(rawResponse(), "2026-11-14T09:05:00Z", "Kayonza, Rwanda");
    expect(result.temperature).toHaveLength(2);
    expect(result.temperature[0].valueC).toBe(24.1);
  });
});
