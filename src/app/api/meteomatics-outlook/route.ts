import { NextResponse } from "next/server";
import { fetchMeteomatics, MeteomaticsApiError, MeteomaticsDisabledError } from "@/lib/meteomatics/client";
import { METEOMATICS_CORE_PARAMETERS } from "@/lib/meteomatics/config";
import { normalizeMeteomaticsResponse } from "@/lib/meteomatics/normalize";

const KAYONZA_LOCATION_LABEL = "Kayonza, Rwanda (-1.88, 30.65)";

/**
 * Isolated "Farm Weather Outlook" endpoint - entirely separate from the
 * NASA/crop-rotation pipeline, tagged FORECAST (never OBSERVED), never
 * merged with historical NASA data. CORRECTED 2026-11-14 (P3): returns
 * only the normalized shape the UI needs - never the raw Meteomatics
 * response, which includes an account identifier (`user`) and other
 * provider-internal fields. If the integration isn't configured,
 * responds 200 with status "DISABLED" - this is an optional, inert
 * feature, not a required one.
 */
export async function GET() {
  try {
    const now = new Date();
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const validDateTime = `${now.toISOString()}--${later.toISOString()}:PT3H`;

    const raw = await fetchMeteomatics({
      parameters: [...METEOMATICS_CORE_PARAMETERS],
      validDateTime,
      latitude: -1.88,
      longitude: 30.65,
    });

    const outlook = normalizeMeteomaticsResponse(raw, new Date().toISOString(), KAYONZA_LOCATION_LABEL);

    return NextResponse.json({ status: "OK", tag: "FORECAST", outlook });
  } catch (err) {
    if (err instanceof MeteomaticsDisabledError) {
      return NextResponse.json({ status: "DISABLED", reason: err.message }, { status: 200 });
    }
    if (err instanceof MeteomaticsApiError) {
      return NextResponse.json({ status: "ERROR", reason: err.message }, { status: 502 });
    }
    return NextResponse.json({ status: "ERROR", reason: "Unexpected server error" }, { status: 500 });
  }
}
