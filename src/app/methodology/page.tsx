"use client";

import { useMemo, useState } from "react";
import { Card, SectionHeading, ExpandableDetails } from "@/components/ui";
import { SOURCE_REGISTRY } from "@/lib/sources/registry";
import { SourceLink } from "@/components/SourceLink";

const SECTIONS = [
  {
    heading: "Primary data source",
    keywords: "nasa power rainfall temperature grid resolution merra2 geosit",
    body: (
      <>
        <p>
          <strong>NASA POWER Daily API</strong> - daily temperature and precipitation for a
          single grid cell covering Kayonza, Rwanda (-1.88, 30.65). Units, missing-value handling,
          and data lineage are all read directly from the API&apos;s own response metadata.
        </p>
        <ul className="list-disc list-inside text-black/70 dark:text-white/70 mt-1 space-y-1">
          <li>Native resolution is 0.5&deg; latitude &times; 0.625&deg; longitude for meteorological parameters (&asymp;56&times;70 km at this latitude).</li>
          <li>Precipitation and temperature are MERRA-2 reanalysis for historical dates, blending in GEOS-IT for the most recent days - not a direct satellite measurement.</li>
        </ul>
        <div className="mt-2 space-y-1">
          <SourceLink id="nasa-power-daily-api" />
          <br />
          <SourceLink id="nasa-power-methodology" />
        </div>
      </>
    ),
  },
  {
    heading: "Completeness policy",
    keywords: "completeness incomplete total missing data",
    body: (
      <p>
        A season&apos;s total/mean is only ever labeled a &quot;total&quot; when every expected
        day in the window has a real observation. An incomplete window shows an honest partial
        sum and is excluded from any historical baseline - never divided by its completeness
        ratio to impersonate a full total.
      </p>
    ),
  },
  {
    heading: "Seasons",
    keywords: "nisr season a b c rwanda agricultural survey",
    body: (
      <>
        <p>
          Season A (Sep-Feb), B (Mar-Jun), and C (Jul-Sep) follow NISR&apos;s reporting periods,
          not a verified crop-specific planting calendar. Season C of one agricultural year and
          Season A of the next both legitimately reference September - this is modeled
          explicitly, never summed across season labels into an &quot;annual&quot; figure.
        </p>
        <div className="mt-2">
          <SourceLink id="nisr-seasonal-survey-2024-25" />
        </div>
      </>
    ),
  },
  {
    heading: "Crop-rotation comparison - why there's no water-adequacy verdict",
    keywords: "water adequacy fao crop rotation maize beans sorghum irrigation deficit",
    body: (
      <>
        <p>
          Three options are compared: your current practice, a maize-beans seasonal alternation,
          and an explicitly illustrative legume-break option. Each shows the FAO indicative
          crop-water-need range as a <strong>separate reference fact</strong> - this tool does not
          compute or display a comparison between gross seasonal rainfall and that range, because
          doing so would conflate a statistical reporting window with an unverified growing
          period, and gross rainfall with plant-available water. No water-balance deficit, no
          suitability percentage, no yield prediction, and no ranking is ever produced.
        </p>
        <div className="mt-2">
          <SourceLink id="fao-crop-water-table14" />
          <br />
          <SourceLink id="rwanda-cip-maize-beans-alternation" />
          <br />
          <SourceLink id="general-agronomy-legume-rotation-benefit" />
        </div>
      </>
    ),
  },
  {
    heading: "Hypothetical scenarios",
    keywords: "scenario hypothetical rainfall heat simulated dry spell",
    body: (
      <p>
        Two scenarios - reduced rainfall (-20%) and increased heat (+2&deg;C) - are explicit,
        clearly tagged sensitivity tests, not forecasts. Dry-spell counts are never recalculated
        under a hypothetical, since a single rainfall or temperature delta cannot defensibly
        reconstruct a daily rainfall pattern - this is disclosed on-screen, not hidden.
      </p>
    ),
  },
  {
    heading: "Optional, separate: Meteomatics forecast",
    keywords: "meteomatics forecast weather outlook",
    body: (
      <>
        <p>
          The Farm Weather Outlook page uses Meteomatics (a commercial provider, not NASA) for a
          short-range forecast, tagged FORECAST and never merged with the historical NASA
          evidence. Disabled unless explicitly configured. No account identifiers, authentication
          metadata, or raw provider responses are ever shown in the interface.
        </p>
        <div className="mt-2">
          <SourceLink id="meteomatics-getting-started" />
          <br />
          <SourceLink id="meteomatics-precipitation-params" />
        </div>
      </>
    ),
  },
  {
    heading: "Known limitations",
    keywords: "limitations uncertainty ground truth validation heat threshold",
    body: (
      <ul className="list-disc list-inside text-black/70 dark:text-white/70 space-y-1">
        <li>No Kayonza-specific (sub-district) climate dataset exists independently of the NASA POWER grid cell.</li>
        <li>No Rwanda/Kayonza-specific heat-stress threshold was sourced - high-heat-day counts are reported as unavailable, never guessed.</li>
        <li>No independent ground-truth validation against a local rain gauge was performed.</li>
        <li>Soil information is entirely self-reported; never inferred from location or satellite data.</li>
        <li>
          Official challenge dataset-eligibility rules: <SourceLink id="nasa-spaceapps-discussion-1849" />
        </li>
      </ul>
    ),
  },
  {
    heading: "AI-tool disclosure",
    keywords: "ai disclosure claude anthropic",
    body: (
      <>
        <p>
          This project&apos;s research, planning, and implementation were developed with AI
          assistance from Claude (Anthropic) - used for dataset verification via live API calls,
          implementation code, and documentation. All cited facts were verified via live requests
          during development.
        </p>
        <div className="mt-2">
          <SourceLink id="nasa-spaceapps-discussion-1849" />
        </div>
      </>
    ),
  },
];

export default function MethodologyPage() {
  const [query, setQuery] = useState("");

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter((s) => s.heading.toLowerCase().includes(q) || s.keywords.includes(q));
  }, [query]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SOURCE_REGISTRY;
    return SOURCE_REGISTRY.filter(
      (s) => s.organization.toLowerCase().includes(q) || s.title.toLowerCase().includes(q) || s.supportedClaim.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <main className="max-w-3xl mx-auto px-4 py-10 space-y-6 w-full">
      <SectionHeading
        eyebrow="Evidence"
        title="Method &amp; Data"
        description="What a judge, agronomist, or farmer needs to evaluate the evidence behind this tool."
      />

      <input
        type="search"
        placeholder="Search methodology and sources (e.g. 'rainfall', 'FAO', 'seasons')"
        className="w-full border border-black/20 dark:border-white/20 rounded-md px-3 py-2 text-sm bg-transparent"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="space-y-4">
        {filteredSections.map((s) => (
          <Card key={s.heading}>
            <h2 className="font-semibold text-base mb-1.5">{s.heading}</h2>
            <div className="text-sm">{s.body}</div>
          </Card>
        ))}
        {filteredSections.length === 0 && <p className="text-sm text-black/50 dark:text-white/50">No methodology sections match &quot;{query}&quot;.</p>}
      </div>

      <div>
        <h2 className="font-semibold text-base mb-2">Full source registry</h2>
        <Card>
          <ExpandableDetails summary={`${filteredSources.length} source${filteredSources.length === 1 ? "" : "s"}`}>
            <table className="w-full text-xs">
              <tbody>
                {filteredSources.map((s) => (
                  <tr key={s.id} className="border-t border-black/5 dark:border-white/10">
                    <td className="py-1.5 pr-2 align-top">
                      <SourceLink id={s.id} />
                    </td>
                    <td className="py-1.5 align-top text-black/60 dark:text-white/60">{s.supportedClaim}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ExpandableDetails>
        </Card>
      </div>
    </main>
  );
}
