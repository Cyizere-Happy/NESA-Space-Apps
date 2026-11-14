import { buildRotationOptions } from "../crop-rotation/engine";
import type { FarmerInputs } from "../crop-rotation/types";
import type { SeasonalAggregate } from "../climate-metrics/types";
import type { ClimateEvidenceChange, ScenarioDefinition, ScenarioId, ScenarioResult } from "./types";

export const SCENARIOS: ScenarioDefinition[] = [
  {
    scenarioId: "historicalBaseline",
    tag: "OBSERVED",
    label: "Historical baseline",
    description: "Observed NASA POWER climate data for the selected season. Not a hypothetical.",
  },
  {
    scenarioId: "reducedRainfall",
    tag: "SIMULATED",
    label: "Reduced rainfall (-20%, hypothetical)",
    description:
      "A hypothetical sensitivity test: what if seasonal rainfall had been 20% lower than observed? This is NOT a forecast or prediction of any future season.",
    rainfallMultiplier: 0.8,
  },
  {
    scenarioId: "increasedHeat",
    tag: "SIMULATED",
    label: "Increased heat (+2C, hypothetical)",
    description:
      "A hypothetical sensitivity test: what if mean seasonal temperature had been 2C higher than observed? This illustrative delta is NOT a sourced climate projection and NOT a forecast.",
    tempDeltaC: 2,
  },
];

function applyRainfallMultiplier(aggregate: SeasonalAggregate, multiplier: number): SeasonalAggregate {
  if (aggregate.status !== "COMPLETE") return aggregate;
  return { ...aggregate, value: aggregate.value * multiplier };
}

function applyTempDelta(aggregate: SeasonalAggregate, deltaC: number): SeasonalAggregate {
  if (aggregate.status !== "COMPLETE") return aggregate;
  return { ...aggregate, value: aggregate.value + deltaC };
}

function formatAggregate(aggregate: SeasonalAggregate, unit: string): string {
  if (aggregate.status === "COMPLETE") return `${aggregate.value.toFixed(1)}${unit}`;
  if (aggregate.status === "INCOMPLETE") return `${aggregate.partialSum.toFixed(1)}${unit} (partial)`;
  return aggregate.status;
}

/**
 * Diffs are built only from the climate evidence numbers themselves
 * (P0 correction) - never from a removed suitability/adequacy verdict.
 * Dry-spell count is deliberately NEVER recomputed from a rainfall
 * multiplier (that would fabricate a daily-series effect from a single
 * scalar) - it stays at its observed baseline value in every scenario.
 */
function diffClimateEvidence(
  baselinePrecip: SeasonalAggregate,
  scenarioPrecip: SeasonalAggregate,
  baselineTemp: SeasonalAggregate,
  scenarioTemp: SeasonalAggregate
): ClimateEvidenceChange[] {
  const changes: ClimateEvidenceChange[] = [];
  const precipFrom = formatAggregate(baselinePrecip, "mm");
  const precipTo = formatAggregate(scenarioPrecip, "mm");
  if (precipFrom !== precipTo) changes.push({ metricLabel: "Seasonal rainfall", from: precipFrom, to: precipTo });

  const tempFrom = formatAggregate(baselineTemp, "C");
  const tempTo = formatAggregate(scenarioTemp, "C");
  if (tempFrom !== tempTo) changes.push({ metricLabel: "Mean temperature", from: tempFrom, to: tempTo });

  return changes;
}

export function runScenario(
  def: ScenarioDefinition,
  baselinePrecip: SeasonalAggregate,
  baselineTemp: SeasonalAggregate,
  baselineDrySpell: SeasonalAggregate,
  farmerInputs: FarmerInputs
): ScenarioResult {
  const adjustedPrecip = def.rainfallMultiplier ? applyRainfallMultiplier(baselinePrecip, def.rainfallMultiplier) : baselinePrecip;
  const adjustedTemp = def.tempDeltaC ? applyTempDelta(baselineTemp, def.tempDeltaC) : baselineTemp;
  // Dry-spell count is never derived from the rainfall multiplier - see module comment.
  const adjustedDrySpell = baselineDrySpell;

  const rotationOptions = buildRotationOptions(
    { precipTotalMm: adjustedPrecip, longestDrySpellDays: adjustedDrySpell },
    farmerInputs
  );

  const changedAssumptions: string[] = [];
  if (def.rainfallMultiplier && baselinePrecip.status === "COMPLETE" && adjustedPrecip.status === "COMPLETE") {
    changedAssumptions.push(
      `Seasonal rainfall adjusted from observed ${baselinePrecip.value.toFixed(1)}mm to hypothetical ${adjustedPrecip.value.toFixed(1)}mm (x${def.rainfallMultiplier}).`
    );
  }
  if (def.tempDeltaC && baselineTemp.status === "COMPLETE" && adjustedTemp.status === "COMPLETE") {
    changedAssumptions.push(
      `Mean temperature adjusted from observed ${baselineTemp.value.toFixed(2)}C to hypothetical ${adjustedTemp.value.toFixed(2)}C (+${def.tempDeltaC}C).`
    );
  }
  if ((def.rainfallMultiplier || def.tempDeltaC) && baselinePrecip.status !== "COMPLETE") {
    changedAssumptions.push("No hypothetical adjustment could be applied: the observed baseline itself is not a COMPLETE season.");
  }
  if (def.tag === "SIMULATED") {
    changedAssumptions.push(
      "Dry-spell count is NOT recalculated under this hypothetical - it always reflects the observed baseline, since a single rainfall or temperature delta cannot defensibly reconstruct a daily rainfall pattern."
    );
  }

  return {
    scenarioId: def.scenarioId,
    tag: def.tag,
    label: def.label,
    description: def.description,
    adjustedPrecipAggregate: adjustedPrecip,
    adjustedTempAggregate: adjustedTemp,
    adjustedDrySpellAggregate: adjustedDrySpell,
    rotationOptions,
    changedAssumptions,
    climateEvidenceChanges:
      def.scenarioId === "historicalBaseline" ? [] : diffClimateEvidence(baselinePrecip, adjustedPrecip, baselineTemp, adjustedTemp),
  };
}

export function runAllScenarios(
  baselinePrecip: SeasonalAggregate,
  baselineTemp: SeasonalAggregate,
  baselineDrySpell: SeasonalAggregate,
  farmerInputs: FarmerInputs
): Record<ScenarioId, ScenarioResult> {
  const results: Partial<Record<ScenarioId, ScenarioResult>> = {};
  for (const def of SCENARIOS) {
    results[def.scenarioId] = runScenario(def, baselinePrecip, baselineTemp, baselineDrySpell, farmerInputs);
  }
  return results as Record<ScenarioId, ScenarioResult>;
}
