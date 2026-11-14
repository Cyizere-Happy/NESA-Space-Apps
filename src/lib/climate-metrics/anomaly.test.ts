import { describe, expect, it } from "vitest";
import type { SeasonWindow } from "../seasons/types";
import type { SeasonalAggregate } from "./types";
import { computeAnomaly, MIN_BASELINE_SEASONS } from "./anomaly";

const testWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2025-09-01",
  endDate: "2026-02-28",
  definitionSource: "Synthetic test window, not a real NISR season.",
  isStatisticalReportingPeriod: true,
};

/**
 * These are synthetic COMPLETE aggregates constructed directly (not fetched
 * from the live API) purely to unit-test the anomaly math in isolation -
 * labeled as such, not presented anywhere as real climate data.
 */
function complete(value: number): SeasonalAggregate {
  return {
    status: "COMPLETE",
    metricId: "precipTotalMm",
    seasonWindow: testWindow,
    value,
    validDays: 181,
    expectedDays: 181,
  };
}

function incomplete(partialSum: number): SeasonalAggregate {
  return {
    status: "INCOMPLETE",
    metricId: "precipTotalMm",
    seasonWindow: testWindow,
    partialSum,
    validDays: 100,
    expectedDays: 181,
    completenessRatio: 100 / 181,
  };
}

describe("computeAnomaly", () => {
  it("computes an absolute-mm anomaly against the median of a COMPLETE baseline", () => {
    const baseline = [complete(400), complete(420), complete(440)]; // median 420
    const current = complete(460);

    const result = computeAnomaly(current, baseline, testWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.baselineMedian).toBe(420);
      expect(result.anomaly).toBe(40); // 460 - 420, absolute mm, never a percentage
      expect(result.baselineSeasonsUsed).toBe(3);
    }
  });

  it("drops INCOMPLETE seasons from the baseline entirely, never down-weighting them in", () => {
    const baseline = [complete(400), complete(420), complete(440), incomplete(9999)];
    const current = complete(460);

    const result = computeAnomaly(current, baseline, testWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.baselineSeasonsUsed).toBe(3); // the incomplete(9999) outlier never enters the median
      expect(result.baselineMedian).toBe(420);
    }
  });

  it("returns INSUFFICIENT_DATA when fewer than MIN_BASELINE_SEASONS COMPLETE seasons exist", () => {
    const baseline = [complete(400), complete(420)]; // only 2, below MIN_BASELINE_SEASONS
    expect(baseline.length).toBeLessThan(MIN_BASELINE_SEASONS);

    const result = computeAnomaly(complete(460), baseline, testWindow);
    expect(result.status).toBe("INSUFFICIENT_DATA");
  });

  it("returns INSUFFICIENT_DATA (never a fabricated anomaly) when the current season itself is INCOMPLETE", () => {
    const baseline = [complete(400), complete(420), complete(440)];
    const result = computeAnomaly(incomplete(200), baseline, testWindow);
    expect(result.status).toBe("INSUFFICIENT_DATA");
  });

  it("would never divide by a near-zero baseline, because it never computes a ratio at all", () => {
    const baseline = [complete(0), complete(0.1), complete(0)]; // near-zero median, a real dry-month risk
    const current = complete(5);

    const result = computeAnomaly(current, baseline, testWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      // Absolute difference only - no NaN/Infinity from a zero-denominator percentage.
      expect(Number.isFinite(result.anomaly)).toBe(true);
      expect(result.anomaly).toBe(5); // 5 - 0
    }
  });
});
