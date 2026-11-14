/**
 * CORRECTED 2026-11-14 (farmer-facing recommendation pivot): the product
 * now recommends a single best-scoring crop from a fixed candidate list,
 * using a fully disclosed, weighted heuristic - not a validated yield or
 * suitability prediction. Every score and weight shown on-screen; no
 * hidden math. Still never claims guaranteed success, and still never
 * compares gross rainfall to the FAO range as a scientific "adequacy"
 * determination outside the explicitly-labeled heuristic.
 */

/** Crops we have a verified FAO water-need + drought-sensitivity reference for - the only crops this engine can score. */
export type CropId = "maize" | "beans" | "sorghum" | "potato" | "rice" | "soybean" | "peanut";

/** For history entries only - a farmer may have grown something we don't have reference data for, or not remember. */
export type CropHistoryEntry = CropId | "other" | "unknown";

export type Priority = "minimize_drought_risk" | "maximize_water_intensive_crop" | "balance";
export type SoilTexture = "sandy" | "loamy" | "clay" | "unknown";
export type Drainage = "poor" | "moderate" | "good" | "unknown";
/** Exactly as FAO's own Table 14 states it - not inferred or fabricated per crop. */
export type DroughtSensitivity = "low" | "low-medium" | "medium-high" | "high";

export interface SoilProfile {
  texture: SoilTexture;
  drainage: Drainage;
  additionalConstraints?: string;
}

export interface FarmerInputs {
  /** Most recent season first; up to 3 entries. An empty array means no history was reported. */
  cropHistory: CropHistoryEntry[];
  priority: Priority;
  hasIrrigationAccess: boolean;
  soil: SoilProfile;
}

export interface CropWaterReference {
  cropLabel: string;
  minMm: number;
  maxMm: number;
  droughtSensitivity: DroughtSensitivity;
  sourceId: string;
}

/** One scored factor - always shown with its own explanation, points, and max points. No hidden weights. */
export interface ScoreFactor {
  label: string;
  points: number;
  maxPoints: number;
  explanation: string;
}

export interface ScoredCropOption {
  cropId: CropId;
  label: string;
  waterReference: CropWaterReference;
  sourceIds: string[];
  factors: ScoreFactor[];
  totalPoints: number;
  maxTotalPoints: number;
  isTopRecommendation: boolean;
  climateExposureNotes: string[];
  constraints: string[];
  missingInformation: string[];
  nextSteps: string[];
}
