import { fetchPowerDaily } from "../nasa-power/client";
import { POWER_GRID_RESOLUTION_DEG } from "../nasa-power/types";
import { buildSeasonWindow } from "../seasons/windows";
import type { SeasonId } from "../seasons/types";
import { highHeatDayCount, longestDrySpell, rainyDayCount, seasonalMeanTemp, seasonalPrecipTotal } from "./aggregate";

/**
 * Shared by /api/climate-summary and /api/scenario-comparison so the
 * NASA fetch + season-window + metrics logic exists in exactly one place.
 * Extracted 2026-11-14 during Slice C/D work without changing
 * /api/climate-summary's existing response shape - see git history.
 */

/**
 * Approximate latitude degree length; longitude scaled by cos(latitude).
 * See research/02_dataset_registry.md's 2026-11-14 resolution correction:
 * NASA's own docs disagree (Daily API page says 0.5x0.5, Methodology page
 * says 0.5 lat x 0.625 lon for meteorological data) - we use the more
 * specific Methodology figure and report both as a non-square footprint.
 */
export function describeFootprintKm(latitude: number): string {
  const kmPerDegLat = 111.32;
  const nsKm = POWER_GRID_RESOLUTION_DEG.latDeg * kmPerDegLat;
  const ewKm = POWER_GRID_RESOLUTION_DEG.lonDeg * kmPerDegLat * Math.cos((latitude * Math.PI) / 180);
  return `~${nsKm.toFixed(0)} km (N-S) x ~${ewKm.toFixed(0)} km (E-W) at this latitude`;
}

export interface ClimateSummaryArgs {
  seasonId: SeasonId;
  septemberYear: number;
  latitude: number;
  longitude: number;
}

export async function buildClimateSummary(args: ClimateSummaryArgs) {
  const seasonWindow = buildSeasonWindow(args.seasonId, args.septemberYear);
  const start = seasonWindow.startDate.replaceAll("-", "");
  const end = seasonWindow.endDate.replaceAll("-", "");

  const { provenance, observations } = await fetchPowerDaily({
    latitude: args.latitude,
    longitude: args.longitude,
    start,
    end,
  });

  const metrics = {
    precipTotalMm: seasonalPrecipTotal(observations, seasonWindow),
    meanTempC: seasonalMeanTemp(observations, seasonWindow),
    rainyDayCount: rainyDayCount(observations, seasonWindow),
    longestDrySpellDays: longestDrySpell(observations, seasonWindow),
    highHeatDayCount: highHeatDayCount(),
  };

  const dailyPrecipitation = observations
    .filter((o) => o.parameter === "PRECTOTCORR")
    .map((o) => ({ date: o.date, value: o.value }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    seasonWindow,
    provenance,
    footprintDescription: describeFootprintKm(args.latitude),
    metrics,
    dailyPrecipitation,
  };
}
