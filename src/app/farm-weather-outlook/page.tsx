"use client";

import { useEffect, useState } from "react";

/**
 * Separate, optional "Farm Weather Outlook" page - built only after the
 * core NASA/crop-rotation simulator (Slices A-D) was working, per the
 * project's Phase 3 instructions. This is a short-range FORECAST from
 * Meteomatics, never NASA historical data, and is never merged into the
 * Scenario Lab or Climate Explorer screens. Disabled by default until a
 * team member configures server-side Meteomatics credentials - see
 * web/.env.local.example.
 */

type OutlookResponse =
  | { status: "DISABLED"; reason: string }
  | { status: "ERROR"; reason: string }
  | { status: "OK"; tag: "FORECAST"; data: unknown };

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

  return (
    <main className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Farm Weather Outlook (optional)</h1>
        <p className="text-sm text-black/60 dark:text-white/60 mt-1">
          An optional, short-range forecast from Meteomatics - kept entirely separate from NASA
          historical observations and the Rotation &amp; Scenario Lab. A forecast is not a proven
          seasonal outcome and is never used as climate evidence in this project&apos;s core
          comparison.
        </p>
      </div>

      {loading && <p className="text-sm text-black/50 dark:text-white/50">Checking outlook availability...</p>}

      {result?.status === "DISABLED" && (
        <div className="rounded border border-black/10 dark:border-white/15 p-4 text-sm text-black/60 dark:text-white/60">
          This optional feature is not configured in this deployment. {result.reason}
        </div>
      )}
      {result?.status === "ERROR" && (
        <div className="rounded border border-red-400 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200 p-3 text-sm">
          {result.reason}
        </div>
      )}
      {result?.status === "OK" && (
        <div className="rounded border border-blue-300 bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-200 p-3 text-sm">
          <div className="font-semibold mb-1">FORECAST (not historical, not proven)</div>
          <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(result.data, null, 2)}</pre>
        </div>
      )}
    </main>
  );
}
