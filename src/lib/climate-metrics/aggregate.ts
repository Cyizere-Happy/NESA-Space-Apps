import type { ClimateObservation } from "../nasa-power/types";
import type { SeasonWindow } from "../seasons/types";
import { enumerateDates } from "../seasons/windows";
import type { MetricId, SeasonalAggregate } from "./types";

/**
 * No single universal rainy-day threshold was verified in research; this
 * is the declared value used throughout, not a hidden default - see
 * research/03_scientific_methods.md.
 */
export const RAINY_DAY_THRESHOLD_MM = 1.0;

interface DayValue {
  date: string;
  value: number | null;
}

function observationsFor(
  observations: ClimateObservation[],
  parameter: ClimateObservation["parameter"],
  window: SeasonWindow
): DayValue[] {
  const expectedDates = enumerateDates(window);
  const byDate = new Map(
    observations.filter((o) => o.parameter === parameter).map((o) => [o.date, o.value])
  );
  return expectedDates.map((date) => ({
    date,
    value: byDate.has(date) ? (byDate.get(date) as number | null) : null,
  }));
}

/**
 * CORRECTED 2026-11-14: classifies strictly. COMPLETE requires every
 * expected day to be present - never a lenient threshold. An INCOMPLETE
 * result's `partialSum` is the reduction over only the valid days; it is
 * never rescaled by the completeness ratio to impersonate a full total.
 */
function classify(
  metricId: MetricId,
  seasonWindow: SeasonWindow,
  values: DayValue[],
  reduce: (validValues: number[]) => number,
  thresholdUsed?: number
): SeasonalAggregate {
  const validValues = values
    .filter((v): v is DayValue & { value: number } => v.value !== null)
    .map((v) => v.value);
  const expectedDays = values.length;
  const validDays = validValues.length;

  if (validDays === 0) {
    return {
      status: "INSUFFICIENT_DATA",
      metricId,
      seasonWindow,
      reason: `No valid observations in the requested window (0 of ${expectedDays} days).`,
    };
  }

  if (validDays === expectedDays) {
    return {
      status: "COMPLETE",
      metricId,
      seasonWindow,
      value: reduce(validValues),
      validDays,
      expectedDays,
      thresholdUsed,
    };
  }

  return {
    status: "INCOMPLETE",
    metricId,
    seasonWindow,
    partialSum: reduce(validValues),
    validDays,
    expectedDays,
    completenessRatio: validDays / expectedDays,
    thresholdUsed,
  };
}

export function seasonalPrecipTotal(
  observations: ClimateObservation[],
  seasonWindow: SeasonWindow
): SeasonalAggregate {
  const values = observationsFor(observations, "PRECTOTCORR", seasonWindow);
  return classify("precipTotalMm", seasonWindow, values, (valid) =>
    valid.reduce((a, b) => a + b, 0)
  );
}

export function seasonalMeanTemp(
  observations: ClimateObservation[],
  seasonWindow: SeasonWindow
): SeasonalAggregate {
  const values = observationsFor(observations, "T2M", seasonWindow);
  return classify(
    "meanTempC",
    seasonWindow,
    values,
    (valid) => valid.reduce((a, b) => a + b, 0) / valid.length
  );
}

export function rainyDayCount(
  observations: ClimateObservation[],
  seasonWindow: SeasonWindow,
  thresholdMm: number = RAINY_DAY_THRESHOLD_MM
): SeasonalAggregate {
  const values = observationsFor(observations, "PRECTOTCORR", seasonWindow);
  return classify(
    "rainyDayCount",
    seasonWindow,
    values,
    (valid) => valid.filter((v) => v >= thresholdMm).length,
    thresholdMm
  );
}

/**
 * Longest run of consecutive valid days below the threshold. A missing
 * (null) day breaks any run in progress - it is never assumed to continue
 * a dry spell across a gap, per research/03_scientific_methods.md.
 */
export function longestDrySpell(
  observations: ClimateObservation[],
  seasonWindow: SeasonWindow,
  thresholdMm: number = RAINY_DAY_THRESHOLD_MM
): SeasonalAggregate {
  const values = observationsFor(observations, "PRECTOTCORR", seasonWindow);
  const expectedDays = values.length;
  const validDays = values.filter((v) => v.value !== null).length;

  let longest = 0;
  let current = 0;
  for (const v of values) {
    if (v.value === null) {
      current = 0;
      continue;
    }
    if (v.value < thresholdMm) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }

  if (validDays === 0) {
    return {
      status: "INSUFFICIENT_DATA",
      metricId: "longestDrySpellDays",
      seasonWindow,
      reason: `No valid observations in the requested window (0 of ${expectedDays} days).`,
    };
  }

  if (validDays === expectedDays) {
    return {
      status: "COMPLETE",
      metricId: "longestDrySpellDays",
      seasonWindow,
      value: longest,
      validDays,
      expectedDays,
      thresholdUsed: thresholdMm,
    };
  }

  return {
    status: "INCOMPLETE",
    metricId: "longestDrySpellDays",
    seasonWindow,
    partialSum: longest,
    validDays,
    expectedDays,
    completenessRatio: validDays / expectedDays,
    thresholdUsed: thresholdMm,
  };
}

/**
 * No Rwanda/Kayonza-specific heat-stress threshold for maize/beans/sorghum
 * was found and verified in research (research/03_scientific_methods.md).
 * Returns UNAVAILABLE rather than guessing a threshold, per the scientific
 * audit's requirement that unsupported thresholds produce an explicit
 * unavailable state, never a silently invented default.
 */
export function highHeatDayCount(): SeasonalAggregate {
  return {
    status: "UNAVAILABLE",
    metricId: "highHeatDayCount",
    reason:
      "No sourced, Rwanda/Kayonza-specific heat-stress threshold for maize/beans/sorghum was found in research. " +
      "See research/03_scientific_methods.md - implement only after sourcing a specific agronomic reference.",
  };
}
