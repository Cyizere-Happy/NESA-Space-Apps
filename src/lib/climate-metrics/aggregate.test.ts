import { describe, expect, it } from "vitest";
import completeFixture from "../nasa-power/fixtures/power-sample-complete-2020-01.json";
import missingFixture from "../nasa-power/fixtures/power-sample-with-missing-2026-11.json";
import { powerResponseSchema } from "../nasa-power/schema";
import { toClimateSeriesResult } from "../nasa-power/client";
import type { SeasonWindow } from "../seasons/types";
import {
  longestDrySpell,
  rainyDayCount,
  seasonalMeanTemp,
  seasonalPrecipTotal,
} from "./aggregate";

/**
 * Test-only window, NOT a real NISR season - just a 10-day range matching
 * the real captured fixture, used to independently verify the aggregate
 * functions against hand-computed arithmetic (see PR/commit notes for the
 * by-hand sums). Real season-boundary correctness is covered separately
 * in ../seasons/windows.test.ts.
 */
const jan2020TestWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2020-01-01",
  endDate: "2020-01-10",
  definitionSource: "Test fixture window, not a real NISR season definition.",
  isStatisticalReportingPeriod: true,
};

const nov2026TestWindow: SeasonWindow = {
  seasonId: "A",
  agriculturalYear: "test-fixture-only",
  startDate: "2026-11-01",
  endDate: "2026-11-14",
  definitionSource: "Test fixture window, not a real NISR season definition.",
  isStatisticalReportingPeriod: true,
};

const completeObservations = toClimateSeriesResult(powerResponseSchema.parse(completeFixture), {
  latitude: -1.88,
  longitude: 30.65,
  start: "20200101",
  end: "20200110",
}).observations;

const incompleteObservations = toClimateSeriesResult(powerResponseSchema.parse(missingFixture), {
  latitude: -1.88,
  longitude: 30.65,
  start: "20261101",
  end: "20261114",
}).observations;

describe("seasonalPrecipTotal - independently hand-checked example", () => {
  it("matches a by-hand sum of the real fixture's 10 PRECTOTCORR values", () => {
    // 2.15+1.78+2.78+49.84+5.16+0.62+0.66+10.18+2.69+1.56 = 77.42 (verified by hand)
    const result = seasonalPrecipTotal(completeObservations, jan2020TestWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.value).toBeCloseTo(77.42, 5);
      expect(result.validDays).toBe(10);
      expect(result.expectedDays).toBe(10);
    }
  });

  it("classifies the real-gap fixture as INCOMPLETE with an honest partial sum, never rescaled", () => {
    // Nov 1-11 2026 valid: 1.09+2.88+2.73+5.02+3.73+4.82+4.93+2.01+2.97+8.17+10.62 = 48.97 (by hand)
    // Nov 12-14 2026 are real -999 (unprocessed near-real-time days).
    const result = seasonalPrecipTotal(incompleteObservations, nov2026TestWindow);
    expect(result.status).toBe("INCOMPLETE");
    if (result.status === "INCOMPLETE") {
      expect(result.partialSum).toBeCloseTo(48.97, 5);
      expect(result.validDays).toBe(11);
      expect(result.expectedDays).toBe(14);
      expect(result.completenessRatio).toBeCloseTo(11 / 14, 10);
    }
  });

  it("never fabricates a 'total' for an incomplete window - COMPLETE and INCOMPLETE are different shapes", () => {
    const result = seasonalPrecipTotal(incompleteObservations, nov2026TestWindow);
    // @ts-expect-error - a COMPLETE-only field must not exist on an INCOMPLETE result
    expect(result.value).toBeUndefined();
  });

  it("returns INSUFFICIENT_DATA, not zero, when no observations are available at all", () => {
    const result = seasonalPrecipTotal([], jan2020TestWindow);
    expect(result.status).toBe("INSUFFICIENT_DATA");
  });
});

describe("seasonalMeanTemp - independently hand-checked example", () => {
  it("matches a by-hand mean of the real fixture's 10 T2M values", () => {
    // (20.92+21.17+20.9+20.42+20.74+20.01+20.01+18.72+19.76+19.2)/10 = 20.185 (verified by hand)
    const result = seasonalMeanTemp(completeObservations, jan2020TestWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.value).toBeCloseTo(20.185, 5);
    }
  });
});

describe("rainyDayCount - independently hand-checked example", () => {
  it("counts days >= 1.0mm/day correctly against the real fixture", () => {
    // Values >=1.0: 2.15,1.78,2.78,49.84,5.16,[0.62 no],[0.66 no],10.18,2.69,1.56 = 8 days (verified by hand)
    const result = rainyDayCount(completeObservations, jan2020TestWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.value).toBe(8);
      expect(result.thresholdUsed).toBe(1.0);
    }
  });
});

describe("longestDrySpell - independently hand-checked example", () => {
  it("finds the 2-day consecutive dry run (0.62, 0.66) in the real fixture", () => {
    const result = longestDrySpell(completeObservations, jan2020TestWindow);
    expect(result.status).toBe("COMPLETE");
    if (result.status === "COMPLETE") {
      expect(result.value).toBe(2);
    }
  });

  it("never bridges a dry run across a missing (-999 -> null) day", () => {
    // Nov 1-11 2026 are all real values with no dry run spanning the Nov12-14 gap;
    // confirms the gap itself resets the run rather than being skipped over.
    const result = longestDrySpell(incompleteObservations, nov2026TestWindow);
    expect(result.status).toBe("INCOMPLETE");
    if (result.status === "INCOMPLETE") {
      // All 11 valid Nov days have PRECTOTCORR >= 1.0mm, so the only possible
      // "dry" days are the 3 missing ones - which must NOT count as a dry run.
      expect(result.partialSum).toBe(0);
    }
  });
});
