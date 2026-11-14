import type { SeasonId, SeasonWindow } from "./types";

/**
 * NISR Seasonal Agricultural Survey 2024/2025 microdata catalogue
 * (accessed 2026-11-14): "Season A, starting from September 2024 to
 * February 2025, Season B starting from March to June 2025, and Season C
 * starting from July to September 2025."
 * https://www.microdata.statistics.gov.rw/index.php/catalog/124/overview
 *
 * Season C's exact month range has varied across NISR documents in other
 * years (2019 metadata: Jul-Aug; 2017: Aug-Sep) - see
 * research/01_rwanda_problem_and_users.md. This module hardcodes the
 * 2024/25 definition only; a different agricultural year's Season C
 * boundary must be re-sourced, not assumed to generalize.
 */
const NISR_2024_25_SOURCE =
  "NISR Seasonal Agricultural Survey 2024/2025 microdata catalogue (accessed 2026-11-14): https://www.microdata.statistics.gov.rw/index.php/catalog/124/overview";

function lastDayOfMonth(year: number, month1to12: number): string {
  // Day 0 of the *next* month is the last day of this month - correctly
  // handles leap Februaries without a hardcoded 28/29 table.
  const d = new Date(Date.UTC(year, month1to12, 0));
  return d.toISOString().slice(0, 10);
}

/**
 * Builds a season window for the agricultural year starting September of
 * `septemberYear`. E.g. buildSeasonWindow("A", 2024) -> ag-year "2024/25",
 * Sep 2024 - Feb 2025.
 */
export function buildSeasonWindow(seasonId: SeasonId, septemberYear: number): SeasonWindow {
  const y = septemberYear;
  const agriculturalYear = `${y}/${String(y + 1).slice(2)}`;
  const base = {
    agriculturalYear,
    definitionSource: NISR_2024_25_SOURCE,
    isStatisticalReportingPeriod: true as const,
  };

  switch (seasonId) {
    case "A":
      return {
        seasonId: "A",
        ...base,
        startDate: `${y}-09-01`,
        endDate: lastDayOfMonth(y + 1, 2),
      };
    case "B":
      return {
        seasonId: "B",
        ...base,
        startDate: `${y + 1}-03-01`,
        endDate: `${y + 1}-06-30`,
      };
    case "C":
      return {
        seasonId: "C",
        ...base,
        startDate: `${y + 1}-07-01`,
        endDate: `${y + 1}-09-30`,
      };
  }
}

/** True if two season windows share at least one calendar day. */
export function windowsOverlap(a: SeasonWindow, b: SeasonWindow): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/**
 * Season C of one agricultural year and Season A of the next legitimately
 * overlap in September - this is expected, not a bug. Call sites that
 * build multiple windows should use this to log the known overlap rather
 * than silently merge or ignore it. There is deliberately no function here
 * that sums values across season labels into an "annual total" - do not
 * add one without re-reading research/01_rwanda_problem_and_users.md's
 * September-overlap correction.
 */
export function warnIfOverlapping(a: SeasonWindow, b: SeasonWindow): void {
  if (windowsOverlap(a, b) && process.env.NODE_ENV !== "production") {
    console.warn(
      `[seasons] ${a.seasonId} (${a.agriculturalYear}) and ${b.seasonId} (${b.agriculturalYear}) ` +
        `share calendar days (${a.startDate}..${a.endDate} vs ${b.startDate}..${b.endDate}). ` +
        `This can be expected (Season C / next Season A both touch September) - do not sum across labels.`
    );
  }
}

/** Inclusive list of POWER-format (YYYYMMDD) date strings within a window. */
export function enumerateDates(window: SeasonWindow): string[] {
  const dates: string[] = [];
  const cur = new Date(`${window.startDate}T00:00:00Z`);
  const end = new Date(`${window.endDate}T00:00:00Z`);
  while (cur.getTime() <= end.getTime()) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cur.getUTCDate()).padStart(2, "0");
    dates.push(`${y}${m}${d}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}
