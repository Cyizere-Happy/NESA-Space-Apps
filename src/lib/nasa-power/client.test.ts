import { describe, expect, it } from "vitest";
import completeFixture from "./fixtures/power-sample-complete-2020-01.json";
import missingFixture from "./fixtures/power-sample-with-missing-2026-11.json";
import { powerResponseSchema } from "./schema";
import { toClimateSeriesResult } from "./client";

/**
 * Fixtures are real NASA POWER Daily API responses captured 2026-11-14
 * for Kayonza, Rwanda (-1.88, 30.65) - not invented. See
 * research/02_dataset_registry.md for the exact request and a cross-check
 * of these same values.
 */
describe("NASA POWER schema", () => {
  it("validates a real complete response", () => {
    const parsed = powerResponseSchema.safeParse(completeFixture);
    expect(parsed.success).toBe(true);
  });

  it("validates a real response containing the live fill sentinel (-999)", () => {
    const parsed = powerResponseSchema.safeParse(missingFixture);
    expect(parsed.success).toBe(true);
  });
});

describe("toClimateSeriesResult", () => {
  const args = { latitude: -1.88, longitude: 30.65, start: "20200101", end: "20200110" };

  it("maps real values with correct units and provenance, matching the live response exactly", () => {
    const parsed = powerResponseSchema.parse(completeFixture);
    const result = toClimateSeriesResult(parsed, args);

    expect(result.provenance.apiVersion).toBe("v2.10.3");
    expect(result.provenance.dataSources).toEqual(["MERRA2", "POWER"]);
    expect(result.provenance.timeStandard).toBe("LST");
    // Corrected 2026-11-14: POWER's native meteorological grid is 0.5 lat x 0.625 lon,
    // not a square 0.5x0.5 cell - see research/02_dataset_registry.md.
    expect(result.provenance.gridResolutionDeg).toEqual({ latDeg: 0.5, lonDeg: 0.625 });

    const jan1Precip = result.observations.find(
      (o) => o.parameter === "PRECTOTCORR" && o.date === "20200101"
    );
    expect(jan1Precip?.value).toBe(2.15);
    expect(jan1Precip?.units).toBe("mm/day");

    const jan1Temp = result.observations.find(
      (o) => o.parameter === "T2M" && o.date === "20200101"
    );
    expect(jan1Temp?.value).toBe(20.92);
    expect(jan1Temp?.units).toBe("C");
  });

  it("never fabricates data: no observation is missing a value for a day present in the response", () => {
    const parsed = powerResponseSchema.parse(completeFixture);
    const result = toClimateSeriesResult(parsed, args);
    // 4 parameters x 10 days = 40 observations, all with real, non-null values
    // in this complete-data fixture.
    expect(result.observations).toHaveLength(40);
    expect(result.observations.every((o) => o.value !== null)).toBe(true);
  });

  it("maps the real -999 fill sentinel to null, never to 0 or a fabricated value", () => {
    const parsed = powerResponseSchema.parse(missingFixture);
    const result = toClimateSeriesResult(parsed, {
      latitude: -1.88,
      longitude: 30.65,
      start: "20261101",
      end: "20261114",
    });

    const nov12Temp = result.observations.find(
      (o) => o.parameter === "T2M" && o.date === "20261112"
    );
    expect(nov12Temp?.value).toBeNull();

    const nov1Temp = result.observations.find(
      (o) => o.parameter === "T2M" && o.date === "20261101"
    );
    expect(nov1Temp?.value).toBe(21.28);

    // Real finding: POWER blends GEOSIT (near-real-time) with MERRA2
    // (reanalysis) depending on data recency - not a fixed single source.
    expect(result.provenance.dataSources).toEqual(["GEOSIT", "POWER"]);
  });

  it("is deterministic: same parsed input always produces the same observation values", () => {
    const parsed = powerResponseSchema.parse(completeFixture);
    const resultA = toClimateSeriesResult(parsed, args);
    const resultB = toClimateSeriesResult(parsed, args);
    const stripVolatile = (r: typeof resultA) => ({
      ...r,
      provenance: { ...r.provenance, retrievedAt: "" },
      observations: r.observations.map((o) => ({ ...o, retrievedAt: "" })),
    });
    expect(stripVolatile(resultA)).toEqual(stripVolatile(resultB));
  });
});
