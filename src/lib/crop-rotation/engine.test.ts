import { describe, expect, it } from "vitest";
import type { SeasonalAggregate } from "../climate-metrics/types";
import type { SeasonWindow } from "../seasons/types";
import type { FarmerInputs } from "./types";
import { buildCropRecommendations, type ClimateEvidenceBundle } from "./engine";

const testWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2024-09-01",
  endDate: "2025-02-28",
  definitionSource: "Test fixture window, not a real NISR season definition.",
  isStatisticalReportingPeriod: true,
};

function complete(metricId: "precipTotalMm" | "meanTempC" | "longestDrySpellDays", value: number, thresholdUsed?: number): SeasonalAggregate {
  return { status: "COMPLETE", metricId, seasonWindow: testWindow, value, validDays: 181, expectedDays: 181, thresholdUsed };
}

function incomplete(metricId: "precipTotalMm" | "meanTempC", partialSum: number): SeasonalAggregate {
  return { status: "INCOMPLETE", metricId, seasonWindow: testWindow, partialSum, validDays: 72, expectedDays: 181, completenessRatio: 72 / 181 };
}

const noHistoryFarmer: FarmerInputs = {
  cropHistory: [],
  priority: "balance",
  hasIrrigationAccess: false,
  soil: { texture: "unknown", drainage: "unknown" },
};

function bundle(precipMm: number, tempC: number, drySpellDays: number): ClimateEvidenceBundle {
  const precip = complete("precipTotalMm", precipMm);
  const temp = complete("meanTempC", tempC);
  return {
    precipTotalMm: precip,
    meanTempC: temp,
    longestDrySpellDays: complete("longestDrySpellDays", drySpellDays, 1),
    baselinePrecipTotalMm: precip,
    baselineMeanTempC: temp,
    scenarioTag: "OBSERVED",
  };
}

describe("buildCropRecommendations - structural guarantees", () => {
  it("returns all 7 catalog crops, sorted descending by total score", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    expect(results).toHaveLength(7);
    expect(results.map((r) => r.cropId).sort()).toEqual(["beans", "maize", "peanut", "potato", "rice", "soybean", "sorghum"].sort());
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].totalPoints).toBeGreaterThanOrEqual(results[i].totalPoints);
    }
  });

  it("never fabricates a water-adequacy verdict, yield prediction, or unexplained score", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    for (const r of results) {
      expect(r).not.toHaveProperty("waterAdequacy");
      expect(r).not.toHaveProperty("yieldPrediction");
      expect(r).not.toHaveProperty("suitabilityPercent");
      // Every point value must trace to a disclosed factor with its own explanation.
      for (const f of r.factors) {
        expect(f.explanation.length).toBeGreaterThan(0);
        expect(typeof f.points).toBe("number");
        expect(typeof f.maxPoints).toBe("number");
      }
    }
  });

  it("exactly one crop (or a tied set) is flagged isTopRecommendation, and it is the highest score", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    const top = results.filter((r) => r.isTopRecommendation);
    expect(top.length).toBeGreaterThanOrEqual(1);
    const maxScore = Math.max(...results.map((r) => r.totalPoints));
    for (const t of top) expect(t.totalPoints).toBe(maxScore);
    for (const r of results.filter((r) => !r.isTopRecommendation)) expect(r.totalPoints).toBeLessThan(maxScore);
  });

  it("is deterministic", () => {
    const a = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    const b = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    expect(a).toEqual(b);
  });
});

describe("Climate-fit factor - genuinely driven by the rainfall value, scaled and explained", () => {
  it("awards full climate-fit points when rainfall is within a crop's FAO range", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer); // 650 is within maize's 500-800
    const maize = results.find((r) => r.cropId === "maize")!;
    const climateFactor = maize.factors.find((f) => f.label.includes("Climate fit"))!;
    expect(climateFactor.points).toBe(4);
  });

  it("scales climate-fit points down proportionally when rainfall is below range", () => {
    const results = buildCropRecommendations(bundle(400, 21, 2), noHistoryFarmer); // below maize's 500mm min
    const maize = results.find((r) => r.cropId === "maize")!;
    const climateFactor = maize.factors.find((f) => f.label.includes("Climate fit"))!;
    expect(climateFactor.points).toBeCloseTo(4 * (400 / 500), 1);
    expect(climateFactor.points).toBeLessThan(4);
  });

  it("gives irrigated farmers a higher climate-fit score than non-irrigated farmers for the same rainfall shortfall, with the assumption disclosed", () => {
    const noIrrigation = buildCropRecommendations(bundle(400, 21, 2), { ...noHistoryFarmer, hasIrrigationAccess: false }).find((r) => r.cropId === "maize")!;
    const withIrrigation = buildCropRecommendations(bundle(400, 21, 2), { ...noHistoryFarmer, hasIrrigationAccess: true }).find((r) => r.cropId === "maize")!;
    const noIrrFactor = noIrrigation.factors.find((f) => f.label.includes("Climate fit"))!;
    const withIrrFactor = withIrrigation.factors.find((f) => f.label.includes("Climate fit"))!;
    expect(withIrrFactor.points).toBeGreaterThan(noIrrFactor.points);
    expect(withIrrFactor.explanation).toMatch(/assumes irrigation/);
  });

  it("excludes the climate-fit factor from the denominator (not a silent zero) when climate data is incomplete", () => {
    const incompleteBundle: ClimateEvidenceBundle = {
      precipTotalMm: incomplete("precipTotalMm", 190),
      meanTempC: complete("meanTempC", 21),
      longestDrySpellDays: complete("longestDrySpellDays", 1, 1),
      baselinePrecipTotalMm: incomplete("precipTotalMm", 190),
      baselineMeanTempC: complete("meanTempC", 21),
      scenarioTag: "OBSERVED",
    };
    const results = buildCropRecommendations(incompleteBundle, noHistoryFarmer);
    for (const r of results) {
      const climateFactor = r.factors.find((f) => f.label.includes("Climate fit"))!;
      expect(climateFactor.maxPoints).toBe(0);
      expect(climateFactor.points).toBe(0);
      expect(r.missingInformation.some((m) => m.includes("climate-fit factor could not be scored"))).toBe(true);
    }
  });
});

describe("Drought-alignment factor - uses FAO's own rating, reversed by priority", () => {
  it("ranks sorghum (FAO: low drought sensitivity) above potato (FAO: high) when minimizing drought risk", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, priority: "minimize_drought_risk" });
    const sorghum = results.find((r) => r.cropId === "sorghum")!.factors.find((f) => f.label.includes("Drought"))!;
    const potato = results.find((r) => r.cropId === "potato")!.factors.find((f) => f.label.includes("Drought"))!;
    expect(sorghum.points).toBeGreaterThan(potato.points);
  });

  it("reverses the ranking when the priority is to maximize a water-intensive crop", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, priority: "maximize_water_intensive_crop" });
    const sorghum = results.find((r) => r.cropId === "sorghum")!.factors.find((f) => f.label.includes("Drought"))!;
    const potato = results.find((r) => r.cropId === "potato")!.factors.find((f) => f.label.includes("Drought"))!;
    expect(potato.points).toBeGreaterThan(sorghum.points);
  });

  it("gives every crop the same fixed drought-alignment score under a balanced priority", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, priority: "balance" });
    const points = results.map((r) => r.factors.find((f) => f.label.includes("Drought"))!.points);
    expect(new Set(points).size).toBe(1);
  });
});

describe("Rotation-history factor - genuinely driven by reported crop history", () => {
  it("scores zero for a crop that repeats the most recently reported crop", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: ["maize"] });
    const maize = results.find((r) => r.cropId === "maize")!.factors.find((f) => f.label.includes("Rotation"))!;
    expect(maize.points).toBe(0);
  });

  it("scores higher for a legume following a non-legume (classic rotation benefit) than same-family alternation", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: ["maize"] });
    const beans = results.find((r) => r.cropId === "beans")!.factors.find((f) => f.label.includes("Rotation"))!; // legume after cereal
    const sorghum = results.find((r) => r.cropId === "sorghum")!.factors.find((f) => f.label.includes("Rotation"))!; // non-legume after non-legume
    expect(beans.points).toBeGreaterThan(sorghum.points);
  });

  it("penalizes a crop that would repeat what was grown two seasons ago", () => {
    const withRepeat = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: ["beans", "maize"] }).find((r) => r.cropId === "maize")!;
    const withoutRepeat = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: ["beans", "sorghum"] }).find((r) => r.cropId === "maize")!;
    const repeatFactor = withRepeat.factors.find((f) => f.label.includes("Rotation"))!;
    const noRepeatFactor = withoutRepeat.factors.find((f) => f.label.includes("Rotation"))!;
    expect(repeatFactor.points).toBeLessThan(noRepeatFactor.points);
  });

  it("gives every crop the same neutral rotation score when no history is reported", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: [] });
    const points = results.map((r) => r.factors.find((f) => f.label.includes("Rotation"))!.points);
    expect(new Set(points).size).toBe(1);
    expect(results[0].missingInformation.some((m) => m.includes("No crop history"))).toBe(true);
  });

  it("treats 'unknown' history entries the same as no history", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, cropHistory: ["unknown", "unknown"] });
    expect(results[0].missingInformation.some((m) => m.includes("No crop history"))).toBe(true);
  });
});

describe("Soil constraints are structured, conditional, and never a fabricated per-crop tolerance", () => {
  it("every crop gets the SAME soil constraints (no per-crop soil-tolerance data exists in our research)", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), { ...noHistoryFarmer, soil: { texture: "sandy", drainage: "poor" } });
    const constraintSets = results.map((r) => JSON.stringify(r.constraints));
    expect(new Set(constraintSets).size).toBe(1);
  });

  it("flags unknown soil as missing information rather than guessing a constraint", () => {
    const results = buildCropRecommendations(bundle(650, 21, 2), noHistoryFarmer);
    expect(results[0].constraints).toEqual([]);
    expect(results[0].missingInformation.some((m) => m.includes("texture"))).toBe(true);
  });
});
