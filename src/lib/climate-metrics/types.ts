import type { SeasonWindow } from "../seasons/types";

export type MetricId =
  | "precipTotalMm"
  | "rainyDayCount"
  | "longestDrySpellDays"
  | "meanTempC"
  | "highHeatDayCount";

/**
 * CORRECTED 2026-11-14 (scientific audit): "COMPLETE" requires every
 * expected day in the window to be present (validDays === expectedDays).
 * There is no partial-sum-divided-by-completeness normalization anywhere
 * in this module - a partial sum is reported as a partial sum, never
 * rescaled to look like a full total. See research/03_scientific_methods.md.
 */
export type SeasonalAggregate =
  | {
      status: "COMPLETE";
      metricId: MetricId;
      seasonWindow: SeasonWindow;
      value: number;
      validDays: number;
      expectedDays: number;
      thresholdUsed?: number;
    }
  | {
      status: "INCOMPLETE";
      metricId: MetricId;
      seasonWindow: SeasonWindow;
      partialSum: number;
      validDays: number;
      expectedDays: number;
      completenessRatio: number;
      thresholdUsed?: number;
    }
  | {
      status: "INSUFFICIENT_DATA";
      metricId: MetricId;
      seasonWindow: SeasonWindow;
      reason: string;
    }
  | {
      status: "UNAVAILABLE";
      metricId: MetricId;
      reason: string;
    };

/**
 * Anomaly is a derived comparison, not a raw aggregate - modeled
 * separately rather than forced into SeasonalAggregate's shape.
 * Always an absolute-mm (or degrees-C) difference, never a percentage -
 * this removes the zero-denominator risk by construction.
 */
export type AnomalyResult =
  | {
      status: "COMPLETE";
      seasonWindow: SeasonWindow;
      currentValue: number;
      baselineMedian: number;
      anomaly: number; // currentValue - baselineMedian, absolute units
      baselineSeasonsUsed: number;
    }
  | {
      status: "INSUFFICIENT_DATA";
      seasonWindow: SeasonWindow;
      reason: string;
    };
