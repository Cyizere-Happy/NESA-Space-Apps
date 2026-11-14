import { z } from "zod";

/**
 * Shape verified against two real NASA POWER Daily API responses captured
 * 2026-11-14 (see fixtures/). Field names, nesting, and header keys are
 * exactly what the live API returned - not inferred from docs alone.
 */
export const POWER_PARAMETERS = ["T2M", "T2M_MAX", "T2M_MIN", "PRECTOTCORR"] as const;
export type PowerParameter = (typeof POWER_PARAMETERS)[number];

/** The live response uses this exact value for a missing/not-yet-available day. */
export const POWER_FILL_VALUE = -999;

const dailyValuesSchema = z.record(z.string(), z.number());

export const powerResponseSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.object({
    type: z.literal("Point"),
    coordinates: z.tuple([z.number(), z.number(), z.number()]),
  }),
  properties: z.object({
    parameter: z.object({
      T2M: dailyValuesSchema,
      T2M_MAX: dailyValuesSchema,
      T2M_MIN: dailyValuesSchema,
      PRECTOTCORR: dailyValuesSchema,
    }),
  }),
  header: z.object({
    title: z.string(),
    api: z.object({ version: z.string(), name: z.string() }),
    // Observed to vary: ["MERRA2","POWER"] for reanalyzed history,
    // ["GEOSIT","POWER"] for near-real-time days not yet reanalyzed.
    sources: z.array(z.string()),
    fill_value: z.number(),
    time_standard: z.string(),
    start: z.string(),
    end: z.string(),
  }),
  parameters: z.record(
    z.string(),
    z.object({ units: z.string(), longname: z.string() })
  ),
});

export type PowerResponse = z.infer<typeof powerResponseSchema>;
