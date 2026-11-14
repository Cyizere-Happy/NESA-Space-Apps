import { describe, expect, it } from "vitest";
import { getSource, getSources, SOURCE_REGISTRY } from "./registry";

describe("SOURCE_REGISTRY integrity", () => {
  it("has no duplicate ids", () => {
    const ids = SOURCE_REGISTRY.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every PRIMARY_VERIFIED entry has a well-formed https URL", () => {
    for (const s of SOURCE_REGISTRY.filter((e) => e.evidenceTier === "PRIMARY_VERIFIED")) {
      expect(s.url).not.toBeNull();
      expect(() => new URL(s.url as string)).not.toThrow();
      expect((s.url as string).startsWith("https://")).toBe(true);
    }
  });

  it("every SECONDARY_UNVERIFIED entry has no URL - never a fabricated citation link", () => {
    for (const s of SOURCE_REGISTRY.filter((e) => e.evidenceTier === "SECONDARY_UNVERIFIED")) {
      expect(s.url).toBeNull();
    }
  });

  it("every entry has a non-empty supportedClaim and relatedMetricOrRule", () => {
    for (const s of SOURCE_REGISTRY) {
      expect(s.supportedClaim.length).toBeGreaterThan(0);
      expect(s.relatedMetricOrRule.length).toBeGreaterThan(0);
    }
  });

  it("getSource/getSources resolve known ids and throw on unknown ones", () => {
    expect(getSource("nasa-power-daily-api")).toBeDefined();
    expect(getSources(["nasa-power-daily-api", "fao-crop-water-table14"])).toHaveLength(2);
    expect(() => getSources(["not-a-real-id"])).toThrow(/Unknown source id/);
  });
});
