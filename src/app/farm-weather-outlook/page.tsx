"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, SectionHeading, Badge } from "@/components/ui";

interface TemperaturePoint {
  timestampUtc: string;
  valueC: number;
}
interface PrecipitationWindow {
  windowStartUtc: string;
  windowEndUtc: string;
  valueMm: number;
}
interface NormalizedOutlook {
  issuedAtUtc: string;
  retrievedAtUtc: string;
  locationLabel: string;
  temperature: TemperaturePoint[];
  precipitation: PrecipitationWindow[];
}

type OutlookResponse =
  | { status: "DISABLED"; reason: string }
  | { status: "ERROR"; reason: string }
  | { status: "OK"; tag: "FORECAST"; outlook: NormalizedOutlook };

const KIGALI_TZ = "Africa/Kigali";

function formatKigaliTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: KIGALI_TZ,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function FarmWeatherOutlookPage() {
  const [result, setResult] = useState<OutlookResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/meteomatics-outlook")
      .then((r) => r.json())
      .then(setResult)
      .catch(() => setResult({ status: "ERROR", reason: "Network error" }))
      .finally(() => setLoading(false));
  }, []);

  const chartTemp = result?.status === "OK" ? result.outlook.temperature.map((t) => ({ label: formatKigaliTime(t.timestampUtc), valueC: t.valueC })) : [];
  const chartPrecip =
    result?.status === "OK"
      ? result.outlook.precipitation.map((p) => ({
          label: `${formatKigaliTime(p.windowStartUtc)}-${formatKigaliTime(p.windowEndUtc).split(" ").pop()}`,
          mm: p.valueMm,
        }))
      : [];

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-5 w-full">
      <SectionHeading
        eyebrow="Optional"
        title="Farm Weather Outlook"
        description="A short-range forecast from Meteomatics - kept entirely separate from NASA historical observations and the Rotation & Scenario Lab. A forecast is not a proven seasonal outcome."
      />

      {loading && <p className="text-sm text-black/50 dark:text-white/50">Checking outlook availability...</p>}

      {result?.status === "DISABLED" && (
        <Card>
          <p className="text-sm text-black/60 dark:text-white/60">This optional feature is not configured in this deployment.</p>
        </Card>
      )}
      {result?.status === "ERROR" && (
        <Card className="border-red-400 bg-red-50 dark:bg-red-950">
          <p className="text-sm text-red-800 dark:text-red-200">{result.reason}</p>
        </Card>
      )}
      {result?.status === "OK" && (
        <>
          <div className="flex items-center gap-2">
            <Badge tone="warn">FORECAST - not historical, not proven</Badge>
          </div>

          <Card>
            <h2 className="text-sm font-medium text-black/60 dark:text-white/60 mb-2">Temperature outlook (&deg;C, Kigali local time)</h2>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartTemp}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="valueC" stroke="#dc2626" dot={{ r: 3 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <Card>
            <h2 className="text-sm font-medium text-black/60 dark:text-white/60 mb-2">
              Precipitation outlook (mm per 3-hour window, Kigali local time)
            </h2>
            <p className="text-[11px] text-black/40 dark:text-white/40 mb-2">
              Each bar covers the 3 hours ENDING at its label (a right-bounded accumulation window), per Meteomatics&apos; own parameter documentation.
            </p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartPrecip}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="mm" fill="#2563eb" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card>
            <div className="text-xs text-black/60 dark:text-white/60 space-y-1">
              <div>Location: {result.outlook.locationLabel}</div>
              <div>Forecast issued: {formatKigaliTime(result.outlook.issuedAtUtc)} (Kigali time)</div>
              <div>Retrieved: {formatKigaliTime(result.outlook.retrievedAtUtc)} (Kigali time)</div>
              <div>Source: Meteomatics Weather API (commercial provider, not NASA) - optional, supplementary to the NASA historical evidence used elsewhere in this tool.</div>
            </div>
          </Card>
        </>
      )}
    </main>
  );
}
