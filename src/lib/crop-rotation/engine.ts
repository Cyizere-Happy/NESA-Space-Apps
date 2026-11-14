import type { SeasonalAggregate } from "../climate-metrics/types";
import { cropForComparator, ROTATION_COMPARATORS, waterReferenceFor } from "./comparators";
import type { FarmerInputs, Priority, RotationOption } from "./types";

/**
 * CORRECTED 2026-11-14 (P0): deterministic, auditable crop-rotation
 * comparison. Produces evidence and a verify-before-planting checklist -
 * never a suitability percentage, yield prediction, water deficit, or
 * ranking. Historical rainfall and the FAO reference range are reported
 * as separate facts; this engine does not compute or imply a relation
 * between them (no validated water-balance model exists for that).
 */

export interface ClimateEvidenceBundle {
  precipTotalMm: SeasonalAggregate;
  longestDrySpellDays: SeasonalAggregate;
}

function describeDrySpell(aggregate: SeasonalAggregate): string | null {
  if (aggregate.status === "COMPLETE") {
    return aggregate.value === 0
      ? `No dry spell of ${aggregate.thresholdUsed ?? 1}+ consecutive low-rainfall days was observed this season.`
      : `The longest observed dry spell this season was ${aggregate.value} consecutive day(s) below ${aggregate.thresholdUsed ?? 1}mm/day.`;
  }
  if (aggregate.status === "INCOMPLETE") {
    return `Dry-spell data is incomplete (${aggregate.validDays} of ${aggregate.expectedDays} days observed) - treat with caution.`;
  }
  return null;
}

function priorityGuidance(priority: Priority, drySpellNote: string | null, hasIrrigationAccess: boolean): string {
  const base =
    priority === "minimize_drought_risk"
      ? "You indicated minimizing drought risk matters most."
      : priority === "maximize_water_intensive_crop"
        ? "You indicated you want to prioritize a more water-intensive option."
        : "You indicated a balanced priority.";

  const irrigationClause = hasIrrigationAccess
    ? "Since you have irrigation access, a dry spell may be partly manageable - confirm your irrigation capacity covers the period shown."
    : "Since you reported no irrigation access, any dry spell relies entirely on natural rainfall - this is the figure most worth re-checking before planting.";

  return [base, drySpellNote, irrigationClause].filter(Boolean).join(" ");
}

function buildVerifyChecklist(args: {
  farmerInputs: FarmerInputs;
  climateDataSufficient: boolean;
  waterReferenceAvailable: boolean;
}): string[] {
  const items: string[] = [
    "Confirm this comparison with a local agronomist or RAB extension worker before finalizing any planting decision.",
  ];
  if (!args.farmerInputs.selfReportedSoilNotes) {
    items.push("Get your plot's soil assessed (e.g. via RAB/RwaSIS where available) - this tool never infers soil quality from location.");
  }
  if (args.farmerInputs.previousCrop === "unknown") {
    items.push("Record what you actually grew last season so future comparisons can use your real baseline instead of a limited, crop-agnostic comparison.");
  }
  if (!args.climateDataSufficient) {
    items.push("Re-run this comparison once a full season of NASA climate data is available - the current data is incomplete.");
  }
  if (!args.waterReferenceAvailable) {
    items.push("No FAO water-need reference is available for this crop in our research - seek a local or crop-specific source.");
  }
  if (!args.farmerInputs.hasIrrigationAccess) {
    items.push("Check what in-season water sources (storage, nearby schemes) might be available if a dry spell occurs.");
  }
  return items;
}

export function buildRotationOptions(
  climate: ClimateEvidenceBundle,
  farmerInputs: FarmerInputs
): RotationOption[] {
  const drySpellNote = describeDrySpell(climate.longestDrySpellDays);
  const climateDataSufficient = climate.precipTotalMm.status === "COMPLETE";

  return ROTATION_COMPARATORS.map((def) => {
    const cropId = cropForComparator(def.comparatorId, farmerInputs.previousCrop);
    const waterReference = waterReferenceFor(cropId);

    const missingInformation: string[] = [];
    if (!farmerInputs.selfReportedSoilNotes) {
      missingInformation.push("No self-reported soil notes provided - soil suitability is not assessed (never inferred from coordinates alone).");
    }
    if (farmerInputs.previousCrop === "unknown" && def.comparatorId === "current_practice") {
      missingInformation.push("Previous crop was not reported - this comparator shows a crop-agnostic baseline only, not your real practice.");
    }
    if (!waterReference) {
      missingInformation.push(`No verified FAO water-need reference is available for "${cropId}".`);
    }
    if (!climateDataSufficient) {
      missingInformation.push(
        `Seasonal rainfall data is ${climate.precipTotalMm.status} - climate evidence for this comparison is limited.`
      );
    }

    const soilNote = farmerInputs.selfReportedSoilNotes
      ? `Farmer-reported soil notes: "${farmerInputs.selfReportedSoilNotes}" (self-reported, not satellite- or lab-verified).`
      : "No soil information provided. Soil quality is never inferred from location alone.";

    const irrigationNote = farmerInputs.hasIrrigationAccess
      ? "You reported irrigation access - this may help offset a dry spell, though we do not quantify by how much (no validated water-balance model)."
      : "You reported no irrigation access - any dry spell relies entirely on natural rainfall.";

    return {
      comparatorId: def.comparatorId,
      label: def.label,
      isIllustrativeOnly: def.isIllustrativeOnly,
      sourceIds: def.sourceIds,
      rotationRationale: def.rotationRationale,
      applicabilityNote: def.applicabilityNote,
      waterReference,
      irrigationNote,
      soilNote,
      priorityGuidance: priorityGuidance(farmerInputs.priority, drySpellNote, farmerInputs.hasIrrigationAccess),
      missingInformation,
      verifyBeforePlanting: buildVerifyChecklist({
        farmerInputs,
        climateDataSufficient,
        waterReferenceAvailable: waterReference !== null,
      }),
    };
  });
}
