import type { SeasonalAggregate } from "../climate-metrics/types";
import type { ScoredCropOption } from "../crop-rotation/types";

export type ScenarioId = "historicalBaseline" | "reducedRainfall" | "increasedHeat";

export interface ScenarioDefinition {
  scenarioId: ScenarioId;
  tag: "OBSERVED" | "SIMULATED";
  label: string;
  description: string;
  rainfallMultiplier?: number;
  tempDeltaC?: number;
}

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
  cropRecommendations: ScoredCropOption[];
  changedAssumptions: string[];
  climateEvidenceChanges: ClimateEvidenceChange[];
}
