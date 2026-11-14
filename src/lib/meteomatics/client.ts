import { getMeteomaticsConfig, isMeteomaticsEnabled, METEOMATICS_ALLOWED_PARAMETERS } from "./config";
import { meteomaticsResponseSchema, type MeteomaticsResponse } from "./schema";

/**
 * Isolated, optional Meteomatics client. NEVER tested against the real
 * API in this environment - no credentials were requested or available.
 * Built strictly against Meteomatics' documented request/response shape
 * (https://www.meteomatics.com/en/api/getting-started/ and linked pages,
 * verified via live fetch 2026-11-14). Re-verify against a real account
 * before relying on this in production - see research/10_risk_register.md.
 */

const METEOMATICS_BASE_URL = "https://api.meteomatics.com";
/** Simple global throttle so a bug elsewhere can't hammer the account's request limit. */
const MIN_INTERVAL_MS = 2000;
const CACHE_TTL_MS = 10 * 60 * 1000;

let lastRequestAt = 0;
const cache = new Map<string, { expiresAt: number; data: MeteomaticsResponse }>();

export class MeteomaticsDisabledError extends Error {
  constructor() {
    super(
      "Meteomatics integration is disabled or not configured (set METEOMATICS_ENABLED=true and real credentials in server env vars)."
    );
    this.name = "MeteomaticsDisabledError";
  }
}

export class MeteomaticsApiError extends Error {
  constructor(message: string, public readonly httpStatus?: number) {
    super(message);
    this.name = "MeteomaticsApiError";
  }
}

export interface MeteomaticsRequestArgs {
  /** Must each be present in METEOMATICS_ALLOWED_PARAMETERS - anything else is refused. */
  parameters: string[];
  /** ISO 8601 instant, or a Meteomatics range: "start--end:ISO8601period". */
  validDateTime: string;
  latitude: number;
  longitude: number;
}

function assertAllowedParameters(parameters: string[]): void {
  for (const p of parameters) {
    if (!METEOMATICS_ALLOWED_PARAMETERS.includes(p)) {
      throw new MeteomaticsApiError(
        `Parameter "${p}" is not in the explicit allow-list - refusing to request an unreviewed parameter.`
      );
    }
  }
}

/**
 * Fetches Meteomatics data if, and only if, the integration is enabled
 * and configured via server-side env vars. The Authorization header,
 * username, and password are never logged or included in any thrown
 * error message - only generic, credential-free descriptions are.
 * Throws MeteomaticsDisabledError when not configured; callers must
 * treat that as an expected, inert state, not a failure.
 */
export async function fetchMeteomatics(args: MeteomaticsRequestArgs): Promise<MeteomaticsResponse> {
  const config = getMeteomaticsConfig();
  if (!isMeteomaticsEnabled(config)) {
    throw new MeteomaticsDisabledError();
  }

  assertAllowedParameters(args.parameters);

  const cacheKey = JSON.stringify(args);
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const now = Date.now();
  if (now - lastRequestAt < MIN_INTERVAL_MS) {
    throw new MeteomaticsApiError(
      "Request throttled client-side to protect the account's request limit - try again in a moment."
    );
  }
  lastRequestAt = now;

  const url = `${METEOMATICS_BASE_URL}/${encodeURIComponent(args.validDateTime)}/${args.parameters.join(",")}/${args.latitude},${args.longitude}/json`;
  const authHeader = "Basic " + Buffer.from(`${config.username}:${config.password}`).toString("base64");

  let response: Response;
  try {
    response = await fetch(url, { headers: { Authorization: authHeader } });
  } catch {
    throw new MeteomaticsApiError("Meteomatics request failed (network error).");
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new MeteomaticsApiError(
        "Meteomatics authentication failed - check the server-side credentials (not shown here).",
        response.status
      );
    }
    if (response.status === 429) {
      throw new MeteomaticsApiError("Meteomatics rate limit reached (limits of license reached) - try again later.", 429);
    }
    throw new MeteomaticsApiError(`Meteomatics request failed with HTTP ${response.status}.`, response.status);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new MeteomaticsApiError("Meteomatics response was not valid JSON.");
  }

  const parsed = meteomaticsResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new MeteomaticsApiError(`Meteomatics response did not match the expected schema: ${parsed.error.message}`);
  }

  cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: parsed.data });
  return parsed.data;
}
