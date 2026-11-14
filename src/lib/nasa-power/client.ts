import { POWER_FILL_VALUE, POWER_PARAMETERS, powerResponseSchema, type PowerResponse } from "./schema";
import { POWER_GRID_RESOLUTION_DEG, type ClimateObservation, type ClimateSeriesResult } from "./types";

const POWER_BASE_URL = "https://power.larc.nasa.gov/api/temporal/daily/point";

export interface FetchPowerDailyArgs {
  latitude: number;
  longitude: number;
  /** YYYYMMDD */
  start: string;
  /** YYYYMMDD */
  end: string;
}

export class PowerApiError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "PowerApiError";
  }
}

/**
 * Fetches NASA POWER daily point data and returns a validated, typed,
 * provenance-rich result. Never fabricates a value: any raw value equal to
 * the response's own fill_value becomes `null`, not 0.
 *
 * Request shape verified live (see research/02_dataset_registry.md):
 * no API key required, max 20 parameters per point request (we use 4).
 */
export async function fetchPowerDaily(
  args: FetchPowerDailyArgs
): Promise<ClimateSeriesResult> {
  const url = new URL(POWER_BASE_URL);
  url.searchParams.set("parameters", POWER_PARAMETERS.join(","));
  url.searchParams.set("community", "AG");
  url.searchParams.set("longitude", String(args.longitude));
  url.searchParams.set("latitude", String(args.latitude));
  url.searchParams.set("start", args.start);
  url.searchParams.set("end", args.end);
  url.searchParams.set("format", "JSON");

  let response: Response;
  try {
    response = await fetch(url.toString(), { method: "GET" });
  } catch (err) {
    throw new PowerApiError("NASA POWER request failed (network error)", err);
  }

  if (!response.ok) {
    throw new PowerApiError(
      `NASA POWER request failed with HTTP ${response.status}`
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch (err) {
    throw new PowerApiError("NASA POWER response was not valid JSON", err);
  }

  const parsed = powerResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new PowerApiError(
      `NASA POWER response did not match the expected schema: ${parsed.error.message}`
    );
  }

  return toClimateSeriesResult(parsed.data, args);
}

export function toClimateSeriesResult(
  data: PowerResponse,
  args: FetchPowerDailyArgs
): ClimateSeriesResult {
  const retrievedAt = new Date().toISOString();
  const fillValue = data.header.fill_value ?? POWER_FILL_VALUE;

  const observations: ClimateObservation[] = [];
  for (const parameter of POWER_PARAMETERS) {
    const units = data.parameters[parameter]?.units;
    if (!units) {
      throw new PowerApiError(
        `NASA POWER response did not include units metadata for ${parameter}`
      );
    }
    const dailyValues = data.properties.parameter[parameter];
    for (const [date, rawValue] of Object.entries(dailyValues)) {
      observations.push({
        source: "NASA_POWER",
        apiVersion: data.header.api.version,
        dataSources: data.header.sources,
        parameter,
        units,
        coordinate: { lat: args.latitude, lon: args.longitude },
        gridResolutionDeg: POWER_GRID_RESOLUTION_DEG,
        date,
        timeStandard: data.header.time_standard,
        value: rawValue === fillValue ? null : rawValue,
        retrievedAt,
      });
    }
  }

  return {
    provenance: {
      source: "NASA_POWER",
      apiVersion: data.header.api.version,
      dataSources: data.header.sources,
      coordinate: { lat: args.latitude, lon: args.longitude },
      gridResolutionDeg: POWER_GRID_RESOLUTION_DEG,
      timeStandard: data.header.time_standard,
      requestedRange: { start: data.header.start, end: data.header.end },
      retrievedAt,
    },
    observations,
  };
}
