import type { SeasonalAggregate } from "../climate-metrics/types";
import { CROP_CATALOG, CROP_IDS, isLegume } from "./cropCatalog";
import type {
  CropHistoryEntry,
  CropId,
  DroughtSensitivity,
  FarmerInputs,
  Priority,
  ScoreFactor,
  ScoredCropOption,
  SoilProfile,
} from "./types";

/**
 * CORRECTED 2026-11-14 (farmer-facing recommendation pivot): produces a
 * ranked list of candidate crops with a fully disclosed score per crop -
 * three factors, each shown with its own points/max/explanation, no
 * hidden weights. The top-scoring crop (or crops, if tied) is flagged
 * `isTopRecommendation`. This is an explicitly labeled decision
 * heuristic, never presented as a validated yield or suitability
 * prediction - see the master spec's allowance for a disclosed,
 * weighted heuristic as distinct from a fabricated score.
 */

export interface ClimateEvidenceBundle {
  precipTotalMm: SeasonalAggregate;
  meanTempC: SeasonalAggregate;
  longestDrySpellDays: SeasonalAggregate;
  baselinePrecipTotalMm: SeasonalAggregate;
  baselineMeanTempC: SeasonalAggregate;
  scenarioTag: "OBSERVED" | "SIMULATED";
}

const CLIMATE_FIT_MAX = 4;
const DROUGHT_ALIGNMENT_MAX = 2;
const ROTATION_MAX = 2;

function pctChange(current: number, baseline: number): number {
  return ((current - baseline) / baseline) * 100;
}

function describeDrySpell(aggregate: SeasonalAggregate, scenarioTag: "OBSERVED" | "SIMULATED"): string | null {
  const suffix = scenarioTag === "SIMULATED" ? " (not recalculated under this hypothetical - see Method & Data)." : ".";
  if (aggregate.status === "COMPLETE") {
    return aggregate.value === 0
      ? `No dry spell of ${aggregate.thresholdUsed ?? 1}+ consecutive low-rainfall days was observed this season${suffix}`
      : `The longest observed dry spell this season was ${aggregate.value} consecutive day(s) below ${aggregate.thresholdUsed ?? 1}mm/day${suffix}`;
  }
  if (aggregate.status === "INCOMPLETE") {
    return `Dry-spell data is incomplete (${aggregate.validDays} of ${aggregate.expectedDays} days observed) - treat with caution.`;
  }
  return null;
}

/** Same-dataset, baseline-relative only - never compared to the FAO range. Shared across all candidate crops (climate doesn't vary by crop). */
function describeClimateExposure(climate: ClimateEvidenceBundle): string[] {
  const notes: string[] = [];

  if (climate.precipTotalMm.status !== "COMPLETE") {
    notes.push(`Seasonal rainfall data is ${climate.precipTotalMm.status} - climate exposure for this period is limited.`);
  } else if (climate.scenarioTag === "OBSERVED") {
    notes.push(`Observed seasonal rainfall: ${climate.precipTotalMm.value.toFixed(0)}mm (full season, 100% complete).`);
  } else if (climate.baselinePrecipTotalMm.status === "COMPLETE") {
    const pct = pctChange(climate.precipTotalMm.value, climate.baselinePrecipTotalMm.value);
    if (Math.abs(pct) < 0.5) {
      notes.push(`This hypothetical does not change seasonal rainfall from the observed ${climate.baselinePrecipTotalMm.value.toFixed(0)}mm baseline.`);
    } else {
      notes.push(
        `Under this hypothetical, seasonal rainfall is ${Math.abs(pct).toFixed(0)}% ${pct < 0 ? "below" : "above"} the observed baseline ` +
          `(${climate.baselinePrecipTotalMm.value.toFixed(0)}mm -> ${climate.precipTotalMm.value.toFixed(0)}mm).`
      );
    }
  }

  if (climate.meanTempC.status === "COMPLETE" && climate.baselineMeanTempC.status === "COMPLETE" && climate.scenarioTag !== "OBSERVED") {
    const delta = climate.meanTempC.value - climate.baselineMeanTempC.value;
    if (Math.abs(delta) < 0.05) {
      notes.push(`This hypothetical does not change mean temperature from the observed ${climate.baselineMeanTempC.value.toFixed(1)}°C baseline.`);
    } else {
      notes.push(
        `Under this hypothetical, mean temperature is ${delta.toFixed(1)}°C above the observed baseline ` +
          `(${climate.baselineMeanTempC.value.toFixed(1)}°C -> ${climate.meanTempC.value.toFixed(1)}°C). No Rwanda/Kayonza-specific heat-stress ` +
          `threshold exists in our research, so this cannot be translated into a specific agronomic risk here.`
      );
    }
  }

  const drySpellNote = describeDrySpell(climate.longestDrySpellDays, climate.scenarioTag);
  if (drySpellNote) notes.push(drySpellNote);

  return notes;
}

function soilConstraints(soil: SoilProfile, hasIrrigationAccess: boolean): string[] {
  const out: string[] = [];
  if (soil.texture === "sandy") {
    out.push(
      hasIrrigationAccess
        ? "Sandy soils typically hold less plant-available water than loamy/clay soils and drain quickly - irrigation access you reported may help offset this."
        : "Sandy soils typically hold less plant-available water than loamy/clay soils and drain quickly - combined with no reported irrigation, rainfall reliability matters more here."
    );
  }
  if (soil.drainage === "poor") {
    out.push("Poor drainage increases waterlogging risk during high-rainfall periods - worth checking if this plot has flooded or pooled water in past wet seasons.");
  }
  if (soil.additionalConstraints) {
    out.push(`Farmer-reported additional constraint: "${soil.additionalConstraints}" (self-reported, not verified).`);
  }
  return out;
}

/**
 * Factor 1: compares seasonal rainfall to the crop's FAO reference range.
 * Excluded from the denominator entirely (maxPoints: 0) when climate data
 * isn't COMPLETE - never scored as a silent zero. With irrigation access,
 * a shortfall is assumed to be half-covered for SCORING PURPOSES ONLY -
 * an explicit, disclosed assumption, not a measured irrigation capacity.
 */
function scoreClimateFit(precip: SeasonalAggregate, range: { minMm: number; maxMm: number }, hasIrrigationAccess: boolean): ScoreFactor {
  if (precip.status !== "COMPLETE") {
    return {
      label: "Climate fit (rainfall vs. typical crop water need)",
      points: 0,
      maxPoints: 0,
      explanation: `Not scored: seasonal rainfall data is ${precip.status}.`,
    };
  }

  let effectiveRainfall = precip.value;
  let irrigationNote = "";
  if (hasIrrigationAccess && precip.value < range.minMm) {
    effectiveRainfall = precip.value + (range.minMm - precip.value) * 0.5;
    irrigationNote = " (assumes irrigation realistically covers about half of any shortfall, for scoring purposes only - not a measured irrigation capacity)";
  }

  let points: number;
  let relation: string;
  if (effectiveRainfall < range.minMm) {
    points = CLIMATE_FIT_MAX * Math.max(0, effectiveRainfall / range.minMm);
    relation = `below the typical ${range.minMm}-${range.maxMm}mm range`;
  } else if (effectiveRainfall > range.maxMm) {
    points = CLIMATE_FIT_MAX * 0.75;
    relation = `above the typical ${range.minMm}-${range.maxMm}mm range`;
  } else {
    points = CLIMATE_FIT_MAX;
    relation = `within the typical ${range.minMm}-${range.maxMm}mm range`;
  }

  return {
    label: "Climate fit (rainfall vs. typical crop water need)",
    points: Math.round(points * 10) / 10,
    maxPoints: CLIMATE_FIT_MAX,
    explanation:
      `Seasonal rainfall (${precip.value.toFixed(0)}mm) is ${relation} for this crop${irrigationNote}. Part of a disclosed scoring heuristic, not a validated water-balance determination.`,
  };
}

function droughtSensitivityRank(d: DroughtSensitivity): number {
  return { low: 0, "low-medium": 1, "medium-high": 2, high: 3 }[d];
}

/** Factor 2: FAO's own drought-sensitivity rating, weighted by the farmer's stated priority. */
function scoreDroughtAlignment(sensitivity: DroughtSensitivity, priority: Priority): ScoreFactor {
  const rank = droughtSensitivityRank(sensitivity);
  let points: number;
  let explanation: string;
  if (priority === "minimize_drought_risk") {
    points = DROUGHT_ALIGNMENT_MAX * (1 - rank / 3);
    explanation = `FAO rates this crop's drought sensitivity as "${sensitivity}". You prioritized minimizing drought risk, so lower-sensitivity crops score higher here.`;
  } else if (priority === "maximize_water_intensive_crop") {
    points = DROUGHT_ALIGNMENT_MAX * (rank / 3);
    explanation = `FAO rates this crop's drought sensitivity as "${sensitivity}". You prioritized a more water-intensive option, so higher-sensitivity crops score higher here.`;
  } else {
    points = DROUGHT_ALIGNMENT_MAX / 2;
    explanation = `FAO rates this crop's drought sensitivity as "${sensitivity}". Your priority is balanced, so this factor contributes the same fixed amount to every crop.`;
  }
  return {
    label: "Drought-sensitivity alignment with your priority",
    points: Math.round(points * 10) / 10,
    maxPoints: DROUGHT_ALIGNMENT_MAX,
    explanation,
  };
}

/** Factor 3: rotation-history benefit from up to 3 reported past seasons (most recent first). */
function scoreRotationHistory(cropId: CropId, history: CropHistoryEntry[]): ScoreFactor {
  const known = history.filter((h): h is CropId => h !== "other" && h !== "unknown");
  if (known.length === 0) {
    return {
      label: "Rotation-history benefit",
      points: ROTATION_MAX / 2,
      maxPoints: ROTATION_MAX,
      explanation: "No usable crop history was reported, so this factor contributes the same fixed amount to every crop.",
    };
  }

  const mostRecent = history[0];
  if (mostRecent === cropId) {
    return {
      label: "Rotation-history benefit",
      points: 0,
      maxPoints: ROTATION_MAX,
      explanation: `You grew ${CROP_CATALOG[cropId].cropLabel} most recently - repeating it forgoes the general rotation benefit of alternating crop families.`,
    };
  }

  const mostRecentKnown = mostRecent !== "other" && mostRecent !== "unknown" ? mostRecent : null;
  const parts: string[] = [`${CROP_CATALOG[cropId].cropLabel} differs from your most recently reported crop.`];
  let points = ROTATION_MAX;

  if (mostRecentKnown && isLegume(cropId) !== isLegume(mostRecentKnown)) {
    parts.push("Alternating between a legume and a non-legume crop is widely described in general agronomy as supporting soil nitrogen and breaking pest/disease cycles.");
  } else if (mostRecentKnown) {
    points = ROTATION_MAX * 0.6;
    parts.push("It's in the same general crop family as your most recent crop, so this rotation benefit is smaller.");
  }

  if (history[1] === cropId) {
    points = Math.max(0, points - ROTATION_MAX * 0.5);
    parts.push("This would repeat a crop grown two seasons ago too, which general agronomy associates with higher monoculture/pest-buildup risk.");
  }

  return { label: "Rotation-history benefit", points: Math.round(points * 10) / 10, maxPoints: ROTATION_MAX, explanation: parts.join(" ") };
}

export function buildCropRecommendations(climate: ClimateEvidenceBundle, farmerInputs: FarmerInputs): ScoredCropOption[] {
  const climateExposureNotes = describeClimateExposure(climate);
  const constraints = soilConstraints(farmerInputs.soil, farmerInputs.hasIrrigationAccess);
  const historyAllUnknown = farmerInputs.cropHistory.length === 0 || farmerInputs.cropHistory.every((h) => h === "unknown");

  const scored: ScoredCropOption[] = CROP_IDS.map((cropId) => {
    const ref = CROP_CATALOG[cropId];
    const climateFactor = scoreClimateFit(climate.precipTotalMm, ref, farmerInputs.hasIrrigationAccess);
    const droughtFactor = scoreDroughtAlignment(ref.droughtSensitivity, farmerInputs.priority);
    const rotationFactor = scoreRotationHistory(cropId, farmerInputs.cropHistory);
    const factors = [climateFactor, droughtFactor, rotationFactor];

    const totalPoints = Math.round(factors.reduce((sum, f) => sum + f.points, 0) * 10) / 10;
    const maxTotalPoints = factors.reduce((sum, f) => sum + f.maxPoints, 0);

    const missingInformation: string[] = [];
    if (farmerInputs.soil.texture === "unknown") missingInformation.push("Soil texture was not reported.");
    if (farmerInputs.soil.drainage === "unknown") missingInformation.push("Soil drainage was not reported.");
    if (historyAllUnknown) missingInformation.push("No crop history was reported - the rotation-benefit factor could not meaningfully differentiate crops.");
    if (climate.precipTotalMm.status !== "COMPLETE") {
      missingInformation.push(`Seasonal rainfall data is ${climate.precipTotalMm.status} - the climate-fit factor could not be scored.`);
    }

    const nextSteps: string[] = ["Confirm this recommendation with a local agronomist or RAB extension worker before finalizing any planting decision."];
    if (farmerInputs.soil.texture === "unknown" || farmerInputs.soil.drainage === "unknown") {
      nextSteps.push("Get your plot's soil texture and drainage assessed (e.g. via RAB/RwaSIS where available).");
    }
    if (climate.precipTotalMm.status !== "COMPLETE") nextSteps.push("Re-run this recommendation once a full season of NASA climate data is available.");
    if (!farmerInputs.hasIrrigationAccess) nextSteps.push("Check what in-season water sources (storage, nearby schemes) might be available if a dry spell occurs.");

    return {
      cropId,
      label: ref.cropLabel,
      waterReference: ref,
      sourceIds: [ref.sourceId],
      factors,
      totalPoints,
      maxTotalPoints,
      isTopRecommendation: false,
      climateExposureNotes,
      constraints,
      missingInformation,
      nextSteps,
    };
  });

  const maxScore = Math.max(...scored.map((s) => s.totalPoints));
  for (const s of scored) {
    s.isTopRecommendation = Math.abs(s.totalPoints - maxScore) < 0.05;
  }

  return scored.sort((a, b) => b.totalPoints - a.totalPoints);
}
