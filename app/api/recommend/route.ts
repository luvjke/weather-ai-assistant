import { NextRequest, NextResponse } from "next/server";
import { getRecommendation } from "@/lib/groq";
import type { ForecastData } from "@/types";

interface RecommendRequestBody {
  activity?: unknown;
  forecast?: unknown;
}

const MAX_ACTIVITY_LENGTH = 500;
const MAX_HOURLY_ENTRIES = 200;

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

// Assumes isForecastData(value) already returned true — only checks size, not shape.
function isReasonablySizedForecast(forecast: ForecastData): boolean {
  const { hourly } = forecast;
  return (
    hourly.time.length <= MAX_HOURLY_ENTRIES &&
    hourly.temperature.length <= MAX_HOURLY_ENTRIES &&
    hourly.precipitationProbability.length <= MAX_HOURLY_ENTRIES &&
    hourly.windSpeed.length <= MAX_HOURLY_ENTRIES &&
    hourly.weatherCode.length <= MAX_HOURLY_ENTRIES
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

  if (activity.length > MAX_ACTIVITY_LENGTH) {
    return NextResponse.json(
      { error: `Field 'activity' must not exceed ${MAX_ACTIVITY_LENGTH} characters` },
      { status: 400 }
    );
  }

  if (!isForecastData(forecast)) {
    return NextResponse.json(
      { error: "Field 'forecast' is missing or malformed" },
      { status: 400 }
    );
  }

  if (!isReasonablySizedForecast(forecast)) {
    return NextResponse.json(
      {
        error: `Field 'forecast.hourly' arrays must not exceed ${MAX_HOURLY_ENTRIES} entries`,
      },
      { status: 400 }
    );
  }

  try {
    const result = await getRecommendation(activity, forecast);
    return NextResponse.json(result);
  } catch (error) {
    console.error("getRecommendation failed:", error);
    return NextResponse.json(
      { error: "AI временно недоступен, попробуйте позже" },
      { status: 502 }
    );
  }
}
