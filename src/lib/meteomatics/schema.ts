import { z } from "zod";

/**
 * Shape per Meteomatics' JSON response docs
 * (https://www.meteomatics.com/en/api/response/json/, verified 2026-11-14
 * via live fetch - NOT tested against a real account response, since no
 * credentials were available in this environment). Re-verify against a
 * real response before relying on this in production.
 */
export const meteomaticsResponseSchema = z.object({
  version: z.string(),
  user: z.string(),
  dateGenerated: z.string(),
  status: z.string(),
  data: z.array(
    z.object({
      parameter: z.string(),
      coordinates: z.array(
        z.object({
          lat: z.number(),
          lon: z.number(),
          dates: z.array(
            z.object({
              date: z.string(),
              value: z.number(),
            })
          ),
        })
      ),
    })
  ),
});

export type MeteomaticsResponse = z.infer<typeof meteomaticsResponseSchema>;
