import { describeWeatherCode } from "@/lib/weatherCodes";
import type {
  ActivityRecommendationResult,
  ForecastData,
  Recommendation,
  RecommendBatchResult,
} from "@/types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

export function formatForecastForPrompt(forecast: ForecastData): string {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } = forecast.hourly;

  const lines = time.map((isoTime, index) => {
    const description = describeWeatherCode(weatherCode[index]);
    return `${isoTime} | ${temperature[index]}°C | осадки ${precipitationProbability[index]}% | ветер ${windSpeed[index]} км/ч | ${description}`;
  });

  return lines.join("\n");
}

export function buildSystemPrompt(forecastText: string): string {
  return `Ты — ассистент по погоде. Тебе дан почасовой прогноз погоды на 7 дней вперёд (формат "ISO-время | температура | осадки | ветер | описание"):

${forecastText}

Пользователь пришлёт список дел, которые хочет сделать, в формате "id: описание дела" (по одному на строке). Для каждого дела подбери ОДИН лучший день и временной интервал из прогноза и кратко объясни почему. Если дел несколько, старайся не давать им пересекающиеся по времени интервалы — как при составлении реального расписания на день, — если это не мешает подобрать хорошую погоду для каждого дела.

Ответь СТРОГО в формате JSON без какого-либо другого текста:
{"results": [{"id": "id дела", "day": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", "reasoning": "краткое объяснение на русском языке"}, ...]}

Массив "results" должен содержать ровно один объект для каждого id из списка дел.`;
}

export function buildActivitiesMessage(activities: { id: string; text: string }[]): string {
  return activities.map((activity) => `${activity.id}: ${activity.text}`).join("\n");
}

export function parseRecommendation(rawContent: string): Recommendation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error("Recommendation response is not valid JSON");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("day" in parsed) ||
    !("startTime" in parsed) ||
    !("endTime" in parsed) ||
    !("reasoning" in parsed)
  ) {
    throw new Error("Recommendation response is missing required fields");
  }

  const { day, startTime, endTime, reasoning } = parsed as Record<string, unknown>;

  if (
    typeof day !== "string" ||
    typeof startTime !== "string" ||
    typeof endTime !== "string" ||
    typeof reasoning !== "string"
  ) {
    throw new Error("Recommendation response has fields of the wrong type");
  }

  return { day, startTime, endTime, reasoning };
}

function isRecommendationShape(value: unknown): value is Recommendation {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { day, startTime, endTime, reasoning } = value as Record<string, unknown>;
  return (
    typeof day === "string" &&
    typeof startTime === "string" &&
    typeof endTime === "string" &&
    typeof reasoning === "string"
  );
}

export function parseBatchRecommendations(
  rawContent: string,
  activityIds: string[]
): ActivityRecommendationResult[] {
  const parsed: unknown = JSON.parse(rawContent);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("results" in parsed) ||
    !Array.isArray((parsed as { results: unknown }).results)
  ) {
    throw new Error("Recommendation response is missing a 'results' array");
  }

  const byId = new Map<string, Recommendation>();
  for (const entry of (parsed as { results: unknown[] }).results) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      typeof (entry as { id?: unknown }).id !== "string"
    ) {
      continue;
    }
    const { id, ...rest } = entry as { id: string } & Record<string, unknown>;
    if (isRecommendationShape(rest)) {
      byId.set(id, rest);
    }
  }

  return activityIds.map((activityId) => {
    const recommendation = byId.get(activityId);
    if (!recommendation) {
      return {
        activityId,
        type: "error",
        error: "AI не смог подобрать время для этого дела",
      };
    }
    return { activityId, type: "structured", recommendation };
  });
}

interface GroqResponse {
  choices: { message: { content: string } }[];
}

export async function getRecommendations(
  activities: { id: string; text: string }[],
  forecast: ForecastData
): Promise<RecommendBatchResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const forecastText = formatForecastForPrompt(forecast);
  const systemPrompt = buildSystemPrompt(forecastText);
  const userMessage = buildActivitiesMessage(activities);

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq request failed with status ${response.status}`);
  }

  const data = (await response.json()) as GroqResponse;
  const content = data.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Groq response did not contain any content");
  }

  try {
    const results = parseBatchRecommendations(
      content,
      activities.map((activity) => activity.id)
    );
    return { type: "batch", results };
  } catch {
    return { type: "raw", text: content };
  }
}
