export default function MethodologyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-8 text-sm leading-6">
      <div>
        <h1 className="text-2xl font-bold">Method &amp; Data</h1>
        <p className="text-black/60 dark:text-white/60 mt-1">
          Full detail lives in this repository&apos;s <code>research/</code> directory. This page
          summarizes what a judge or farmer needs to evaluate the evidence behind the tool.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Primary data source</h2>
        <p>
          <strong>NASA POWER Daily API</strong> (power.larc.nasa.gov) - daily T2M, T2M_MAX,
          T2M_MIN, PRECTOTCORR for a single grid cell covering Kayonza, Rwanda (-1.88, 30.65).
          Verified live 2026-11-14: units, missing-value sentinel (-999), and data lineage are
          all read directly from the API&apos;s own response metadata, never hardcoded blind.
        </p>
        <ul className="list-disc list-inside text-black/70 dark:text-white/70">
          <li>
            Native resolution is 0.5&deg; latitude &times; 0.625&deg; longitude for meteorological
            parameters (&asymp;56&times;70 km at this latitude) - NASA&apos;s own documentation
            states a different figure (0.5&deg;&times;0.5&deg;) elsewhere; both are disclosed
            rather than one being silently chosen.
          </li>
          <li>
            Precipitation and temperature are MERRA-2 reanalysis for historical dates, blending
            in GEOS-IT for the most recent, not-yet-reanalyzed days - not a direct satellite
            measurement.
          </li>
          <li>This is a single ~56&times;70 km grid-cell estimate, never a farm-level measurement.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Completeness policy</h2>
        <p>
          A season&apos;s total/mean is only ever labeled a &quot;total&quot; when every expected
          day in the window has a real observation (100% complete). An incomplete window shows an
          honest partial sum and is explicitly excluded from any historical baseline - it is never
          divided by its completeness ratio to impersonate a full total.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Seasons</h2>
        <p>
          Season A (Sep-Feb), B (Mar-Jun), and C (Jul-Sep) follow NISR&apos;s Seasonal Agricultural
          Survey 2024/2025 reporting periods, not a verified crop-specific planting calendar.
          Season C of one agricultural year and Season A of the next both legitimately reference
          September - this is modeled explicitly, and seasonal totals are never summed across
          season labels into an &quot;annual&quot; figure.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Crop-rotation comparison</h2>
        <p>
          Three comparators: farmer-reported current practice, a maize-beans seasonal alternation
          (sourced to a secondary, unverified-tier description of Rwanda&apos;s Crop
          Intensification Program), and an explicitly illustrative legume-break option. Each is
          assessed independently against FAO&apos;s indicative crop-water-need range (maize
          500-800mm, beans 300-500mm, sorghum/millet 450-650mm over the whole growing period) -
          a qualitative below/within/above-range comparison only, never a water-balance deficit
          subtraction, a suitability percentage, a yield prediction, or a ranking. No option is
          ever declared universally best.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Hypothetical scenarios</h2>
        <p>
          Two scenarios - reduced rainfall (-20%) and increased heat (+2&deg;C) - are explicit,
          clearly tagged sensitivity tests, not forecasts or climate projections. Each shows
          exactly what assumption changed and which comparator fields that affected, including
          when nothing changed.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Optional, separate: Meteomatics forecast</h2>
        <p>
          The Farm Weather Outlook page uses Meteomatics (not NASA) for a short-range forecast,
          tagged FORECAST and never merged with the historical NASA evidence above. Disabled
          unless explicitly configured.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Known limitations</h2>
        <ul className="list-disc list-inside text-black/70 dark:text-white/70 space-y-1">
          <li>No Kayonza-specific (sub-district) climate dataset exists; district-level claims trace to a single journal study and Meteo Rwanda bulletins, not independently re-verified in full.</li>
          <li>No Rwanda/Kayonza-specific heat-stress threshold was sourced - high-heat-day counts are reported as unavailable rather than guessed.</li>
          <li>No independent ground-truth validation against a local rain gauge was performed.</li>
          <li>The official challenge&apos;s Resources list (which NASA datasets are eligible for Global Award consideration) remains unverified in this build - see research/00_rules_and_challenge_traceability.md.</li>
          <li>Soil information is entirely self-reported by the farmer; it is never inferred from location or satellite data.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">AI-tool disclosure</h2>
        <p>
          This project&apos;s research, planning, and implementation were developed with AI
          assistance from Claude (Anthropic) - used for NASA/Rwanda-source dataset verification
          via live API calls and document fetches, implementation code, and documentation
          drafting. All cited facts were verified via live requests during development, with
          explicit unverified/not-available labeling where verification was not possible. Per
          NASA Space Apps GO Team guidance (github.com/nasa/spaceapps/discussions/1849), this
          acknowledges AI-generated code and data analysis in descriptive text, as required.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-base">Full citations</h2>
        <p className="text-black/60 dark:text-white/60">
          See <code>research/09_submission_plan_and_citations.md</code> in the repository for the
          complete, dated citation list.
        </p>
      </section>
    </main>
  );
}
