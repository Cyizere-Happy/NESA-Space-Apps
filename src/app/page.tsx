import Link from "next/link";

const steps = [
  {
    href: "/explorer",
    title: "1. Kayonza Climate Explorer",
    description:
      "Select a season and see historical NASA POWER rainfall and temperature data for Kayonza, with completeness and grid-resolution disclosed.",
  },
  {
    href: "/scenario-lab",
    title: "2. Rotation & Scenario Lab",
    description:
      "Enter your previous crop, priority, and farm conditions. Compare three sourced rotation options against the observed baseline and two labeled hypothetical scenarios.",
  },
  {
    href: "/farm-weather-outlook",
    title: "3. Farm Weather Outlook (optional)",
    description:
      "An optional short-range forecast, kept entirely separate from the historical climate evidence above.",
  },
];

export default function Home() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">FieldShift Intelligence</h1>
        <p className="text-black/70 dark:text-white/70 mt-2">
          A climate-evidence and rotation trade-off explorer for Kayonza, Rwanda - built for the
          2026 NASA Space Apps Challenge, <em>Field Shift: Adapting Farms with NASA Data</em>.
        </p>
        <p className="text-sm text-black/50 dark:text-white/50 mt-2">
          This is a decision-support tool, not an automated agronomist, a validated yield
          predictor, or a certified planting advisory service. It compares explicitly sourced
          options and discloses uncertainty - it does not declare a universally best choice and
          does not guarantee any outcome.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {steps.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="rounded-lg border border-black/10 dark:border-white/15 p-4 hover:border-black/30 dark:hover:border-white/40 transition-colors"
          >
            <h2 className="font-semibold">{s.title}</h2>
            <p className="text-sm text-black/60 dark:text-white/60 mt-1">{s.description}</p>
          </Link>
        ))}
      </div>

      <Link href="/methodology" className="text-sm underline underline-offset-2">
        Method &amp; Data: sources, formulas, and limitations
      </Link>
    </main>
  );
}
