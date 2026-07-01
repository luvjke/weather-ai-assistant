import { NextRequest, NextResponse } from "next/server";
import { getRecommendation } from "@/lib/groq";
import type { ForecastData } from "@/types";

interface RecommendRequestBody {
  activity?: unknown;
  forecast?: unknown;
}

function isForecastData(value: unknown): value is ForecastData {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.timezone !== "string") {
    return false;
  }
  if (typeof candidate.hourly !== "object" || candidate.hourly === null) {
    return false;
  }
  const hourly = candidate.hourly as Record<string, unknown>;
  return (
    Array.isArray(hourly.time) &&
    Array.isArray(hourly.temperature) &&
    Array.isArray(hourly.precipitationProbability) &&
    Array.isArray(hourly.windSpeed) &&
    Array.isArray(hourly.weatherCode)
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: RecommendRequestBody;
  try {
    body = (await request.json()) as RecommendRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { activity, forecast } = body;

  if (typeof activity !== "string" || activity.trim().length === 0) {
    return NextResponse.json(
      { error: "Field 'activity' must be a non-empty string" },
      { status: 400 }
    );
  }

  if (!isForecastData(forecast)) {
    return NextResponse.json(
      { error: "Field 'forecast' is missing or malformed" },
      { status: 400 }
    );
  }

  try {
    const result = await getRecommendation(activity, forecast);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `AI временно недоступен: ${message}` },
      { status: 502 }
    );
  }
}
