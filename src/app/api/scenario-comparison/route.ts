import { NextRequest, NextResponse } from "next/server";
import { PowerApiError } from "@/lib/nasa-power/client";
import type { SeasonId } from "@/lib/seasons/types";
import { buildClimateSummary } from "@/lib/climate-metrics/buildSummary";
import { runAllScenarios } from "@/lib/scenarios/scenarios";
import type { CropId, FarmerInputs, Priority } from "@/lib/crop-rotation/types";

const VALID_SEASON_IDS: SeasonId[] = ["A", "B", "C"];
const VALID_CROPS: CropId[] = ["maize", "beans", "sorghum", "other", "unknown"];
const VALID_PRIORITIES: Priority[] = ["minimize_drought_risk", "maximize_water_intensive_crop", "balance"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const seasonId = searchParams.get("seasonId") as SeasonId | null;
  const septemberYear = Number(searchParams.get("septemberYear"));
  const latitude = Number(searchParams.get("latitude") ?? "-1.88");
  const longitude = Number(searchParams.get("longitude") ?? "30.65");

  const previousCrop = (searchParams.get("previousCrop") ?? "unknown") as CropId;
  const priority = (searchParams.get("priority") ?? "balance") as Priority;
  const hasIrrigationAccess = searchParams.get("hasIrrigationAccess") === "true";
  const selfReportedSoilNotes = searchParams.get("soilNotes") ?? undefined;

  if (!seasonId || !VALID_SEASON_IDS.includes(seasonId) || !Number.isInteger(septemberYear)) {
    return NextResponse.json(
      { error: "Missing or invalid query params. Required: seasonId (A|B|C), septemberYear (integer)." },
      { status: 400 }
    );
  }
  if (!VALID_CROPS.includes(previousCrop)) {
    return NextResponse.json(
      { error: `Invalid previousCrop. Must be one of: ${VALID_CROPS.join(", ")}.` },
      { status: 400 }
    );
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    return NextResponse.json(
      { error: `Invalid priority. Must be one of: ${VALID_PRIORITIES.join(", ")}.` },
      { status: 400 }
    );
  }

  const farmerInputs: FarmerInputs = {
    previousCrop,
    priority,
    hasIrrigationAccess,
    selfReportedSoilNotes,
  };

  try {
    const summary = await buildClimateSummary({ seasonId, septemberYear, latitude, longitude });
    const scenarios = runAllScenarios(
      summary.metrics.precipTotalMm,
      summary.metrics.meanTempC,
      summary.metrics.longestDrySpellDays,
      farmerInputs
    );

    return NextResponse.json({
      seasonWindow: summary.seasonWindow,
      provenance: summary.provenance,
      footprintDescription: summary.footprintDescription,
      metrics: summary.metrics,
      dailyPrecipitation: summary.dailyPrecipitation,
      farmerInputs,
      scenarios,
    });
  } catch (err) {
    if (err instanceof PowerApiError) {
      return NextResponse.json({ error: err.message, dataAvailable: false }, { status: 502 });
    }
    return NextResponse.json({ error: "Unexpected server error", dataAvailable: false }, { status: 500 });
  }
}
