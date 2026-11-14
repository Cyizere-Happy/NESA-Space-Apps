import { NextRequest, NextResponse } from "next/server";
import { fetchPowerDaily, PowerApiError } from "@/lib/nasa-power/client";

/**
 * Server-side proxy for NASA POWER - never called directly from the client,
 * per research/06_product_architecture.md. No API key to protect (POWER is
 * public/unauthenticated), but keeping the fetch server-side lets us control
 * caching/retry behavior in one place.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const latitude = Number(searchParams.get("latitude"));
  const longitude = Number(searchParams.get("longitude"));
  const start = searchParams.get("start");
  const end = searchParams.get("end");

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !start ||
    !end ||
    !/^\d{8}$/.test(start) ||
    !/^\d{8}$/.test(end)
  ) {
    return NextResponse.json(
      {
        error:
          "Missing or invalid query params. Required: latitude, longitude (numbers), start, end (YYYYMMDD).",
      },
      { status: 400 }
    );
  }

  try {
    const result = await fetchPowerDaily({ latitude, longitude, start, end });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof PowerApiError) {
      return NextResponse.json(
        { error: err.message, dataAvailable: false },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { error: "Unexpected server error", dataAvailable: false },
      { status: 500 }
    );
  }
}
