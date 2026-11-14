/**
 * Typed, public-facing source registry. Every entry was independently
 * verified via a live fetch during this project's research/implementation
 * (dates below), not reconstructed from memory. Internal research/*.md
 * files are NOT cited to the end user anywhere in the UI - they are
 * working notes; this registry is the public evidence trail.
 *
 * `evidenceTier`:
 *  - PRIMARY_VERIFIED: fetched directly from the organization's own page.
 *  - SECONDARY_UNVERIFIED: described only via a secondary source (e.g. a
 *    search-engine summary of a program), not independently re-opened
 *    from a primary document. Never presented as an official endorsement.
 */
export type EvidenceTier = "PRIMARY_VERIFIED" | "SECONDARY_UNVERIFIED";

export interface SourceEntry {
  id: string;
  organization: string;
  title: string;
  url: string | null; // null only for SECONDARY_UNVERIFIED entries with no single verifiable primary URL
  accessedOrPublished: string; // ISO date
  versionOrProduct?: string;
  supportedClaim: string;
  relatedMetricOrRule: string;
  evidenceTier: EvidenceTier;
}

export const SOURCE_REGISTRY: SourceEntry[] = [
  {
    id: "nasa-power-daily-api",
    organization: "NASA",
    title: "POWER Daily API documentation",
    url: "https://power.larc.nasa.gov/docs/services/api/temporal/daily/",
    accessedOrPublished: "2026-11-14",
    versionOrProduct: "POWER Daily API v2.10.3",
    supportedClaim: "Request shape, parameter availability, and general access terms for NASA POWER daily point data.",
    relatedMetricOrRule: "All NASA climate evidence (seasonal rainfall, temperature, dry-spell count)",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "nasa-power-methodology",
    organization: "NASA",
    title: "POWER Methodology (native grid resolution)",
    url: "https://power.larc.nasa.gov/docs/methodology/",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Native meteorological grid is 0.5 deg latitude x 0.625 deg longitude, not a square cell.",
    relatedMetricOrRule: "Grid-footprint disclosure shown with every climate evidence figure",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "fao-crop-water-table14",
    organization: "FAO (Food and Agriculture Organization of the United Nations)",
    title: "Crop water requirements and drought sensitivity, Table 14 (whole-growing-period)",
    url: "https://www.fao.org/4/s2022e/s2022e07.htm",
    accessedOrPublished: "2026-11-14",
    supportedClaim:
      "Full table verified (20 rows): indicative water-need ranges (mm, whole growing period) AND a drought-sensitivity rating (low/low-medium/medium-high/high) per crop. Used here for maize, beans, sorghum/millet, potato, rice (paddy), soybean, and peanut - the Rwanda-relevant crops this table covers. FAO itself calls the water-need figures a rough estimate.",
    relatedMetricOrRule: "Crop water reference range and drought-sensitivity score factor for every candidate crop",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "wikipedia-rwanda-districts",
    organization: "Wikipedia (GeoNames/GNS-sourced coordinates, via each district's own infobox)",
    title: "Rwanda district coordinates (all 30 districts)",
    url: "https://en.wikipedia.org/wiki/Districts_of_Rwanda",
    accessedOrPublished: "2026-11-14",
    supportedClaim:
      "District-level coordinates for all 30 Rwandan districts, fetched individually from each district's Wikipedia page. These are low-precision placeholders (~1-2km, often a district's namesake town rather than a true centroid) - adequate for selecting an approximate NASA POWER grid cell, not for plot-level precision.",
    relatedMetricOrRule: "District-name location lookup (farmer-entered exact coordinates are used directly instead, when provided)",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "nisr-seasonal-survey-2024-25",
    organization: "NISR (National Institute of Statistics of Rwanda)",
    title: "Seasonal Agricultural Survey 2024/2025 - microdata catalogue",
    url: "https://www.microdata.statistics.gov.rw/index.php/catalog/124/overview",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Season A = Sep-Feb, Season B = Mar-Jun, Season C = Jul-Sep for agricultural year 2024/25.",
    relatedMetricOrRule: "Season A/B/C window definitions",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "nasa-spaceapps-discussion-1827",
    organization: "NASA Space Apps Global Organizers Team",
    title: "GitHub discussion #1827 - project start timing",
    url: "https://github.com/nasa/spaceapps/discussions/1827",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Teams may research/plan before the hackathon's official start; implementation before the 9am local start can lead to disqualification.",
    relatedMetricOrRule: "Project timeline compliance (not a scientific calculation)",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "nasa-spaceapps-discussion-1849",
    organization: "NASA Space Apps Global Organizers Team",
    title: "GitHub discussion #1849 - AI-tool disclosure and dataset eligibility",
    url: "https://github.com/nasa/spaceapps/discussions/1849",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "AI-generated images/video need a visible watermark; AI-assisted code/data/audio need descriptive-text acknowledgement. At least one NASA dataset from the challenge's Resources list is required for Global Award eligibility.",
    relatedMetricOrRule: "AI-tool disclosure statement; NASA-dataset eligibility note",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "meteomatics-getting-started",
    organization: "Meteomatics AG",
    title: "Meteomatics Weather API - Getting Started",
    url: "https://www.meteomatics.com/en/api/getting-started/",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Request URL pattern, authentication method, and response format for the Meteomatics Weather API.",
    relatedMetricOrRule: "Farm Weather Outlook (optional forecast)",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "meteomatics-precipitation-params",
    organization: "Meteomatics AG",
    title: "Meteomatics precipitation parameter reference",
    url: "https://www.meteomatics.com/en/api/available-parameters/weather-parameter/precipitation/",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "precip_<interval>:<unit> parameters accumulate precipitation over the stated interval, ending at the given timestamp (right-bounded).",
    relatedMetricOrRule: "Precipitation forecast chart windowing",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "wikipedia-kayonza-district",
    organization: "Wikipedia (GeoNames-sourced coordinates)",
    title: "Kayonza District",
    url: "https://en.wikipedia.org/wiki/Kayonza_District",
    accessedOrPublished: "2026-11-14",
    supportedClaim: "District-center coordinates: 1 deg 51' S, 30 deg 39' E (-1.850, 30.650).",
    relatedMetricOrRule: "Pilot location coordinates",
    evidenceTier: "PRIMARY_VERIFIED",
  },
  {
    id: "rwanda-cip-maize-beans-alternation",
    organization: "Rwanda Crop Intensification Program (CIP) - described via secondary sources",
    title: "Season-alternation of sole-cropped maize and beans",
    url: null,
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Secondary-source descriptions indicate Rwanda's CIP prioritizes alternating maize and beans by season over older intercropping/sorghum-based approaches.",
    relatedMetricOrRule: "Maize-beans seasonal alternation rotation option",
    evidenceTier: "SECONDARY_UNVERIFIED",
  },
  {
    id: "general-soil-science-texture-drainage",
    organization: "General soil-science reference (not Rwanda-specific, not a dataset)",
    title: "Soil texture and drainage effects on plant-available water",
    url: null,
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Textbook soil-science principles: sandy soils drain quickly and hold less plant-available water than loamy/clay soils; poorly-drained clay soils are more prone to waterlogging under high rainfall. These are general principles applied to a farmer's self-reported soil profile, never a measured value.",
    relatedMetricOrRule: "Soil-derived constraints in the rotation comparison",
    evidenceTier: "SECONDARY_UNVERIFIED",
  },
  {
    id: "general-agronomy-monoculture-risk",
    organization: "General agronomic literature (not Rwanda-specific)",
    title: "Repeated monoculture and pest/disease/soil-depletion risk",
    url: null,
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Widely described general principle that repeatedly growing the same crop in consecutive seasons raises pest, disease, and soil-nutrient-depletion risk compared to rotating crop families. No Rwanda- or Kayonza-specific quantified figure was found.",
    relatedMetricOrRule: "Rotation-history score factor (penalizes a 2nd/3rd consecutive repeat)",
    evidenceTier: "SECONDARY_UNVERIFIED",
  },
  {
    id: "general-agronomy-legume-rotation-benefit",
    organization: "General agronomic literature (not Rwanda-specific)",
    title: "Legume nitrogen fixation and cereal rotation benefit",
    url: null,
    accessedOrPublished: "2026-11-14",
    supportedClaim: "Widely described general principle that rotating a cereal with a legume supports soil nitrogen and interrupts pest/disease cycles. No Rwanda- or Kayonza-specific quantified benefit was found.",
    relatedMetricOrRule: "Illustrative legume-break rotation option",
    evidenceTier: "SECONDARY_UNVERIFIED",
  },
];

export function getSource(id: string): SourceEntry | undefined {
  return SOURCE_REGISTRY.find((s) => s.id === id);
}

export function getSources(ids: string[]): SourceEntry[] {
  return ids.map((id) => {
    const found = getSource(id);
    if (!found) throw new Error(`Unknown source id "${id}" - add it to SOURCE_REGISTRY before citing it.`);
    return found;
  });
}
