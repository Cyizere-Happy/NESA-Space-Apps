import { describe, expect, it } from "vitest";
import type { SeasonalAggregate } from "../climate-metrics/types";
import type { SeasonWindow } from "../seasons/types";
import type { FarmerInputs } from "./types";
import { buildRotationOptions, type ClimateEvidenceBundle } from "./engine";

const testWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2024-09-01",
  endDate: "2025-02-28",
  definitionSource: "Test fixture window, not a real NISR season definition.",
  isStatisticalReportingPeriod: true,
};

function completePrecip(value: number): SeasonalAggregate {
  return { status: "COMPLETE", metricId: "precipTotalMm", seasonWindow: testWindow, value, validDays: 181, expectedDays: 181 };
}

function incompletePrecip(partialSum: number): SeasonalAggregate {
  return {
    status: "INCOMPLETE",
    metricId: "precipTotalMm",
    seasonWindow: testWindow,
    partialSum,
    validDays: 72,
    expectedDays: 181,
    completenessRatio: 72 / 181,
  };
}

function dryspell(value: number, thresholdUsed = 1.0): SeasonalAggregate {
  return { status: "COMPLETE", metricId: "longestDrySpellDays", seasonWindow: testWindow, value, validDays: 181, expectedDays: 181, thresholdUsed };
}

const baseFarmer: FarmerInputs = { previousCrop: "maize", priority: "balance", hasIrrigationAccess: false };
const sufficientClimate: ClimateEvidenceBundle = { precipTotalMm: completePrecip(650), longestDrySpellDays: dryspell(2) };

describe("buildRotationOptions - no adequacy verdict anywhere (P0 correction)", () => {
  it("never produces a water-adequacy relation, score, rank, or yield field", () => {
    const results = buildRotationOptions(sufficientClimate, baseFarmer);
    for (const r of results) {
      expect(r).not.toHaveProperty("relation");
      expect(r).not.toHaveProperty("waterAdequacy");
      expect(r).not.toHaveProperty("score");
      expect(r).not.toHaveProperty("rank");
      expect(r).not.toHaveProperty("suitabilityPercent");
      expect(r).not.toHaveProperty("yieldPrediction");
      expect(r).not.toHaveProperty("isBest");
      expect(r).not.toHaveProperty("recommended");
      if (r.waterReference) {
        // The reference range is present as a fact, but nothing on it classifies rainfall against it.
        expect(Object.keys(r.waterReference)).not.toContain("relation");
      }
    }
  });

  it("returns exactly the three ratified comparators", () => {
    const results = buildRotationOptions(sufficientClimate, baseFarmer);
    expect(results.map((r) => r.comparatorId)).toEqual([
      "current_practice",
      "maize_beans_alternation",
      "illustrative_legume_break",
    ]);
  });

  it("is deterministic", () => {
    const a = buildRotationOptions(sufficientClimate, baseFarmer);
    const b = buildRotationOptions(sufficientClimate, baseFarmer);
    expect(a).toEqual(b);
  });
});

describe("buildRotationOptions - water reference is descriptive, crop-dependent, never compared to rainfall", () => {
  it("uses maize's FAO range for current_practice when previousCrop is maize", () => {
    const r = buildRotationOptions(sufficientClimate, { ...baseFarmer, previousCrop: "maize" }).find(
      (x) => x.comparatorId === "current_practice"
    )!;
    expect(r.waterReference).toEqual(
      expect.objectContaining({ cropLabel: "maize", minMm: 500, maxMm: 800 })
    );
  });

  it("uses beans' FAO range (different numbers) when previousCrop is beans - same rainfall input, no relation computed either way", () => {
    const r = buildRotationOptions(sufficientClimate, { ...baseFarmer, previousCrop: "beans" }).find(
      (x) => x.comparatorId === "current_practice"
    )!;
    expect(r.waterReference).toEqual(expect.objectContaining({ cropLabel: "beans", minMm: 300, maxMm: 500 }));
  });

  it("returns null water reference for an unverified crop and flags it in missingInformation", () => {
    const r = buildRotationOptions(sufficientClimate, { ...baseFarmer, previousCrop: "other" }).find(
      (x) => x.comparatorId === "current_practice"
    )!;
    expect(r.waterReference).toBeNull();
    expect(r.missingInformation.some((m) => m.includes("FAO water-need"))).toBe(true);
  });
});

describe("buildRotationOptions - unknown crop history produces an explicitly limited comparison", () => {
  it("flags current_practice as crop-agnostic when previousCrop is unknown", () => {
    const r = buildRotationOptions(sufficientClimate, { ...baseFarmer, previousCrop: "unknown" }).find(
      (x) => x.comparatorId === "current_practice"
    )!;
    expect(r.missingInformation.some((m) => m.includes("not reported"))).toBe(true);
    expect(r.verifyBeforePlanting.some((v) => v.includes("Record what you actually grew"))).toBe(true);
  });
});

describe("buildRotationOptions - evidence genuinely changes with climate data", () => {
  it("describes a real dry spell length in priorityGuidance", () => {
    const withDrySpell = buildRotationOptions(
      { precipTotalMm: completePrecip(650), longestDrySpellDays: dryspell(9) },
      baseFarmer
    )[0];
    expect(withDrySpell.priorityGuidance).toMatch(/9 consecutive day/);
  });

  it("reports zero dry spell distinctly from a real dry spell", () => {
    const noDrySpell = buildRotationOptions(
      { precipTotalMm: completePrecip(650), longestDrySpellDays: dryspell(0) },
      baseFarmer
    )[0];
    expect(noDrySpell.priorityGuidance).toMatch(/No dry spell/);
  });

  it("flags incomplete climate data in missingInformation and the checklist", () => {
    const results = buildRotationOptions(
      { precipTotalMm: incompletePrecip(190), longestDrySpellDays: dryspell(1) },
      baseFarmer
    );
    for (const r of results) {
      expect(r.missingInformation.some((m) => m.includes("INCOMPLETE"))).toBe(true);
      expect(r.verifyBeforePlanting.some((v) => v.includes("full season"))).toBe(true);
    }
  });
});

describe("buildRotationOptions - farmer inputs genuinely change guidance text", () => {
  it("changes irrigationNote based on reported irrigation access", () => {
    const withIrrigation = buildRotationOptions(sufficientClimate, { ...baseFarmer, hasIrrigationAccess: true })[0];
    const withoutIrrigation = buildRotationOptions(sufficientClimate, { ...baseFarmer, hasIrrigationAccess: false })[0];
    expect(withIrrigation.irrigationNote).not.toBe(withoutIrrigation.irrigationNote);
  });

  it("changes priorityGuidance text based on stated priority", () => {
    const drought = buildRotationOptions(sufficientClimate, { ...baseFarmer, priority: "minimize_drought_risk" })[0];
    const maximize = buildRotationOptions(sufficientClimate, { ...baseFarmer, priority: "maximize_water_intensive_crop" })[0];
    expect(drought.priorityGuidance).not.toBe(maximize.priorityGuidance);
  });

  it("includes a soil-check item in the checklist only when soil notes are missing", () => {
    const noSoil = buildRotationOptions(sufficientClimate, baseFarmer)[0];
    const withSoil = buildRotationOptions(sufficientClimate, { ...baseFarmer, selfReportedSoilNotes: "sandy" })[0];
    expect(noSoil.verifyBeforePlanting.some((v) => v.includes("soil assessed"))).toBe(true);
    expect(withSoil.verifyBeforePlanting.some((v) => v.includes("soil assessed"))).toBe(false);
  });

  it("always includes the extension-worker verification item regardless of inputs", () => {
    const results = buildRotationOptions(sufficientClimate, baseFarmer);
    for (const r of results) {
      expect(r.verifyBeforePlanting.some((v) => v.includes("agronomist or RAB extension worker"))).toBe(true);
    }
  });
});
