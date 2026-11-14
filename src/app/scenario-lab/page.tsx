"use client";

import { useState } from "react";

type SeasonId = "A" | "B" | "C";
type CropId = "maize" | "beans" | "sorghum" | "other";
type Priority = "minimize_drought_risk" | "maximize_water_intensive_crop" | "balance";

type WaterAdequacyAssessment =
  | {
      status: "ASSESSED";
      seasonalRainfallMm: number;
      waterNeedRangeMm: { minMm: number; maxMm: number; cropLabel: string; source: string };
      relation: "BELOW_RANGE" | "WITHIN_RANGE" | "ABOVE_RANGE";
      note: string;
    }
  | { status: "INSUFFICIENT_EVIDENCE"; reason: string };

interface RotationComparisonResult {
  comparatorId: string;
  label: string;
  isIllustrativeOnly: boolean;
  sourceCitations: string[];
  rotationRationale: string;
  applicabilityNote: string;
  waterAdequacy: WaterAdequacyAssessment;
  irrigationNote: string;
  soilNote: string;
  priorityAlignmentNote: string;
  missingInformation: string[];
}

interface ScenarioResult {
  scenarioId: string;
  tag: "OBSERVED" | "SIMULATED";
  label: string;
  description: string;
  comparisons: RotationComparisonResult[];
  changedAssumptions: string[];
  affectedComparatorFields: { comparatorId: string; field: string; from: string; to: string }[];
}

interface ScenarioComparisonResponse {
  seasonWindow: { seasonId: SeasonId; agriculturalYear: string; startDate: string; endDate: string };
  footprintDescription: string;
  scenarios: Record<"historicalBaseline" | "reducedRainfall" | "increasedHeat", ScenarioResult>;
}

const RELATION_COLOR: Record<string, string> = {
  BELOW_RANGE: "text-amber-700 dark:text-amber-400",
  WITHIN_RANGE: "text-green-700 dark:text-green-400",
  ABOVE_RANGE: "text-blue-700 dark:text-blue-400",
};

function ComparatorCard({ comparison, changed }: { comparison: RotationComparisonResult; changed: boolean }) {
  const wa = comparison.waterAdequacy;
  return (
    <div
      className={`rounded-lg border p-4 space-y-2 ${
        changed ? "border-amber-400 dark:border-amber-500" : "border-black/10 dark:border-white/15"
      }`}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">{comparison.label}</h3>
        {comparison.isIllustrativeOnly && (
          <span className="text-[10px] uppercase tracking-wide bg-black/10 dark:bg-white/15 rounded px-1.5 py-0.5">
            Illustrative only
          </span>
        )}
      </div>

      {wa.status === "ASSESSED" ? (
        <div className={`text-sm font-medium ${RELATION_COLOR[wa.relation]}`}>
          Water adequacy: {wa.relation.replace("_", " ")}
          {changed && <span className="ml-2 text-xs italic">(changed under this scenario)</span>}
        </div>
      ) : (
        <div className="text-sm italic text-black/50 dark:text-white/50">
          Water adequacy: insufficient evidence - {wa.reason}
        </div>
      )}
      {wa.status === "ASSESSED" && <p className="text-xs text-black/60 dark:text-white/60">{wa.note}</p>}

      <p className="text-xs text-black/70 dark:text-white/70">{comparison.rotationRationale}</p>
      <p className="text-xs italic text-black/50 dark:text-white/50">{comparison.applicabilityNote}</p>
      <p className="text-xs">{comparison.irrigationNote}</p>
      <p className="text-xs">{comparison.soilNote}</p>
      <p className="text-xs">{comparison.priorityAlignmentNote}</p>

      {comparison.missingInformation.length > 0 && (
        <ul className="text-xs text-red-700 dark:text-red-400 list-disc list-inside">
          {comparison.missingInformation.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}

      <details className="text-xs text-black/50 dark:text-white/50">
        <summary className="cursor-pointer">Sources</summary>
        <ul className="list-disc list-inside mt-1">
          {comparison.sourceCitations.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function ScenarioPanel({ scenario }: { scenario: ScenarioResult }) {
  const changedIds = new Set(scenario.affectedComparatorFields.map((f) => f.comparatorId));
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span
          className={`text-[10px] uppercase tracking-wide rounded px-1.5 py-0.5 ${
            scenario.tag === "OBSERVED"
              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
              : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
          }`}
        >
          {scenario.tag}
        </span>
        <h2 className="font-semibold">{scenario.label}</h2>
      </div>
      <p className="text-sm text-black/60 dark:text-white/60">{scenario.description}</p>

      {scenario.changedAssumptions.length > 0 && (
        <div className="text-sm rounded border border-amber-300 bg-amber-50 dark:bg-amber-950 p-2">
          <strong>What changed:</strong>
          <ul className="list-disc list-inside">
            {scenario.changedAssumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      {scenario.tag === "SIMULATED" && scenario.affectedComparatorFields.length === 0 && (
        <p className="text-sm italic text-black/50 dark:text-white/50">
          No comparator&apos;s water-adequacy classification changed under this hypothetical.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {scenario.comparisons.map((c) => (
          <ComparatorCard key={c.comparatorId} comparison={c} changed={changedIds.has(c.comparatorId)} />
        ))}
      </div>
    </div>
  );
}

export default function ScenarioLabPage() {
  const [seasonId, setSeasonId] = useState<SeasonId>("A");
  const [septemberYear, setSeptemberYear] = useState(2024);
  const [previousCrop, setPreviousCrop] = useState<CropId>("maize");
  const [priority, setPriority] = useState<Priority>("balance");
  const [hasIrrigationAccess, setHasIrrigationAccess] = useState(false);
  const [soilNotes, setSoilNotes] = useState("");
  const [data, setData] = useState<ScenarioComparisonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeScenario, setActiveScenario] = useState<keyof ScenarioComparisonResponse["scenarios"]>(
    "historicalBaseline"
  );

  async function loadComparison() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        seasonId,
        septemberYear: String(septemberYear),
        latitude: "-1.88",
        longitude: "30.65",
        previousCrop,
        priority,
        hasIrrigationAccess: String(hasIrrigationAccess),
      });
      if (soilNotes.trim()) params.set("soilNotes", soilNotes.trim());

      const res = await fetch(`/api/scenario-comparison?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unknown error");
        setData(null);
      } else {
        setData(json);
        setActiveScenario("historicalBaseline");
      }
    } catch {
      setError("Network error - could not reach the climate data service.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Rotation &amp; Scenario Lab</h1>
        <p className="text-sm text-black/60 dark:text-white/60 mt-1">
          Compares three explicitly sourced rotation options against historical NASA climate
          data and two clearly labeled hypothetical scenarios. This is a decision-support
          comparison, not an automated recommendation - no option is declared universally best.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
        <label className="flex flex-col text-sm">
          Season
          <select
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={seasonId}
            onChange={(e) => setSeasonId(e.target.value as SeasonId)}
          >
            <option value="A">Season A (Sep-Feb)</option>
            <option value="B">Season B (Mar-Jun)</option>
            <option value="C">Season C (Jul-Sep)</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Agricultural year starts September
          <input
            type="number"
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={septemberYear}
            onChange={(e) => setSeptemberYear(Number(e.target.value))}
            min={1981}
            max={2026}
          />
        </label>
        <label className="flex flex-col text-sm">
          Previous crop (farmer-reported)
          <select
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={previousCrop}
            onChange={(e) => setPreviousCrop(e.target.value as CropId)}
          >
            <option value="maize">Maize</option>
            <option value="beans">Beans</option>
            <option value="sorghum">Sorghum</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="flex flex-col text-sm">
          Priority
          <select
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            <option value="balance">Balanced</option>
            <option value="minimize_drought_risk">Minimize drought risk</option>
            <option value="maximize_water_intensive_crop">Maximize a water-intensive crop</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hasIrrigationAccess}
            onChange={(e) => setHasIrrigationAccess(e.target.checked)}
          />
          Has irrigation access
        </label>
        <label className="flex flex-col text-sm sm:col-span-2 md:col-span-1">
          Soil notes (self-reported, optional)
          <input
            type="text"
            placeholder="e.g. sandy, drains quickly"
            className="border border-black/20 dark:border-white/20 rounded px-2 py-1 mt-1 bg-transparent"
            value={soilNotes}
            onChange={(e) => setSoilNotes(e.target.value)}
          />
        </label>
      </div>

      <button
        onClick={loadComparison}
        disabled={loading}
        className="rounded bg-black text-white dark:bg-white dark:text-black px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        {loading ? "Comparing..." : "Compare rotations"}
      </button>

      {error && (
        <div className="rounded border border-red-400 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200 p-3 text-sm">
          Data unavailable: {error}. No substitute data is shown.
        </div>
      )}

      {data && (
        <>
          <div className="text-sm text-black/60 dark:text-white/60">
            Season {data.seasonWindow.seasonId} ({data.seasonWindow.agriculturalYear}),{" "}
            {data.seasonWindow.startDate} to {data.seasonWindow.endDate}. Grid footprint:{" "}
            {data.footprintDescription}.
          </div>

          <div className="flex gap-2 border-b border-black/10 dark:border-white/15">
            {(Object.keys(data.scenarios) as (keyof typeof data.scenarios)[]).map((key) => (
              <button
                key={key}
                onClick={() => setActiveScenario(key)}
                className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
                  activeScenario === key
                    ? "border-black dark:border-white"
                    : "border-transparent text-black/50 dark:text-white/50"
                }`}
              >
                {data.scenarios[key].label}
              </button>
            ))}
          </div>

          <ScenarioPanel scenario={data.scenarios[activeScenario]} />
        </>
      )}
    </main>
  );
}
