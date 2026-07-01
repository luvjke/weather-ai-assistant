import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  formatForecastForPrompt,
  buildSystemPrompt,
  parseRecommendation,
  getRecommendation,
} from "./groq";
import type { ForecastData } from "@/types";

describe("formatForecastForPrompt", () => {
  it("formats each hour as a readable line", () => {
    const forecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T15:00", "2026-07-01T16:00"],
        temperature: [22.5, 23.1],
        precipitationProbability: [0, 5],
        windSpeed: [10, 12],
        weatherCode: [1, 2],
      },
    };

    const text = formatForecastForPrompt(forecast);

    expect(text).toBe(
      "2026-07-01T15:00 | 22.5°C | осадки 0% | ветер 10 км/ч | преимущественно ясно\n" +
        "2026-07-01T16:00 | 23.1°C | осадки 5% | ветер 12 км/ч | переменная облачность"
    );
  });
});

describe("buildSystemPrompt", () => {
  it("includes the forecast text and JSON format instructions", () => {
    const prompt = buildSystemPrompt("FORECAST_LINES");

    expect(prompt).toContain("FORECAST_LINES");
    expect(prompt).toContain('"day"');
    expect(prompt).toContain('"startTime"');
    expect(prompt).toContain('"endTime"');
    expect(prompt).toContain('"reasoning"');
  });
});

describe("parseRecommendation", () => {
  it("parses a valid JSON recommendation", () => {
    const raw = JSON.stringify({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и без осадков",
    });

    expect(parseRecommendation(raw)).toEqual({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и без осадков",
    });
  });

  it("throws for invalid JSON", () => {
    expect(() => parseRecommendation("not json")).toThrow(
      "Recommendation response is not valid JSON"
    );
  });

  it("throws when required fields are missing", () => {
    const raw = JSON.stringify({ day: "2026-07-03" });

    expect(() => parseRecommendation(raw)).toThrow(
      "Recommendation response is missing required fields"
    );
  });

  it("throws when fields have the wrong type", () => {
    const raw = JSON.stringify({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: 42,
    });

    expect(() => parseRecommendation(raw)).toThrow(
      "Recommendation response has fields of the wrong type"
    );
  });
});

describe("getRecommendation", () => {
  const forecast: ForecastData = {
    timezone: "Europe/Berlin",
    hourly: {
      time: ["2026-07-01T15:00"],
      temperature: [22.5],
      precipitationProbability: [0],
      windSpeed: [10],
      weatherCode: [1],
    },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
  });

  it("throws when GROQ_API_KEY is not configured", async () => {
    delete process.env.GROQ_API_KEY;

    await expect(
      getRecommendation("покататься на велосипеде", forecast)
    ).rejects.toThrow("GROQ_API_KEY is not configured");
  });

  it("calls the Groq API and returns a structured recommendation", async () => {
    const recommendation = {
      day: "2026-07-01",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и солнечно",
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: JSON.stringify(recommendation) } }],
        }),
    } as Response);

    const result = await getRecommendation("покататься на велосипеде", forecast);

    expect(result).toEqual({ type: "structured", recommendation });
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("returns raw text when the model's content is not valid JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: "Лучше всего в среду днём" } }],
        }),
    } as Response);

    const result = await getRecommendation("покататься на велосипеде", forecast);

    expect(result).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("throws when the Groq request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    } as Response);

    await expect(
      getRecommendation("покататься на велосипеде", forecast)
    ).rejects.toThrow("Groq request failed with status 429");
  });
});
