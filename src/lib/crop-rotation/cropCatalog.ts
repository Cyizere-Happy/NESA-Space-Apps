import type { CropId, CropWaterReference } from "./types";

/**
 * Full catalog of crops this app can score - exactly the crops verified
 * present in FAO Table 14 (fao.org/4/s2022e/s2022e07.htm, fetched
 * 2026-11-14) AND relevant to Rwandan agriculture. Cassava, sweet
 * potato, and banana were checked and are NOT in that table, so they are
 * deliberately excluded rather than guessed. Water-need ranges and
 * drought-sensitivity ratings are both taken directly from the same
 * verified table row per crop - never fabricated or inferred.
 */
export const CROP_CATALOG: Record<CropId, CropWaterReference> = {
  maize: { cropLabel: "Maize", minMm: 500, maxMm: 800, droughtSensitivity: "medium-high", sourceId: "fao-crop-water-table14" },
  beans: { cropLabel: "Beans", minMm: 300, maxMm: 500, droughtSensitivity: "medium-high", sourceId: "fao-crop-water-table14" },
  sorghum: { cropLabel: "Sorghum/Millet", minMm: 450, maxMm: 650, droughtSensitivity: "low", sourceId: "fao-crop-water-table14" },
  potato: { cropLabel: "Potato (Irish potato)", minMm: 500, maxMm: 700, droughtSensitivity: "high", sourceId: "fao-crop-water-table14" },
  rice: { cropLabel: "Rice (paddy)", minMm: 450, maxMm: 700, droughtSensitivity: "high", sourceId: "fao-crop-water-table14" },
  soybean: { cropLabel: "Soybean", minMm: 450, maxMm: 700, droughtSensitivity: "low-medium", sourceId: "fao-crop-water-table14" },
  peanut: { cropLabel: "Peanut (groundnut)", minMm: 500, maxMm: 700, droughtSensitivity: "low-medium", sourceId: "fao-crop-water-table14" },
};

export const CROP_IDS: CropId[] = ["maize", "beans", "sorghum", "potato", "rice", "soybean", "peanut"];

/** General cereal/legume family grouping, used only for the rotation-benefit score factor - not a water or drought claim. */
export const LEGUME_CROPS: CropId[] = ["beans", "soybean", "peanut"];

export function isLegume(cropId: CropId): boolean {
  return LEGUME_CROPS.includes(cropId);
}
