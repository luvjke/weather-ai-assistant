import { NextRequest, NextResponse } from "next/server";
import { getRecommendations } from "@/lib/groq";
import type { ForecastData } from "@/types";

interface RecommendRequestBody {
  activities?: unknown;
  forecast?: unknown;
}

interface ActivityInput {
  id?: unknown;
  text?: unknown;
}

interface ValidActivity {
  id: string;
  text: string;
}

const MAX_ACTIVITY_LENGTH = 500;
const MAX_ACTIVITIES = 5;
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

function parseActivities(value: unknown): ValidActivity[] | string {
  if (!Array.isArray(value) || value.length === 0) {
    return "Field 'activities' must be a non-empty array";
  }
  if (value.length > MAX_ACTIVITIES) {
    return `Field 'activities' must not exceed ${MAX_ACTIVITIES} entries`;
  }

  const seenIds = new Set<string>();
  const parsed: ValidActivity[] = [];

  for (const entry of value as ActivityInput[]) {
    if (typeof entry !== "object" || entry === null) {
      return "Each activity must be an object with 'id' and 'text'";
    }
    const { id, text } = entry;
    if (typeof id !== "string" || id.trim().length === 0) {
      return "Each activity must have a non-empty string 'id'";
    }
    if (typeof text !== "string" || text.trim().length === 0) {
      return "Each activity must have a non-empty string 'text'";
    }
    if (text.length > MAX_ACTIVITY_LENGTH) {
      return `Each activity 'text' must not exceed ${MAX_ACTIVITY_LENGTH} characters`;
    }
    if (seenIds.has(id)) {
      return "Activity ids must be unique";
    }
    seenIds.add(id);
    parsed.push({ id, text });
  }

  return parsed;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: RecommendRequestBody;
  try {
    body = (await request.json()) as RecommendRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { activities, forecast } = body;

  const parsedActivities = parseActivities(activities);
  if (typeof parsedActivities === "string") {
    return NextResponse.json({ error: parsedActivities }, { status: 400 });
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
    const result = await getRecommendations(parsedActivities, forecast);
    if (result.type === "batch") {
      return NextResponse.json({ results: result.results });
    }
    return NextResponse.json({ type: "raw", text: result.text });
  } catch (error) {
    console.error("getRecommendations failed:", error);
    return NextResponse.json(
      { error: "AI временно недоступен, попробуйте позже" },
      { status: 502 }
    );
  }
}
