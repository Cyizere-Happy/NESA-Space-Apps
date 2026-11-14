# FieldShift Intelligence

A climate-evidence and crop-rotation trade-off explorer for Kayonza, Rwanda, built for the
2026 NASA Space Apps Challenge, *Field Shift: Adapting Farms with NASA Data*.

**This is a decision-support prototype, not a validated yield predictor, a certified planting
advisory service, or a guarantee of any outcome.** Every number is labeled with its source,
completeness, and limitations. See `/methodology` in the running app, or `../research/` in this
repository, for the full evidence trail.

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### Optional: Meteomatics forecast integration

Disabled by default. To enable the optional "Farm Weather Outlook" page, copy
`.env.local.example` to `.env.local` and fill in real Meteomatics credentials there
(`.env.local` is gitignored - never commit real credentials, and never paste them into chat
with an AI assistant). Leave `METEOMATICS_ENABLED=false` to keep it off.

## Scripts

- `npm run dev` - local development server
- `npm run build` - production build (also runs TypeScript checking)
- `npm test` - Vitest unit/integration test suite (`npx vitest run`)
- `npm run lint` - ESLint

## Architecture

```
src/lib/nasa-power/       NASA POWER Daily API client, Zod schema, types
src/lib/seasons/          NISR Season A/B/C window construction
src/lib/climate-metrics/  Pure seasonal aggregation (precip total, dry-spell, etc.)
src/lib/crop-rotation/    Deterministic rotation comparator engine
src/lib/scenarios/        Hypothetical climate scenario simulator
src/lib/meteomatics/      Optional, isolated, disabled-by-default forecast client
src/app/api/              Server-side routes proxying the above to the UI
src/app/explorer/         Kayonza Climate Explorer screen
src/app/scenario-lab/     Rotation & Scenario Lab screen
src/app/farm-weather-outlook/  Optional Meteomatics forecast screen
src/app/methodology/      Evidence, citations, and limitations page
```

Dataset layer, scientific calculations, and UI are kept in separate modules by design, each
independently unit-tested. See `../research/06_product_architecture.md` for the full rationale.

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import it into Vercel, with this `web/` directory as the project root.
3. No environment variables are required for the core app (NASA POWER needs no API key). Only
   set `METEOMATICS_ENABLED`/`METEOMATICS_USERNAME`/`METEOMATICS_PASSWORD` in Vercel's project
   settings if you want the optional forecast page enabled in production.
4. Deploy. No database or background services are required.

## Reproducible demo script

1. Open `/explorer`. Select Season A, year 2024 (ag-year 2024/25). Observe: 797.68mm seasonal
   rainfall, 100% complete (181/181 days), source NASA POWER (MERRA2), grid footprint disclosed
   as ~56×70km, daily precipitation chart with real values.
2. Open `/scenario-lab`. Season A, 2024, previous crop "Maize", priority "Minimize drought risk",
   no irrigation, soil notes "sandy, drains quickly". Click "Compare rotations".
3. On the Historical baseline tab: three comparators, each with a water-adequacy relation, cited
   rationale, and explicit missing-information list.
4. Switch to the "Reduced rainfall (-20%)" tab: observe the adjusted rainfall value and whether
   any comparator's relation changed - and that the UI says so explicitly either way.
5. Switch to "Increased heat (+2°C)": observe the adjusted temperature value.
6. Open `/methodology` to review the full evidence trail and limitations.
7. (Optional, if Meteomatics is configured) Open `/farm-weather-outlook` to see the short-range
   forecast, visibly tagged and separated from the historical evidence above.

## Known limitations (see `../research/` for full detail)

- The official challenge's Resources list (NASA-dataset award eligibility) was not independently
  verifiable from this environment as of this writing - confirm against the live challenge page
  before final submission.
- No Kayonza-specific (sub-district) climate dataset exists independently of NASA POWER's grid
  cell; district-level claims in the research docs trace to limited secondary sources.
- No independent ground-truth validation against a local rain gauge was performed.
- The Meteomatics soil-moisture parameters are confirmed *present* in one hackathon trial
  account, not confirmed *scientifically reliable at individual farm scale*.

## AI-tool disclosure

This project's research, planning, and implementation were developed with AI assistance from
Claude (Anthropic) - used for NASA/Rwanda-source dataset verification via live API calls and
document fetches, implementation code, and documentation drafting. All cited facts were verified
via live requests during development, with explicit UNVERIFIED/NOT AVAILABLE labeling where
verification was not possible. Per NASA Space Apps GO Team guidance
(github.com/nasa/spaceapps/discussions/1849), this acknowledges AI-generated code and data
analysis in descriptive text and metadata, as required.
