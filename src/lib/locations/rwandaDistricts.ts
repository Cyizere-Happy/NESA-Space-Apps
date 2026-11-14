/**
 * Rwanda's 30 districts with coordinates verified via live fetch of each
 * district's own Wikipedia page (GeoHack/infobox, GNS-sourced except
 * where noted) on 2026-11-14. These are low-precision placeholders
 * (rounded to the nearest arcminute in most cases, ~1-2km accuracy,
 * often the district's namesake town rather than a true centroid) - fine
 * for a "type a district, get an approximate pin" feature, NOT for
 * plot-level precision. This is disclosed to the user wherever a
 * district-derived coordinate is used instead of farmer-entered lat/lon.
 */
export interface District {
  name: string;
  province: "Eastern" | "Kigali City" | "Northern" | "Western" | "Southern";
  lat: number;
  lon: number;
  sourceNote: string;
}

export const RWANDA_DISTRICTS: District[] = [
  { name: "Kayonza", province: "Eastern", lat: -1.85, lon: 30.65, sourceNote: "GNS" },
  { name: "Nyagatare", province: "Eastern", lat: -1.3, lon: 30.333, sourceNote: "no source tag stated" },
  { name: "Gatsibo", province: "Eastern", lat: -1.6, lon: 30.45, sourceNote: "GNS" },
  { name: "Kirehe", province: "Eastern", lat: -2.25, lon: 30.733, sourceNote: "GNS" },
  { name: "Ngoma", province: "Eastern", lat: -2.183, lon: 30.467, sourceNote: "GNS" },
  { name: "Bugesera", province: "Eastern", lat: -2.205, lon: 30.145, sourceNote: "no source tag stated" },
  { name: "Rwamagana", province: "Eastern", lat: -1.967, lon: 30.35, sourceNote: "GNS" },
  { name: "Nyarugenge", province: "Kigali City", lat: -1.983, lon: 30.017, sourceNote: "GNS" },
  { name: "Gasabo", province: "Kigali City", lat: -1.883, lon: 30.133, sourceNote: "GNS" },
  { name: "Kicukiro", province: "Kigali City", lat: -2.0, lon: 30.15, sourceNote: "GNS" },
  { name: "Musanze", province: "Northern", lat: -1.5, lon: 29.6, sourceNote: "GNS" },
  { name: "Rulindo", province: "Northern", lat: -1.733, lon: 30.0, sourceNote: "GNS" },
  { name: "Burera", province: "Northern", lat: -1.4905, lon: 29.8104, sourceNote: "no source tag stated" },
  { name: "Gakenke", province: "Northern", lat: -1.7, lon: 29.783, sourceNote: "GNS" },
  { name: "Gicumbi", province: "Northern", lat: -1.617, lon: 30.117, sourceNote: "GNS" },
  { name: "Rubavu", province: "Western", lat: -1.683, lon: 29.333, sourceNote: "GNS" },
  { name: "Nyabihu", province: "Western", lat: -1.65, lon: 29.5, sourceNote: "GNS" },
  { name: "Karongi", province: "Western", lat: -2.151, lon: 29.395, sourceNote: "enwiki-uniquenames" },
  { name: "Ngororero", province: "Western", lat: -1.867, lon: 29.65, sourceNote: "GNS" },
  { name: "Nyamasheke", province: "Western", lat: -2.367, lon: 29.15, sourceNote: "GNS" },
  { name: "Rusizi", province: "Western", lat: -2.48333, lon: 28.89667, sourceNote: "no source tag stated" },
  { name: "Rutsiro", province: "Western", lat: -1.917, lon: 29.317, sourceNote: "GNS" },
  { name: "Huye", province: "Southern", lat: -2.517, lon: 29.7, sourceNote: "GNS" },
  { name: "Nyamagabe", province: "Southern", lat: -2.4, lon: 29.467, sourceNote: "GNS" },
  { name: "Gisagara", province: "Southern", lat: -2.617, lon: 29.85, sourceNote: "GNS" },
  { name: "Kamonyi", province: "Southern", lat: -2.0, lon: 29.9, sourceNote: "GNS" },
  { name: "Muhanga", province: "Southern", lat: -2.083, lon: 29.75, sourceNote: "GNS" },
  { name: "Nyanza", province: "Southern", lat: -2.5, lon: 29.5, sourceNote: "GNS" },
  { name: "Nyaruguru", province: "Southern", lat: -2.7, lon: 29.517, sourceNote: "GNS" },
  { name: "Ruhango", province: "Southern", lat: -2.2, lon: 29.767, sourceNote: "GNS" },
];

export function findDistrict(name: string): District | undefined {
  const normalized = name.trim().toLowerCase();
  return RWANDA_DISTRICTS.find((d) => d.name.toLowerCase() === normalized);
}

export interface ResolvedLocation {
  lat: number;
  lon: number;
  label: string;
  /** True when the coordinate came from a farmer-entered exact lat/lon, not a district lookup. */
  isExact: boolean;
}

/**
 * Resolves a location from either an explicit lat/lon (farmer-entered,
 * used exactly as given - no precision caveat needed, it's their own
 * point) or a district name (looked up in the verified table above, with
 * its low-precision caveat surfaced via `isExact: false`). Falls back to
 * the Kayonza pilot site if neither is given.
 */
export function resolveLocation(args: { latitude?: number; longitude?: number; districtName?: string }): ResolvedLocation {
  if (args.latitude !== undefined && args.longitude !== undefined && Number.isFinite(args.latitude) && Number.isFinite(args.longitude)) {
    return { lat: args.latitude, lon: args.longitude, label: `${args.latitude.toFixed(4)}, ${args.longitude.toFixed(4)}`, isExact: true };
  }
  if (args.districtName) {
    const district = findDistrict(args.districtName);
    if (district) {
      return { lat: district.lat, lon: district.lon, label: `${district.name} District (${district.province} Province)`, isExact: false };
    }
  }
  return { lat: -1.85, lon: 30.65, label: "Kayonza District (default pilot site)", isExact: false };
}
