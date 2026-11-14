import type { SeasonWindow } from "../seasons/types";
import type { AnomalyResult, SeasonalAggregate } from "./types";

/** Documented, not hidden - too few baseline seasons returns INSUFFICIENT_DATA rather than a shaky number. */
export const MIN_BASELINE_SEASONS = 3;

function median(nums: number[]): number {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Always an absolute-unit anomaly (mm or degC), never a percentage - this
 * removes the zero-denominator risk by construction rather than guarding
 * a ratio, per the 2026-11-14 scientific audit. Only COMPLETE seasons ever
 * enter the baseline; INCOMPLETE seasons are dropped entirely, never
 * down-weighted in. If the current season itself is not COMPLETE, no
 * anomaly is computed for it.
 */
export function computeAnomaly(
  current: SeasonalAggregate,
  baselineCandidates: SeasonalAggregate[],
  seasonWindow: SeasonWindow
): AnomalyResult {
  if (current.status !== "COMPLETE") {
    return {
      status: "INSUFFICIENT_DATA",
      seasonWindow,
      reason: `Current season is ${current.status}, not COMPLETE - no anomaly computed against a baseline.`,
    };
  }

  const completeBaseline = baselineCandidates.filter(
    (b): b is Extract<SeasonalAggregate, { status: "COMPLETE" }> => b.status === "COMPLETE"
  );

  if (completeBaseline.length < MIN_BASELINE_SEASONS) {
    return {
      status: "INSUFFICIENT_DATA",
      seasonWindow,
      reason: `Only ${completeBaseline.length} COMPLETE baseline season(s) available; at least ${MIN_BASELINE_SEASONS} are required.`,
    };
  }

  const baselineMedian = median(completeBaseline.map((b) => b.value));

  return {
    status: "COMPLETE",
    seasonWindow,
    currentValue: current.value,
    baselineMedian,
    anomaly: current.value - baselineMedian,
    baselineSeasonsUsed: completeBaseline.length,
  };
}
