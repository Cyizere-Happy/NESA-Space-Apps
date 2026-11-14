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
  return {
    status: "INCOMPLETE",
    metricId,
    seasonWindow: testWindow,
    partialSum,
    validDays: 72,
    expectedDays: 181,
    completenessRatio: 72 / 181,
  };
}

const farmer: FarmerInputs = { previousCrop: "maize", priority: "balance", hasIrrigationAccess: false };
const baselineDrySpell = completeAggregate("longestDrySpellDays", 3);

describe("SCENARIOS definition", () => {
  it("includes exactly one observed baseline and two clearly tagged hypotheticals", () => {
    expect(SCENARIOS).toHaveLength(3);
    expect(SCENARIOS.filter((s) => s.tag === "OBSERVED")).toHaveLength(1);
    expect(SCENARIOS.filter((s) => s.tag === "SIMULATED")).toHaveLength(2);
  });
});

describe("runScenario - rainfall and temperature deltas, never a fabricated dry-spell recompute", () => {
  it("applies exactly a 20% rainfall reduction", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);

    expect(result.adjustedPrecipAggregate.status).toBe("COMPLETE");
    if (result.adjustedPrecipAggregate.status === "COMPLETE") {
      expect(result.adjustedPrecipAggregate.value).toBeCloseTo(480, 5);
    }
  });

  it("applies exactly a +2C temperature increase", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "increasedHeat")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 21.5), baselineDrySpell, farmer);

    expect(result.adjustedTempAggregate.status).toBe("COMPLETE");
    if (result.adjustedTempAggregate.status === "COMPLETE") {
      expect(result.adjustedTempAggregate.value).toBeCloseTo(23.5, 5);
    }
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

  it("every rotation option produced still carries no adequacy verdict field", () => {
    const def = SCENARIOS.find((s) => s.scenarioId === "reducedRainfall")!;
    const result = runScenario(def, completeAggregate("precipTotalMm", 600), completeAggregate("meanTempC", 20), baselineDrySpell, farmer);
    for (const opt of result.rotationOptions) {
      expect(opt).not.toHaveProperty("waterAdequacy");
      expect(opt).not.toHaveProperty("relation");
    }
  });
});

describe("runAllScenarios - climate evidence diff vs. baseline, never a suitability diff", () => {
  it("reports the rainfall change caused by the reduced-rainfall scenario as a plain number diff", () => {
    const results = runAllScenarios(
      completeAggregate("precipTotalMm", 600),
      completeAggregate("meanTempC", 20),
      baselineDrySpell,
      farmer
    );
    expect(results.historicalBaseline.climateEvidenceChanges).toEqual([]);
    const rainfallChange = results.reducedRainfall.climateEvidenceChanges.find((c) => c.metricLabel === "Seasonal rainfall");
    expect(rainfallChange).toEqual({ metricLabel: "Seasonal rainfall", from: "600.0mm", to: "480.0mm" });
  });

  it("every scenario still carries the full set of three rotation options", () => {
    const results = runAllScenarios(
      completeAggregate("precipTotalMm", 600),
      completeAggregate("meanTempC", 20),
      baselineDrySpell,
      farmer
    );
    for (const scenarioId of Object.keys(results) as (keyof typeof results)[]) {
      expect(results[scenarioId].rotationOptions).toHaveLength(3);
    }
  });
});
