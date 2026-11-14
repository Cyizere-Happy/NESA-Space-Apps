/**
 * Isolated, optional Meteomatics integration. DISABLED BY DEFAULT.
 * Credentials are read only from server-side environment variables -
 * never requested in chat, never hardcoded, never sent to the client.
 * See .env.local.example and research/00_rules_and_challenge_traceability.md.
 */
export interface MeteomaticsConfig {
  enabled: boolean;
  username: string;
  password: string;
}

export function getMeteomaticsConfig(): MeteomaticsConfig {
  const enabled = process.env.METEOMATICS_ENABLED === "true";
  const username = process.env.METEOMATICS_USERNAME ?? "";
  const password = process.env.METEOMATICS_PASSWORD ?? "";
  return { enabled, username, password };
}

/** True only when explicitly enabled AND both credentials are present - never partially configured. */
export function isMeteomaticsEnabled(config: MeteomaticsConfig = getMeteomaticsConfig()): boolean {
  return config.enabled && config.username.length > 0 && config.password.length > 0;
}

/**
 * Parameters proven real/documented and in scope for the initial
 * integration test, per https://www.meteomatics.com/en/api/getting-started/
 * (verified 2026-11-14).
 */
export const METEOMATICS_CORE_PARAMETERS = ["t_2m:C", "precip_3h:mm"] as const;

/**
 * Confirmed real/documented parameter strings (Soil Parameters page,
 * verified 2026-11-14) but explicitly NOT used until basic access with
 * the core parameters above has been proven against a real account - per
 * the user's instruction not to assume these are included in the account
 * or scientifically reliable at farm scale.
 */
export const METEOMATICS_SOIL_PARAMETERS_UNVERIFIED = [
  "soil_moisture_index_-15cm:idx",
  "volumetric_soil_water_-15cm:m3m3",
] as const;

export type MeteomaticsParameter =
  | (typeof METEOMATICS_CORE_PARAMETERS)[number]
  | (typeof METEOMATICS_SOIL_PARAMETERS_UNVERIFIED)[number];

export const METEOMATICS_ALLOWED_PARAMETERS: readonly string[] = [
  ...METEOMATICS_CORE_PARAMETERS,
  ...METEOMATICS_SOIL_PARAMETERS_UNVERIFIED,
];
