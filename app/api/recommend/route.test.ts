import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import * as groq from "@/lib/groq";
import type { ForecastData } from "@/lib/types";

vi.mock("@/lib/groq", () => ({
  getRecommendations: vi.fn(),
}));

const validForecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-01T15:00"],
    temperature: [22.5],
    precipitationProbability: [0],
    windSpeed: [10],
    weatherCode: [1],
  },
};

const validActivities = [{ id: "a1", text: "покататься на велосипеде" }];

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/recommend", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/recommend", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 when activities is missing", async () => {
    const response = await POST(makeRequest({ forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activities is an empty array", async () => {
    const response = await POST(makeRequest({ activities: [], forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activities exceeds 5 entries", async () => {
    const activities = Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, text: "дело" }));

    const response = await POST(makeRequest({ activities, forecast: validForecast }));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("returns 400 when an activity has a duplicate id", async () => {
    const activities = [
      { id: "a1", text: "покататься на велосипеде" },
      { id: "a1", text: "сходить в магазин" },
    ];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when an activity has empty text", async () => {
    const activities = [{ id: "a1", text: "  " }];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activity text exceeds 500 characters", async () => {
    const activities = [{ id: "a1", text: "a".repeat(501) }];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when forecast is malformed", async () => {
    const response = await POST(makeRequest({ activities: validActivities, forecast: {} }));

    expect(response.status).toBe(400);
  });

  it("returns the batch results on success", async () => {
    const results = [
      {
        activityId: "a1",
        type: "structured" as const,
        recommendation: {
          day: "2026-07-01",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и солнечно",
        },
      },
    ];
    vi.mocked(groq.getRecommendations).mockResolvedValue({ type: "batch", results });

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({ results });
  });

  it("returns the raw fallback when the AI response could not be parsed", async () => {
    vi.mocked(groq.getRecommendations).mockResolvedValue({
      type: "raw",
      text: "Лучше всего в среду днём",
    });

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("returns 502 when getRecommendations throws", async () => {
    vi.mocked(groq.getRecommendations).mockRejectedValue(new Error("Groq is down"));

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );

    expect(response.status).toBe(502);
  });

  it("returns a generic 502 message and does not leak internal error details", async () => {
    vi.mocked(groq.getRecommendations).mockRejectedValue(
      new Error("GROQ_API_KEY is not configured")
    );

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(502);
    expect(json).toEqual({ error: "AI временно недоступен, попробуйте позже" });
    expect(JSON.stringify(json)).not.toContain("GROQ_API_KEY");
  });

  it("returns 400 when forecast hourly arrays exceed 200 entries", async () => {
    const oversizedForecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: Array.from({ length: 201 }, (_, i) => `2026-07-01T${i}`),
        temperature: Array.from({ length: 201 }, () => 20),
        precipitationProbability: Array.from({ length: 201 }, () => 0),
        windSpeed: Array.from({ length: 201 }, () => 10),
        weatherCode: Array.from({ length: 201 }, () => 1),
      },
    };

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: oversizedForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("accepts exactly 5 activities and forecast at exactly 200 entries", async () => {
    vi.mocked(groq.getRecommendations).mockResolvedValue({ type: "batch", results: [] });
    const activities = Array.from({ length: 5 }, (_, i) => ({ id: `a${i}`, text: "дело" }));
    const maxForecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: Array.from({ length: 200 }, (_, i) => `2026-07-01T${i}`),
        temperature: Array.from({ length: 200 }, () => 20),
        precipitationProbability: Array.from({ length: 200 }, () => 0),
        windSpeed: Array.from({ length: 200 }, () => 10),
        weatherCode: Array.from({ length: 200 }, () => 1),
      },
    };

    const response = await POST(makeRequest({ activities, forecast: maxForecast }));

    expect(response.status).toBe(200);
  });
});
