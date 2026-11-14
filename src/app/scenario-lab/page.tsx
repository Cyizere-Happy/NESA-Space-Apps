"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, SectionHeading, StatTile, Badge, ExpandableDetails } from "@/components/ui";
import { SourceList } from "@/components/SourceLink";
import { RWANDA_DISTRICTS } from "@/lib/locations/rwandaDistricts";

type SeasonId = "A" | "B" | "C";
type CropId = "maize" | "beans" | "sorghum" | "potato" | "rice" | "soybean" | "peanut";
type CropHistoryEntry = CropId | "other" | "unknown";
type Priority = "minimize_drought_risk" | "maximize_water_intensive_crop" | "balance";
type SoilTexture = "sandy" | "loamy" | "clay" | "unknown";
type Drainage = "poor" | "moderate" | "good" | "unknown";

type SeasonalAggregate =
  | { status: "COMPLETE"; value: number; validDays: number; expectedDays: number; thresholdUsed?: number }
  | { status: "INCOMPLETE"; partialSum: number; validDays: number; expectedDays: number; completenessRatio: number }
  | { status: "INSUFFICIENT_DATA"; reason: string }
  | { status: "UNAVAILABLE"; reason: string };

interface ScoreFactor {
  label: string;
  points: number;
  maxPoints: number;
  explanation: string;
}

interface ScoredCropOption {
  cropId: CropId;
  label: string;
  waterReference: { cropLabel: string; minMm: number; maxMm: number; droughtSensitivity: string; sourceId: string };
  sourceIds: string[];
  factors: ScoreFactor[];
  totalPoints: number;
  maxTotalPoints: number;
  isTopRecommendation: boolean;
  climateExposureNotes: string[];
  constraints: string[];
  missingInformation: string[];
  nextSteps: string[];
}

interface ScenarioResult {
  scenarioId: string;
  tag: "OBSERVED" | "SIMULATED";
  label: string;
  description: string;
  adjustedPrecipAggregate: SeasonalAggregate;
  adjustedTempAggregate: SeasonalAggregate;
  cropRecommendations: ScoredCropOption[];
  changedAssumptions: string[];
}

interface ScenarioComparisonResponse {
  seasonWindow: { seasonId: SeasonId; agriculturalYear: string; startDate: string; endDate: string };
  footprintDescription: string;
  location: { lat: number; lon: number; label: string; isExact: boolean };
  dailyPrecipitation: { date: string; value: number | null }[];
  scenarios: Record<"historicalBaseline" | "reducedRainfall" | "increasedHeat", ScenarioResult>;
}

const CROP_OPTIONS: { id: CropHistoryEntry; label: string }[] = [
  { id: "unknown", label: "Not sure / none" },
  { id: "maize", label: "Maize" },
  { id: "beans", label: "Beans" },
  { id: "sorghum", label: "Sorghum/Millet" },
  { id: "potato", label: "Potato (Irish)" },
  { id: "rice", label: "Rice (paddy)" },
  { id: "soybean", label: "Soybean" },
  { id: "peanut", label: "Peanut (groundnut)" },
  { id: "other", label: "Other" },
];

function aggregateText(a: SeasonalAggregate, unit: string): string {
  if (a.status === "COMPLETE") return `${a.value.toFixed(1)}${unit}`;
  if (a.status === "INCOMPLETE") return `${a.partialSum.toFixed(1)}${unit} (partial)`;
  return a.status === "INSUFFICIENT_DATA" ? "Insufficient data" : "Unavailable";
}

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="text-black/30 dark:text-white/30">-</span>;
  return (
    <ul className="space-y-1">
      {items.map((it, i) => (
        <li key={i} className="list-disc list-inside">
          {it}
        </li>
      ))}
    </ul>
  );
}

function CropScoreCard({ option }: { option: ScoredCropOption }) {
  return (
    <Card className={option.isTopRecommendation ? "border-[var(--brand)] border-2" : ""}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold">{option.label}</h3>
        {option.isTopRecommendation && <Badge tone="good">Recommended</Badge>}
      </div>
      <div className="text-2xl font-bold mb-2">
        {option.totalPoints} <span className="text-sm font-normal text-black/50 dark:text-white/50">/ {option.maxTotalPoints} points</span>
      </div>
      <div className="space-y-2 mb-3">
        {option.factors.map((f, i) => (
          <div key={i} className="text-xs border-l-2 border-black/10 dark:border-white/15 pl-2">
            <div className="font-medium">
              {f.label}: {f.points} / {f.maxPoints}
            </div>
            <div className="text-black/60 dark:text-white/60">{f.explanation}</div>
          </div>
        ))}
      </div>
      <ExpandableDetails summary="Climate exposure, constraints, missing info, and sources">
        <div>
          <strong>Climate exposure (this scenario):</strong>
          <Bullets items={option.climateExposureNotes} />
        </div>
        <div>
          <strong>Constraints:</strong>
          <Bullets items={option.constraints} />
        </div>
        <div className="text-amber-700 dark:text-amber-400">
          <strong>Missing information:</strong>
          <Bullets items={option.missingInformation} />
        </div>
        <div>
          <strong>Verify before planting:</strong>
          <Bullets items={option.nextSteps} />
        </div>
        <div>
          <strong>Water-need reference (FAO, not compared to rainfall numerically):</strong> {option.waterReference.minMm}-{option.waterReference.maxMm}mm,
          drought sensitivity: {option.waterReference.droughtSensitivity}
        </div>
        <SourceList ids={option.sourceIds} />
      </ExpandableDetails>
    </Card>
  );
}

export default function ScenarioLabPage() {
  const [seasonId, setSeasonId] = useState<SeasonId>("A");
  const [septemberYear, setSeptemberYear] = useState(2024);
  const [district, setDistrict] = useState("Kayonza");
  const [useExactCoords, setUseExactCoords] = useState(false);
  const [latitude, setLatitude] = useState("-1.88");
  const [longitude, setLongitude] = useState("30.65");
  const [cropHistory, setCropHistory] = useState<CropHistoryEntry[]>(["unknown", "unknown", "unknown"]);
  const [priority, setPriority] = useState<Priority>("balance");
  const [hasIrrigationAccess, setHasIrrigationAccess] = useState(false);
  const [soilTexture, setSoilTexture] = useState<SoilTexture>("unknown");
  const [drainage, setDrainage] = useState<Drainage>("unknown");
  const [additionalConstraints, setAdditionalConstraints] = useState("");
  const [data, setData] = useState<ScenarioComparisonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeScenario, setActiveScenario] = useState<keyof ScenarioComparisonResponse["scenarios"]>("historicalBaseline");

  async function loadComparison() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        seasonId,
        septemberYear: String(septemberYear),
        priority,
        hasIrrigationAccess: String(hasIrrigationAccess),
        soilTexture,
        drainage,
        cropHistory: cropHistory.filter((c) => c !== "unknown").join(","),
      });
      if (useExactCoords) {
        params.set("latitude", latitude);
        params.set("longitude", longitude);
      } else {
        params.set("district", district);
      }
      if (additionalConstraints.trim()) params.set("additionalConstraints", additionalConstraints.trim());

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

  const active = data?.scenarios[activeScenario];

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 w-full">
      <SectionHeading
        eyebrow="Crop recommendation"
        title="Which crop should I plant?"
        description="Enter your location, season, and recent crop history. Every candidate crop is scored from real NASA climate evidence and FAO reference data, with the full breakdown shown - never a hidden calculation."
      />

      <Card>
        <h2 className="text-sm font-semibold mb-3">Your farm</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
          <label className="flex items-center gap-2 text-sm sm:col-span-2 md:col-span-3">
            <input type="checkbox" checked={useExactCoords} onChange={(e) => setUseExactCoords(e.target.checked)} />
            I know my exact coordinates (otherwise pick a district - an approximate location)
          </label>
          {useExactCoords ? (
            <>
              <label className="flex flex-col text-sm">
                Latitude
                <input type="text" className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
              </label>
              <label className="flex flex-col text-sm">
                Longitude
                <input type="text" className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
              </label>
            </>
          ) : (
            <label className="flex flex-col text-sm">
              District
              <select className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={district} onChange={(e) => setDistrict(e.target.value)}>
                {RWANDA_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name} ({d.province})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col text-sm">
            Season you&apos;re planning for
            <select className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={seasonId} onChange={(e) => setSeasonId(e.target.value as SeasonId)}>
              <option value="A">Season A (Sep-Feb)</option>
              <option value="B">Season B (Mar-Jun)</option>
              <option value="C">Season C (Jul-Sep)</option>
            </select>
          </label>
          <label className="flex flex-col text-sm">
            Climate data from agricultural year starting September
            <input type="number" className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={septemberYear} onChange={(e) => setSeptemberYear(Number(e.target.value))} min={1981} max={2026} />
          </label>
        </div>

        <h2 className="text-sm font-semibold mb-3 mt-5">What have you grown recently? (most recent season first)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <label key={i} className="flex flex-col text-sm">
              {i === 0 ? "Last season" : `${i + 1} seasons ago`}
              <select
                className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent"
                value={cropHistory[i]}
                onChange={(e) => {
                  const next = [...cropHistory];
                  next[i] = e.target.value as CropHistoryEntry;
                  setCropHistory(next);
                }}
              >
                {CROP_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <h2 className="text-sm font-semibold mb-3 mt-5">Your priorities and conditions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
          <label className="flex flex-col text-sm">
            Priority
            <select className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option value="balance">Balanced</option>
              <option value="minimize_drought_risk">Minimize drought risk</option>
              <option value="maximize_water_intensive_crop">Favor a water-intensive crop</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={hasIrrigationAccess} onChange={(e) => setHasIrrigationAccess(e.target.checked)} />
            Has irrigation access
          </label>
          <label className="flex flex-col text-sm">
            Soil texture (self-reported)
            <select className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={soilTexture} onChange={(e) => setSoilTexture(e.target.value as SoilTexture)}>
              <option value="unknown">Not sure</option>
              <option value="sandy">Sandy</option>
              <option value="loamy">Loamy</option>
              <option value="clay">Clay</option>
            </select>
          </label>
          <label className="flex flex-col text-sm">
            Drainage (self-reported)
            <select className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={drainage} onChange={(e) => setDrainage(e.target.value as Drainage)}>
              <option value="unknown">Not sure</option>
              <option value="poor">Poor (pools or floods when it rains hard)</option>
              <option value="moderate">Moderate</option>
              <option value="good">Good</option>
            </select>
          </label>
          <label className="flex flex-col text-sm sm:col-span-2 md:col-span-1">
            Other constraints (optional)
            <input type="text" placeholder="e.g. rocky patch, shaded area" className="border border-black/20 dark:border-white/20 rounded-md px-2 py-1.5 mt-1 bg-transparent" value={additionalConstraints} onChange={(e) => setAdditionalConstraints(e.target.value)} />
          </label>
        </div>

        <button onClick={loadComparison} disabled={loading} className="mt-4 rounded-full bg-[var(--brand)] text-[var(--brand-contrast)] px-6 py-2 text-sm font-semibold disabled:opacity-50">
          {loading ? "Analyzing..." : "Get my crop recommendation"}
        </button>
      </Card>

      {error && (
        <Card className="border-red-400 bg-red-50 dark:bg-red-950">
          <p className="text-sm text-red-800 dark:text-red-200">Data unavailable: {error}. No substitute data is shown.</p>
        </Card>
      )}

      {data && active && (
        <>
          <div className="text-sm text-black/60 dark:text-white/60">
            {data.location.label}
            {!data.location.isExact && " (approximate district-level location, not your exact plot)"} &middot; Season {data.seasonWindow.seasonId} (
            {data.seasonWindow.agriculturalYear}), {data.seasonWindow.startDate} to {data.seasonWindow.endDate}. Grid footprint: {data.footprintDescription}.
          </div>

          <Card>
            <h2 className="text-sm font-medium text-black/60 dark:text-white/60 mb-2">Observed baseline daily rainfall</h2>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={data.dailyPrecipitation}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#2563eb" dot={false} connectNulls={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <div>
            <div className="flex gap-2 border-b border-black/10 dark:border-white/15 mb-4 overflow-x-auto">
              {(Object.keys(data.scenarios) as (keyof typeof data.scenarios)[]).map((key) => (
                <button
                  key={key}
                  onClick={() => setActiveScenario(key)}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${activeScenario === key ? "border-[var(--brand)] text-[var(--brand)]" : "border-transparent text-black/50 dark:text-white/50"}`}
                >
                  {data.scenarios[key].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <Badge tone={active.tag === "OBSERVED" ? "good" : "warn"}>{active.tag}</Badge>
              <p className="text-sm text-black/60 dark:text-white/60">{active.description}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <StatTile label="Seasonal rainfall" value={aggregateText(active.adjustedPrecipAggregate, "mm")} />
              <StatTile label="Mean temperature" value={aggregateText(active.adjustedTempAggregate, "°C")} />
            </div>

            {active.changedAssumptions.length > 0 && (
              <Card className="mb-4 border-amber-300 dark:border-amber-700">
                <div className="text-sm font-semibold mb-1">What changed in this scenario</div>
                <ul className="text-sm list-disc list-inside space-y-0.5">
                  {active.changedAssumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {active.cropRecommendations.map((opt) => (
                <CropScoreCard key={opt.cropId} option={opt} />
              ))}
            </div>
          </div>

          <Card>
            <ExpandableDetails summary="How this recommendation is calculated (read before trusting it)">
              <p>
                Each crop gets points from three disclosed factors: climate fit (0-4, rainfall vs. FAO&apos;s typical range for that crop), drought-sensitivity
                alignment with your stated priority (0-2, using FAO&apos;s own drought-sensitivity rating), and a rotation-history benefit (0-2, from the crops
                you reported growing recently). The crop with the highest total is marked Recommended.
              </p>
              <p>
                This is an <strong>illustrative decision heuristic</strong> with fixed, disclosed weights - not a validated yield or suitability prediction.
                It never compares your rainfall to a crop&apos;s water need to claim &quot;adequacy&quot; as a scientific fact; the climate-fit score is a
                transparent approximation only. Soil constraints are the same general soil-science notes for every crop (we have no verified per-crop soil-
                tolerance data).
              </p>
            </ExpandableDetails>
          </Card>
        </>
      )}
    </main>
  );
}
