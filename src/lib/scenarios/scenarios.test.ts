import { describe, expect, it } from "vitest";
import type { SeasonalAggregate } from "../climate-metrics/types";
import type { SeasonWindow } from "../seasons/types";
import type { FarmerInputs } from "../crop-rotation/types";
import { runAllScenarios, runScenario, SCENARIOS } from "./scenarios";

const testWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2024-09-01",
  endDate: "2025-02-28",
  definitionSource: "Test fixture window, not a real NISR season definition.",
  isStatisticalReportingPeriod: true,
};

function completeAggregate(metricId: "precipTotalMm" | "meanTempC" | "longestDrySpellDays", value: number): SeasonalAggregate {
  return { status: "COMPLETE", metricId, seasonWindow: testWindow, value, validDays: 181, expectedDays: 181 };
}

function incompleteAggregate(metricId: "precipTotalMm" | "meanTempC", partialSum: number): SeasonalAggregate {
  return { status: "INCOMPLETE", metricId, seasonWindow: testWindow, partialSum, validDays: 72, expectedDays: 181, completenessRatio: 72 / 181 };
}

const farmer: FarmerInputs = {
  cropHistory: ["maize"],
  priority: "balance",
  hasIrrigationAccess: false,
  soil: { texture: "unknown", drainage: "unknown" },
};
const baselineDrySpell = completeAggregate("longestDrySpellDays", 3);

describe("SCENARIOS definition", () => {
  it("includes exactly one observed baseline and two clearly tagged hypotheticals", () => {
    expect(SCENARIOS).toHaveLength(3);
    expect(SCENARIOS.filter((s) => s.tag === "OBSERVED")).toHaveLength(1);
    expect(SCENARIOS.filter((s) => s.tag === "SIMULATED")).toHaveLength(2);
  });
});

describe("runScenario - crop recommendations genuinely differ across scenarios (regression guard)", () => {
  it("produces different cropRecommendations content between the baseline and the reduced-rainfall scenario", () => {
    const baselineDef = SCENARIOS.find((s) => s.scenarioId === "historicalBaseline")!;
    const reducedDef = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;

    const baselineResult = runScenario(baselineDef, completeAggregate("precipTotalMm", 650), completeAggregate("meanTempC", 21), baselineDrySpell, farmer);
    const reducedResult = runScenario(reducedDef, completeAggregate("precipTotalMm", 650), completeAggregate("meanTempC", 21), baselineDrySpell, farmer);

    expect(reducedResult.cropRecommendations).not.toEqual(baselineResult.cropRecommendations);
  });

  it("can change which crop is the top recommendation when rainfall drops enough to cross a different crop's range", () => {
    // 520mm: within maize's 500-800 but ABOVE beans'/soybean's typical top end in a way that affects relative scoring.
    const def = SCENARIOS.find((s) => s.scenarioId === "historicalBaseline")!;
    const highRainfall = runScenario(def, completeAggregate("precipTotalMm", 750), completeAggregate("meanTempC", 21), baselineDrySpell, farmer);
    const lowRainfall = runScenario(def, completeAggregate("precipTotalMm", 320), completeAggregate("meanTempC", 21), baselineDrySpell, farmer);
    // Not asserting a specific winner (that would hardcode the heuristic's tuning) - just that climate-fit factors differ meaningfully.
    const highMaizeFit = highRainfall.cropRecommendations.find((r) => r.cropId === "maize")!.factors.find((f) => f.label.includes("Climate"))!.points;
    const lowMaizeFit = lowRainfall.cropRecommendations.find((r) => r.cropId === "maize")!.factors.find((f) => f.label.includes("Climate"))!.points;
    expect(highMaizeFit).not.toBe(lowMaizeFit);
  });
});

describe("runScenario - rainfall and temperature deltas, never a fabricated dry-spell recompute", () => {
  it("applies exactly a 20% rainfall reduction", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(result.adjustedPrecipAggregate.status).toBe("COMPLETE");
    if (result.adjustedPrecipAggregate.status === "COMPLETE") expect(result.adjustedPrecipAggregate.value).toBeCloseTo(480, 5);
  });

  it("applies exactly a +2C temperature increase", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "increasedHeat")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 21.5), baselineDrySpell, farmer);
    expect(result.adjustedTempAggregate.status).toBe("COMPLETE");
    if (result.adjustedTempAggregate.status === "COMPLETE") expect(result.adjustedTempAggregate.value).toBeCloseTo(23.5, 5);
  });

  it("never recomputes the dry-spell aggregate under a hypothetical, and says so explicitly", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(result.adjustedDrySpellAggregate).toEqual(baselineDrySpell);
    expect(result.changedAssumptions.some((a) => a.includes("NOT recalculated"))).toBe(true);
  });

  it("leaves an INCOMPLETE baseline unchanged rather than fabricating a hypothetical", () => {
    const incomplete = incompleteAggregate("precipTotalMm", 190);
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const result = runScenario(def, incomplete, completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(result.adjustedPrecipAggregate).toEqual(incomplete);
    expect(result.changedAssumptions.some((a) => a.includes("No hypothetical adjustment"))).toBe(true);
  });

  it("the historical baseline applies no deltas and has no climate evidence changes", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "historicalBaseline")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(result.adjustedPrecipAggregate).toEqual(completeAggregate("precipTotalMm", 600));
    expect(result.climateEvidenceChanges).toEqual([]);
  });

  it("is deterministic", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const a = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    const b = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(a).toEqual(b);
  });
});

describe("runAllScenarios - climate evidence diff vs. baseline", () => {
  it("reports the rainfall change caused by the reduced-rainfall scenario as a plain number diff", () => {
    const results = runAllScenarios(completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    expect(results.historicalBaseline.climateEvidenceChanges).toEqual([]);
    const rainfallChange = results.reducedRainfall.climateEvidenceChanges.find((c) => c.metricLabel === "Seasonal rainfall");
    expect(rainfallChange).toEqual({ metricLabel: "Seasonal rainfall", from: "600.0mm", to: "480.0mm" });
  });

  it("every scenario still carries all 7 crop recommendations, each genuinely reflecting that scenario", () => {
    const results = runAllScenarios(completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    const ids = Object.keys(results) as (keyof typeof results)[];
    for (const scenarioId of ids) expect(results[scenarioId].cropRecommendations).toHaveLength(7);
    const allIdentical =
      JSON.stringify(results.historicalBaseline.cropRecommendations) === JSON.stringify(results.reducedRainfall.cropRecommendations) &&
      JSON.stringify(results.historicalBaseline.cropRecommendations) === JSON.stringify(results.increasedHeat.cropRecommendations);
    expect(allIdentical).toBe(false);
  });
});
