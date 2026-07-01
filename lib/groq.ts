import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation, RecommendationResult } from "@/types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

export function formatForecastForPrompt(forecast: ForecastData): string {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } =
    forecast.hourly;

  const lines = time.map((isoTime, index) => {
    const description = describeWeatherCode(weatherCode[index]);
    return `${isoTime} | ${temperature[index]}°C | осадки ${precipitationProbability[index]}% | ветер ${windSpeed[index]} км/ч | ${description}`;
  });

  return lines.join("\n");
}

export function buildSystemPrompt(forecastText: string): string {
  return `Ты — ассистент по погоде. Тебе дан почасовой прогноз погоды на 7 дней вперёд (формат "ISO-время | температура | осадки | ветер | описание"):

${forecastText}

Пользователь опишет дело, которое хочет сделать. Подбери ОДИН лучший день и временной интервал из прогноза для этого дела и кратко объясни почему.

Ответь СТРОГО в формате JSON без какого-либо другого текста:
{"day": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", "reasoning": "краткое объяснение на русском языке"}`;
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

interface GroqResponse {
  choices: { message: { content: string } }[];
}

export async function getRecommendation(
  activity: string,
  forecast: ForecastData
): Promise<RecommendationResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const forecastText = formatForecastForPrompt(forecast);
  const systemPrompt = buildSystemPrompt(forecastText);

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
        { role: "user", content: activity },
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
    const recommendation = parseRecommendation(content);
    return { type: "structured", recommendation };
  } catch {
    return { type: "raw", text: content };
  }
}
