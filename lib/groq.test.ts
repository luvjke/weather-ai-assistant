import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  formatForecastForPrompt,
  buildSystemPrompt,
  buildActivitiesMessage,
  parseRecommendation,
  parseBatchRecommendations,
  getRecommendations,
} from "./groq";
import type { ForecastData } from "@/lib/types";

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
  it("includes the forecast text and batch JSON format instructions", () => {
    const prompt = buildSystemPrompt("FORECAST_LINES");

    expect(prompt).toContain("FORECAST_LINES");
    expect(prompt).toContain('"results"');
    expect(prompt).toContain('"id"');
    expect(prompt).toContain('"day"');
    expect(prompt).toContain('"startTime"');
    expect(prompt).toContain('"endTime"');
    expect(prompt).toContain('"reasoning"');
  });
});

describe("buildActivitiesMessage", () => {
  it("formats each activity as 'id: text' on its own line", () => {
    const message = buildActivitiesMessage([
      { id: "a1", text: "покататься на велосипеде" },
      { id: "a2", text: "сходить в магазин" },
    ]);

    expect(message).toBe("a1: покататься на велосипеде\na2: сходить в магазин");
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

describe("parseBatchRecommendations", () => {
  it("maps each result to its activity id", () => {
    const raw = JSON.stringify({
      results: [
        { id: "a1", day: "2026-07-03", startTime: "15:00", endTime: "17:00", reasoning: "Тепло" },
        { id: "a2", day: "2026-07-04", startTime: "09:00", endTime: "10:00", reasoning: "Сухо" },
      ],
    });

    const results = parseBatchRecommendations(raw, ["a1", "a2"]);

    expect(results).toEqual([
      {
        activityId: "a1",
        type: "structured",
        recommendation: {
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло",
        },
      },
      {
        activityId: "a2",
        type: "structured",
        recommendation: {
          day: "2026-07-04",
          startTime: "09:00",
          endTime: "10:00",
          reasoning: "Сухо",
        },
      },
    ]);
  });

  it("marks an activity as an error when its id is missing from the results", () => {
    const raw = JSON.stringify({
      results: [
        { id: "a1", day: "2026-07-03", startTime: "15:00", endTime: "17:00", reasoning: "Тепло" },
      ],
    });

    const results = parseBatchRecommendations(raw, ["a1", "a2"]);

    expect(results).toContainEqual({
      activityId: "a2",
      type: "error",
      error: "AI не смог подобрать время для этого дела",
    });
  });

  it("throws for invalid JSON", () => {
    expect(() => parseBatchRecommendations("not json", ["a1"])).toThrow();
  });

  it("throws when the 'results' array is missing", () => {
    expect(() => parseBatchRecommendations(JSON.stringify({}), ["a1"])).toThrow(
      "Recommendation response is missing a 'results' array"
    );
  });
});

describe("getRecommendations", () => {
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
  const activities = [{ id: "a1", text: "покататься на велосипеде" }];

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
  });

  it("throws when GROQ_API_KEY is not configured", async () => {
    delete process.env.GROQ_API_KEY;

    await expect(getRecommendations(activities, forecast)).rejects.toThrow(
      "GROQ_API_KEY is not configured"
    );
  });

  it("calls the Groq API and returns structured recommendations", async () => {
    const raw = {
      results: [
        {
          id: "a1",
          day: "2026-07-01",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и солнечно",
        },
      ],
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: JSON.stringify(raw) } }],
        }),
    } as Response);

    const result = await getRecommendations(activities, forecast);

    expect(result).toEqual({
      type: "batch",
      results: [
        {
          activityId: "a1",
          type: "structured",
          recommendation: {
            day: "2026-07-01",
            startTime: "15:00",
            endTime: "17:00",
            reasoning: "Тепло и солнечно",
          },
        },
      ],
    });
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

    const result = await getRecommendations(activities, forecast);

    expect(result).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("throws when the Groq request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    } as Response);

    await expect(getRecommendations(activities, forecast)).rejects.toThrow(
      "Groq request failed with status 429"
    );
  });
});
