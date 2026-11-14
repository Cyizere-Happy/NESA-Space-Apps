export type SeasonId = "A" | "B" | "C";

/**
 * A season is NISR's own statistical reporting window, not a verified
 * crop-phenological calendar - see research/01_rwanda_problem_and_users.md
 * and research/03_scientific_methods.md. Season C of one agricultural year
 * and Season A of the next legitimately share September; this is modeled
 * explicitly (not hidden) via `agriculturalYear` + exact dates rather than
 * inferred from month names alone.
 */
export interface SeasonWindow {
  seasonId: SeasonId;
  agriculturalYear: string; // e.g. "2024/25"
  startDate: string; // YYYY-MM-DD, inclusive
  endDate: string; // YYYY-MM-DD, inclusive
  definitionSource: string;
  isStatisticalReportingPeriod: true;
}
