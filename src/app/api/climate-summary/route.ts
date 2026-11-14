import { NextRequest, NextResponse } from "next/server";
import { PowerApiError } from "@/lib/nasa-power/client";
import type { SeasonId } from "@/lib/seasons/types";
import { buildClimateSummary } from "@/lib/climate-metrics/buildSummary";

const VALID_SEASON_IDS: SeasonId[] = ["A", "B", "C"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const seasonId = searchParams.get("seasonId") as SeasonId | null;
  const septemberYear = Number(searchParams.get("septemberYear"));
  const latitude = Number(searchParams.get("latitude") ?? "-1.88");
  const longitude = Number(searchParams.get("longitude") ?? "30.65");

  if (!seasonId || !VALID_SEASON_IDS.includes(seasonId) || !Number.isInteger(septemberYear)) {
    return NextResponse.json(
      {
        error:
          "Missing or invalid query params. Required: seasonId (A|B|C), septemberYear (integer, e.g. 2024). Optional: latitude, longitude.",
      },
      { status: 400 }
    );
  }

  try {
    const summary = await buildClimateSummary({ seasonId, septemberYear, latitude, longitude });
    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof PowerApiError) {
      return NextResponse.json({ error: err.message, dataAvailable: false }, { status: 502 });
    }
    return NextResponse.json({ error: "Unexpected server error", dataAvailable: false }, { status: 500 });
  }
}
