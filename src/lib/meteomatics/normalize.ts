import type { MeteomaticsResponse } from "./schema";

/**
 * Normalizes a raw Meteomatics response into the minimal shape the UI
 * needs. CORRECTED 2026-11-14 (P3): the raw response's `user` field (an
 * account identifier) and its full nested structure must never reach the
 * client - only this normalized shape does. precip_3h:mm is a
 * right-bounded accumulation (the value at timestamp T covers the 3
 * hours ENDING at T, per Meteomatics' own parameter documentation - see
 * SOURCE_REGISTRY "meteomatics-precipitation-params") - windowStartUtc is
 * computed as T minus the interval, never assumed to start at T.
 */

export interface TemperaturePoint {
  timestampUtc: string;
  valueC: number;
}

export interface PrecipitationWindow {
  windowStartUtc: string;
  windowEndUtc: string;
  valueMm: number;
}

export interface NormalizedOutlook {
  issuedAtUtc: string;
  retrievedAtUtc: string;
  locationLabel: string;
  temperature: TemperaturePoint[];
  precipitation: PrecipitationWindow[];
}

const PRECIP_WINDOW_HOURS = 3;

export function normalizeMeteomaticsResponse(
  raw: MeteomaticsResponse,
  retrievedAtUtc: string,
  locationLabel: string
): NormalizedOutlook {
  const tempSeries = raw.data.find((d) => d.parameter === "t_2m:C");
  const precipSeries = raw.data.find((d) => d.parameter === "precip_3h:mm");

  const temperature: TemperaturePoint[] = (tempSeries?.coordinates[0]?.dates ?? []).map((d) => ({
    timestampUtc: d.date,
    valueC: d.value,
  }));

  const precipitation: PrecipitationWindow[] = (precipSeries?.coordinates[0]?.dates ?? []).map((d) => {
    const windowEnd = new Date(d.date);
    const windowStart = new Date(windowEnd.getTime() - PRECIP_WINDOW_HOURS * 60 * 60 * 1000);
    return {
      windowStartUtc: windowStart.toISOString(),
      windowEndUtc: windowEnd.toISOString(),
      valueMm: d.value,
    };
  });

  return {
    issuedAtUtc: raw.dateGenerated,
    retrievedAtUtc,
    locationLabel,
    temperature,
    precipitation,
  };
}
