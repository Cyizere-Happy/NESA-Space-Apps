import type { SeasonalAggregate } from "../climate-metrics/types";
import type { RotationOption } from "../crop-rotation/types";

export type ScenarioId = "historicalBaseline" | "reducedRainfall" | "increasedHeat";

export interface ScenarioDefinition {
  scenarioId: ScenarioId;
  tag: "OBSERVED" | "SIMULATED";
  label: string;
  description: string;
  rainfallMultiplier?: number;
  tempDeltaC?: number;
}

/**
 * CORRECTED 2026-11-14 (P0): diffs are now based only on the climate
 * evidence numbers themselves (rainfall mm, dry-spell days) - never on a
 * removed "adequacy relation". Comparing a number before/after a
 * hypothetical delta is defensible; inferring a suitability verdict from
 * it is not.
 */
export interface ClimateEvidenceChange {
  metricLabel: string;
  from: string;
  to: string;
}

export interface ScenarioResult {
  scenarioId: ScenarioId;
  tag: "OBSERVED" | "SIMULATED";
  label: string;
  description: string;
  adjustedPrecipAggregate: SeasonalAggregate;
  adjustedTempAggregate: SeasonalAggregate;
  adjustedDrySpellAggregate: SeasonalAggregate;
  rotationOptions: RotationOption[];
  changedAssumptions: string[];
  climateEvidenceChanges: ClimateEvidenceChange[];
}
