import { NextRequest, NextResponse } from "next/server";
import { PowerApiError } from "@/lib/nasa-power/client";
import type { SeasonId } from "@/lib/seasons/types";
import { buildClimateSummary } from "@/lib/climate-metrics/buildSummary";
import { runAllScenarios } from "@/lib/scenarios/scenarios";
import type { CropHistoryEntry, Drainage, FarmerInputs, Priority, SoilTexture } from "@/lib/crop-rotation/types";
import { resolveLocation } from "@/lib/locations/rwandaDistricts";

const VALID_SEASON_IDS: SeasonId[] = ["A", "B", "C"];
const VALID_CROP_HISTORY: CropHistoryEntry[] = ["maize", "beans", "sorghum", "potato", "rice", "soybean", "peanut", "other", "unknown"];
const VALID_PRIORITIES: Priority[] = ["minimize_drought_risk", "maximize_water_intensive_crop", "balance"];
const VALID_TEXTURES: SoilTexture[] = ["sandy", "loamy", "clay", "unknown"];
const VALID_DRAINAGE: Drainage[] = ["poor", "moderate", "good", "unknown"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const seasonId = searchParams.get("seasonId") as SeasonId | null;
  const septemberYear = Number(searchParams.get("septemberYear"));

  const latitudeParam = searchParams.get("latitude");
  const longitudeParam = searchParams.get("longitude");
  const districtName = searchParams.get("district") ?? undefined;
  const location = resolveLocation({
    latitude: latitudeParam !== null ? Number(latitudeParam) : undefined,
    longitude: longitudeParam !== null ? Number(longitudeParam) : undefined,
    districtName,
  });

  const cropHistoryRaw = searchParams.get("cropHistory"); // comma-separated, most recent first, e.g. "maize,beans"
  const cropHistory: CropHistoryEntry[] = (cropHistoryRaw ? cropHistoryRaw.split(",") : []).filter((c): c is CropHistoryEntry =>
    VALID_CROP_HISTORY.includes(c as CropHistoryEntry)
  );

  const priority = (searchParams.get("priority") ?? "balance") as Priority;
  const hasIrrigationAccess = searchParams.get("hasIrrigationAccess") === "true";
  const soilTexture = (searchParams.get("soilTexture") ?? "unknown") as SoilTexture;
  const drainage = (searchParams.get("drainage") ?? "unknown") as Drainage;
  const additionalConstraints = searchParams.get("additionalConstraints") ?? undefined;

  if (!seasonId || !VALID_SEASON_IDS.includes(seasonId) || !Number.isInteger(septemberYear)) {
    return NextResponse.json(
      { error: "Missing or invalid query params. Required: seasonId (A|B|C), septemberYear (integer)." },
      { status: 400 }
    );
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    return NextResponse.json({ error: `Invalid priority. Must be one of: ${VALID_PRIORITIES.join(", ")}.` }, { status: 400 });
  }
  if (!VALID_TEXTURES.includes(soilTexture)) {
    return NextResponse.json({ error: `Invalid soilTexture. Must be one of: ${VALID_TEXTURES.join(", ")}.` }, { status: 400 });
  }
  if (!VALID_DRAINAGE.includes(drainage)) {
    return NextResponse.json({ error: `Invalid drainage. Must be one of: ${VALID_DRAINAGE.join(", ")}.` }, { status: 400 });
  }

  const farmerInputs: FarmerInputs = {
    cropHistory,
    priority,
    hasIrrigationAccess,
    soil: { texture: soilTexture, drainage, additionalConstraints },
  };

  try {
    const summary = await buildClimateSummary({ seasonId, septemberYear, latitude: location.lat, longitude: location.lon });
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
      location,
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
