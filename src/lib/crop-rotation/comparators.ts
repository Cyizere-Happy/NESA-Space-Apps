import type { CropId, CropWaterReference, RotationOption } from "./types";

/**
 * FAO Table 14 (fao.org/4/s2022e/s2022e07.htm) - indicative whole-growing-
 * period water needs, explicitly called a "rough estimate" by FAO. These
 * are reference figures only; this module never compares them numerically
 * to observed rainfall. See SOURCE_REGISTRY "fao-crop-water-table14".
 */
const GROWING_PERIOD_CAVEAT =
  "This range covers a crop's whole growing period, which may be longer or shorter than the NISR reporting season used elsewhere on this page - treat as general reference, not a season-specific figure.";

export const FAO_WATER_REFERENCE: Record<Exclude<CropId, "other" | "unknown">, CropWaterReference> = {
  maize: { cropLabel: "maize", minMm: 500, maxMm: 800, sourceId: "fao-crop-water-table14", growingPeriodCaveat: GROWING_PERIOD_CAVEAT },
  beans: { cropLabel: "beans", minMm: 300, maxMm: 500, sourceId: "fao-crop-water-table14", growingPeriodCaveat: GROWING_PERIOD_CAVEAT },
  sorghum: {
    cropLabel: "sorghum/millet (FAO groups these together)",
    minMm: 450,
    maxMm: 650,
    sourceId: "fao-crop-water-table14",
    growingPeriodCaveat: GROWING_PERIOD_CAVEAT,
  },
};

export interface RotationComparatorDefinition {
  comparatorId: string;
  label: string;
  sourceIds: string[];
  rotationRationale: string;
  applicabilityNote: string;
  isIllustrativeOnly: boolean;
}

/**
 * Ratified comparator set (research/04_crop_rotation_evidence.md): the
 * original maize-beans-sorghum rotation assumption was not evidence-
 * backed. This is the corrected, cited set.
 */
export const ROTATION_COMPARATORS: RotationComparatorDefinition[] = [
  {
    comparatorId: "current_practice",
    label: "Your current practice",
    sourceIds: [],
    rotationRationale:
      "Whatever you currently grow - included as the mandatory baseline so every alternative is judged against real practice, never only against each other.",
    applicabilityNote: "Reflects your own reported situation; carries no external evidence beyond what you entered.",
    isIllustrativeOnly: false,
  },
  {
    comparatorId: "maize_beans_alternation",
    label: "Maize-beans seasonal alternation",
    sourceIds: ["rwanda-cip-maize-beans-alternation"],
    rotationRationale:
      "Alternating a cereal (maize) with a legume (beans) across seasons is widely described in general agronomy as supporting soil nitrogen and breaking pest/disease cycles. Secondary sources describe Rwanda's Crop Intensification Program as prioritizing this alternation.",
    applicabilityNote:
      "Sourced only from a secondary description of Rwanda's CIP, not an independently re-opened primary RAB document - treat as a plausible, cited option, not a confirmed official recommendation.",
    isIllustrativeOnly: false,
  },
  {
    comparatorId: "illustrative_legume_break",
    label: "Illustrative legume-break option",
    sourceIds: ["general-agronomy-legume-rotation-benefit"],
    rotationRationale:
      "Introducing an extended legume phase is a general agronomic strategy to rebuild soil nitrogen and interrupt cereal pest/disease cycles. No Rwanda- or Kayonza-specific quantified benefit was found in our research.",
    applicabilityNote: "Explicitly illustrative - a design choice for comparison, not an endorsed practice.",
    isIllustrativeOnly: true,
  },
];

export function cropForComparator(comparatorId: string, previousCrop: CropId): CropId {
  if (comparatorId === "current_practice") return previousCrop;
  if (comparatorId === "maize_beans_alternation") {
    return previousCrop === "beans" ? "maize" : "beans";
  }
  return "beans"; // illustrative_legume_break
}

export function waterReferenceFor(cropId: CropId): CropWaterReference | null {
  if (cropId === "other" || cropId === "unknown") return null;
  return FAO_WATER_REFERENCE[cropId];
}

export type { RotationOption };
