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
import { Card, SectionHeading, StatTile, ExpandableDetails } from "@/components/ui";
import { SourceList } from "@/components/SourceLink";

type SeasonId = "A" | "B" | "C";

interface SeasonWindow {
  seasonId: SeasonId;
  agriculturalYear: string;
  startDate: string;
  endDate: string;
}

interface Provenance {
  apiVersion: string;
  dataSources: string[];
  coordinate: { lat: number; lon: number };
  gridResolutionDeg: { latDeg: number; lonDeg: number };
  timeStandard: string;
  retrievedAt: string;
}

type SeasonalAggregate =
  | { status: "COMPLETE"; value: number; validDays: number; expectedDays: number; thresholdUsed?: number }
  | { status: "INCOMPLETE"; partialSum: number; validDays: number; expectedDays: number; completenessRatio: number }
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
  dailyTemperature?: { date: string; value: number | null }[];
}

const SEASON_OPTIONS: { id: SeasonId; label: string }[] = [
  { id: "A", label: "Season A (Sep-Feb)" },
  { id: "B", label: "Season B (Mar-Jun)" },
  { id: "C", label: "Season C (Jul-Sep)" },
];

function stat(aggregate: SeasonalAggregate, unit: string, label: string) {
  if (aggregate.status === "COMPLETE") {
    return <StatTile label={label} value={`${aggregate.value.toFixed(1)}${unit}`} caption={`${aggregate.validDays}/${aggregate.expectedDays} days - 100% complete`} />;
  }
  if (aggregate.status === "INCOMPLETE") {
    return (
      <StatTile
        label={label}
        value={`${aggregate.partialSum.toFixed(1)}${unit} (partial)`}
        caption={`${aggregate.validDays}/${aggregate.expectedDays} days - ${(aggregate.completenessRatio * 100).toFixed(0)}% complete`}
        tone="warn"
      />
    );
  }
  return <StatTile label={label} value="Unavailable" caption={aggregate.reason} tone="warn" />;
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
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-6 w-full">
      <SectionHeading
        eyebrow="Step 1"
        title="Kayonza Climate Explorer"
        description="Historical NASA POWER observations for Kayonza, Rwanda. This is observed climate data - not a forecast, and not a farm-level measurement."
      />

      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col text-sm">
            Season
            <select
              className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent"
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
              className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 w-28 bg-transparent"
              value={septemberYear}
              onChange={(e) => setSeptemberYear(Number(e.target.value))}
              min={1981}
              max={2026}
            />
          </label>
          <button
            onClick={loadClimateEvidence}
            disabled={loading}
            className="rounded-full bg-[var(--brand)] text-[var(--brand-contrast)] px-5 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? "Loading..." : "Load climate evidence"}
          </button>
        </div>
      </Card>

      {error && (
        <Card className="border-red-400 bg-red-50 dark:bg-red-950">
          <p className="text-sm text-red-800 dark:text-red-200">
            Data unavailable: {error}. No substitute data is shown - this is a genuine fetch failure.
          </p>
        </Card>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {stat(data.metrics.precipTotalMm, "mm", "Seasonal rainfall")}
            {stat(data.metrics.meanTempC, "°C", "Mean temperature")}
            {stat(data.metrics.rainyDayCount, " days", "Rainy days")}
            {stat(data.metrics.longestDrySpellDays, " days", "Longest dry spell")}
            <StatTile label="High-heat days" value="Unavailable" caption="No sourced threshold" tone="warn" />
          </div>

          <Card>
            <h2 className="text-sm font-medium text-black/60 dark:text-white/60 mb-2">
              Daily precipitation (mm/day) - gaps are genuinely missing days, never filled in
            </h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data.dailyPrecipitation}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} label={{ value: "mm/day", angle: -90, position: "insideLeft", fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#2563eb" dot={false} connectNulls={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>

            <ExpandableDetails summary="Data source, grid resolution, and provenance">
              <p>Season {data.seasonWindow.seasonId} ({data.seasonWindow.agriculturalYear}), {data.seasonWindow.startDate} to {data.seasonWindow.endDate}.</p>
              <p>Source: NASA POWER {data.provenance.apiVersion}, blended from {data.provenance.dataSources.join(" + ")} (reanalysis/near-real-time, not direct satellite measurement).</p>
              <p>Grid footprint: {data.footprintDescription} - a single grid-cell estimate, not a farm-level measurement. NASA&apos;s own documentation is not fully consistent about this figure.</p>
              <p>Time standard: {data.provenance.timeStandard} &middot; Coordinate: {data.provenance.coordinate.lat}, {data.provenance.coordinate.lon} &middot; Retrieved: {new Date(data.provenance.retrievedAt).toLocaleString()}</p>
              <SourceList ids={["nasa-power-daily-api", "nasa-power-methodology"]} />
            </ExpandableDetails>
          </Card>
        </>
      )}
    </main>
  );
}
