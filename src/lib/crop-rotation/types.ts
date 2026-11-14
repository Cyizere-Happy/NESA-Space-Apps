/**
 * CORRECTED 2026-11-14 (P0 scientific rescue): this module no longer
 * computes a "water adequacy" relation (BELOW/WITHIN/ABOVE_RANGE) from
 * gross seasonal rainfall vs. FAO's whole-growing-period water need.
 * That comparison conflated a NISR statistical reporting window with an
 * unverified crop-growing period, and gross rainfall with plant-available
 * water - neither is a validated water-balance model. The engine now
 * presents historical climate evidence and the FAO reference range as
 * SEPARATE pieces of evidence, with no computed verdict between them.
 */

export type CropId = "maize" | "beans" | "sorghum" | "other" | "unknown";

export type Priority = "minimize_drought_risk" | "maximize_water_intensive_crop" | "balance";

export interface FarmerInputs {
  previousCrop: CropId;
  priority: Priority;
  selfReportedSoilNotes?: string;
  hasIrrigationAccess: boolean;
}

/** A reference range only - never compared numerically to rainfall by this engine. */
export interface CropWaterReference {
  cropLabel: string;
  minMm: number;
  maxMm: number;
  sourceId: string; // SOURCE_REGISTRY id
  growingPeriodCaveat: string;
}

export interface RotationOption {
  comparatorId: string;
  label: string;
  isIllustrativeOnly: boolean;
  sourceIds: string[]; // SOURCE_REGISTRY ids
  rotationRationale: string;
  applicabilityNote: string;
  /** null when no verified FAO range exists for the crop involved (e.g. "other"/"unknown"). */
  waterReference: CropWaterReference | null;
  irrigationNote: string;
  soilNote: string;
  /** Guidance tied to the farmer's stated priority - describes what to verify, never a suitability verdict. */
  priorityGuidance: string;
  missingInformation: string[];
  /** Concrete, evidence-based next steps - never a crop-success claim. */
  verifyBeforePlanting: string[];
}
