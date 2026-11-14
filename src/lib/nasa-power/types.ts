/**
 * NASA POWER's own documentation disagrees with itself on resolution: the
 * Daily API page's rate-limit examples say "0.5x0.5", but the Methodology
 * page states the native meteorological (MERRA-2/GEOS) grid is 0.5 deg lat
 * x 0.625 deg lon - not a square cell. We use the more specific
 * Methodology figure and model it as a pair, not a single isotropic
 * number, so the footprint is never misrepresented as square.
 * See research/02_dataset_registry.md's resolution correction (2026-11-14).
 */
export const POWER_GRID_RESOLUTION_DEG = { latDeg: 0.5, lonDeg: 0.625 } as const;

export interface ClimateObservation {
  source: "NASA_POWER";
  apiVersion: string;
  dataSources: string[]; // e.g. ["MERRA2","POWER"] or ["GEOSIT","POWER"] - from the live response, never assumed
  parameter: "T2M" | "T2M_MAX" | "T2M_MIN" | "PRECTOTCORR";
  units: string; // from the live response's `parameters` block, never hardcoded
  coordinate: { lat: number; lon: number };
  gridResolutionDeg: typeof POWER_GRID_RESOLUTION_DEG;
  date: string; // YYYYMMDD, POWER's native format; time_standard is LST per the live response
  timeStandard: string;
  value: number | null; // null when the raw value equals the fill sentinel - never coerced to 0
  retrievedAt: string; // ISO timestamp of the actual fetch
}

export interface ProvenanceSummary {
  source: "NASA_POWER";
  apiVersion: string;
  dataSources: string[];
  coordinate: { lat: number; lon: number };
  gridResolutionDeg: typeof POWER_GRID_RESOLUTION_DEG;
  timeStandard: string;
  requestedRange: { start: string; end: string };
  retrievedAt: string;
}

export interface ClimateSeriesResult {
  provenance: ProvenanceSummary;
  observations: ClimateObservation[];
}
