import Link from "next/link";
import { Card, Badge } from "@/components/ui";

const steps = [
  {
    href: "/explorer",
    step: "1",
    title: "See the climate evidence",
    description: "Real NASA POWER rainfall and temperature history for Kayonza, with its grid resolution and data completeness disclosed up front.",
  },
  {
    href: "/scenario-lab",
    step: "2",
    title: "Compare rotation options",
    description: "Tell us your previous crop, priority, and farm conditions. See three sourced options side by side - evidence, risks, and what to verify, never a guaranteed outcome.",
  },
  {
    href: "/scenario-lab",
    step: "3",
    title: "Stress-test with scenarios",
    description: "Explore clearly labeled hypothetical rainfall and heat scenarios to see how the evidence - not a verdict - shifts.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      <section className="max-w-4xl mx-auto px-4 pt-16 pb-10 text-center">
        <Badge tone="info">NASA Space Apps Challenge 2026 - Field Shift</Badge>
        <h1 className="text-4xl font-extrabold mt-4 tracking-tight">
          Farming decisions in Kayonza deserve real evidence, not guesswork.
        </h1>
        <p className="text-lg text-black/60 dark:text-white/60 mt-4 max-w-2xl mx-auto">
          Rainfall is shifting and dry spells are becoming harder to predict. FieldShift turns
          NASA Earth observation data, documented crop-water references, and your own farm
          knowledge into a clear, honest comparison of rotation options - what the evidence
          shows, what&apos;s still uncertain, and what to check before you plant.
        </p>
        <div className="flex gap-3 justify-center mt-7">
          <Link href="/scenario-lab" className="rounded-full bg-[var(--brand)] text-[var(--brand-contrast)] px-6 py-2.5 text-sm font-semibold">
            Start the comparison
          </Link>
          <Link href="/methodology" className="rounded-full border border-black/15 dark:border-white/20 px-6 py-2.5 text-sm font-semibold">
            Read the evidence &amp; limits
          </Link>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 pb-16 grid grid-cols-1 md:grid-cols-3 gap-4">
        {steps.map((s) => (
          <Link key={s.step} href={s.href}>
            <Card className="h-full hover:border-[var(--brand)]/40 transition-colors">
              <div className="text-xs font-bold text-[var(--brand)]">STEP {s.step}</div>
              <h2 className="font-semibold mt-1">{s.title}</h2>
              <p className="text-sm text-black/60 dark:text-white/60 mt-1.5">{s.description}</p>
            </Card>
          </Link>
        ))}
      </section>

      <section className="max-w-4xl mx-auto px-4 pb-16">
        <Card>
          <p className="text-sm text-black/60 dark:text-white/60">
            <strong className="text-black dark:text-white">What this is not:</strong> an automated
            agronomist, a validated yield predictor, or a certified planting advisory service. No
            option is ever declared universally best, and every figure is labeled with its source
            and confidence.{" "}
            <Link href="/methodology" className="underline underline-offset-2">
              See the full methodology
            </Link>
            .
          </p>
        </Card>
      </section>
    </main>
  );
}
