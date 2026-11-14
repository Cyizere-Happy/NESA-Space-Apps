"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type SeasonId = "A" | "B" | "C";

interface SeasonWindow {
  seasonId: SeasonId;
  agriculturalYear: string;
  startDate: string;
  endDate: string;
  definitionSource: string;
  isStatisticalReportingPeriod: true;
}

interface Provenance {
  source: string;
  apiVersion: string;
  dataSources: string[];
  coordinate: { lat: number; lon: number };
  gridResolutionDeg: { latDeg: number; lonDeg: number };
  timeStandard: string;
  requestedRange: { start: string; end: string };
  retrievedAt: string;
}

type SeasonalAggregate =
  | { status: "COMPLETE"; value: number; validDays: number; expectedDays: number; thresholdUsed?: number }
  | {
      status: "INCOMPLETE";
      partialSum: number;
      validDays: number;
      expectedDays: number;
      completenessRatio: number;
      thresholdUsed?: number;
    }
  | { status: "INSUFFICIENT_DATA"; reason: string }
  | { status: "UNAVAILABLE"; reason: string };

interface ClimateSummaryResponse {
  seasonWindow: SeasonWindow;
  provenance: Provenance;
  footprintDescription: string;
  metrics: {
    precipTotalMm: SeasonalAggregate;
    meanTempC: SeasonalAggregate;
    rainyDayCount: SeasonalAggregate;
    longestDrySpellDays: SeasonalAggregate;
    highHeatDayCount: SeasonalAggregate;
  };
  dailyPrecipitation: { date: string; value: number | null }[];
}

const SEASON_OPTIONS: { id: SeasonId; label: string }[] = [
  { id: "A", label: "Season A (Sep-Feb)" },
  { id: "B", label: "Season B (Mar-Jun)" },
  { id: "C", label: "Season C (Jul-Sep)" },
];

function MetricCard({
  title,
  unit,
  aggregate,
}: {
  title: string;
  unit: string;
  aggregate: SeasonalAggregate;
}) {
  return (
    <div className="rounded-lg border border-black/10 dark:border-white/15 p-4">
      <div className="text-sm font-medium text-black/60 dark:text-white/60">{title}</div>
      {aggregate.status === "COMPLETE" && (
        <>
          <div className="text-2xl font-semibold">
            {aggregate.value.toFixed(2)} {unit}
          </div>
          <div className="text-xs text-black/50 dark:text-white/50 mt-1">
            Complete season total/value - {aggregate.validDays} of {aggregate.expectedDays} days observed (100%)
            {aggregate.thresholdUsed !== undefined ? ` - threshold ${aggregate.thresholdUsed} mm/day` : ""}
          </div>
        </>
      )}
      {aggregate.status === "INCOMPLETE" && (
        <>
          <div className="text-2xl font-semibold text-amber-600 dark:text-amber-400">
            {aggregate.partialSum.toFixed(2)} {unit}
            <span className="text-sm font-normal"> (partial)</span>
          </div>
          <div className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            NOT a complete seasonal total - only {aggregate.validDays} of {aggregate.expectedDays} days observed (
            {(aggregate.completenessRatio * 100).toFixed(0)}% complete)
          </div>
        </>
      )}
      {aggregate.status === "INSUFFICIENT_DATA" && (
        <div className="text-base text-black/50 dark:text-white/50 italic mt-1">
          Insufficient data: {aggregate.reason}
        </div>
      )}
      {aggregate.status === "UNAVAILABLE" && (
        <div className="text-base text-black/40 dark:text-white/40 italic mt-1">
          Not available: {aggregate.reason}
        </div>
      )}
    </div>
  );
}

export default function KayonzaClimateExplorerPage() {
  const [seasonId, setSeasonId] = useState<SeasonId>("A");
  const [septemberYear, setSeptemberYear] = useState(2024);
  const [data, setData] = useState<ClimateSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadClimateEvidence() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/climate-summary?seasonId=${seasonId}&septemberYear=${septemberYear}&latitude=-1.88&longitude=30.65`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unknown error");
        setData(null);
      } else {
        setData(json);
      }
    } catch {
      setError("Network error - could not reach the climate data service.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kayonza Climate Explorer</h1>
        <p className="text-sm text-black/60 dark:text-white/60 mt-1">
          Historical NASA POWER observations for Kayonza, Rwanda (-1.88, 30.65). This is
          observed climate data, <strong>not a forecast and not a farm-level measurement</strong> -
          see the disclosures below each number.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-sm">
          Season (NISR statistical reporting period, not a verified crop-growing calendar)
          <select
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={seasonId}
            onChange={(e) => setSeasonId(e.target.value as SeasonId)}
          >
            {SEASON_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Agricultural year starts September
          <input
            type="number"
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 w-28 bg-transparent"
            value={septemberYear}
            onChange={(e) => setSeptemberYear(Number(e.target.value))}
            min={1981}
            max={2026}
          />
        </label>
        <button
          onClick={loadClimateEvidence}
          disabled={loading}
          className="rounded bg-black text-white dark:bg-white dark:text-black px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "Loading..." : "Load climate evidence"}
        </button>
      </div>

      {error && (
        <div className="rounded border border-red-400 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200 p-3 text-sm">
          Data unavailable: {error}. No substitute data is shown - this is a genuine fetch
          failure, not a placeholder.
        </div>
      )}

      {data && (
        <>
          <div className="rounded-lg border border-black/10 dark:border-white/15 p-4 text-sm space-y-1">
            <div>
              <strong>Season:</strong> {data.seasonWindow.seasonId} ({data.seasonWindow.agriculturalYear}),{" "}
              {data.seasonWindow.startDate} to {data.seasonWindow.endDate}
            </div>
            <div>
              <strong>Source:</strong> NASA POWER Daily API {data.provenance.apiVersion}, blended from{" "}
              {data.provenance.dataSources.join(" + ")} (reanalysis/near-real-time, not direct satellite
              measurement)
            </div>
            <div>
              <strong>Grid footprint:</strong> {data.footprintDescription} - this is a single grid-cell
              estimate, not a farm-level or village-level measurement. NASA&apos;s own documentation is not
              fully consistent about this figure (see Method &amp; Data notes).
            </div>
            <div>
              <strong>Time standard:</strong> {data.provenance.timeStandard} &middot;{" "}
              <strong>Coordinate:</strong> {data.provenance.coordinate.lat}, {data.provenance.coordinate.lon} &middot;{" "}
              <strong>Retrieved:</strong> {new Date(data.provenance.retrievedAt).toLocaleString()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MetricCard title="Seasonal precipitation" unit="mm" aggregate={data.metrics.precipTotalMm} />
            <MetricCard title="Mean temperature" unit="°C" aggregate={data.metrics.meanTempC} />
            <MetricCard title="Rainy days" unit="days" aggregate={data.metrics.rainyDayCount} />
            <MetricCard title="Longest dry spell" unit="days" aggregate={data.metrics.longestDrySpellDays} />
            <MetricCard title="High-heat days" unit="days" aggregate={data.metrics.highHeatDayCount} />
          </div>

          <div className="rounded-lg border border-black/10 dark:border-white/15 p-4">
            <h2 className="text-sm font-medium text-black/60 dark:text-white/60 mb-2">
              Daily precipitation (mm/day) - gaps are genuinely missing days, never filled in
            </h2>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={data.dailyPrecipitation}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} label={{ value: "mm/day", angle: -90, position: "insideLeft", fontSize: 10 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#2563eb"
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </main>
  );
}
