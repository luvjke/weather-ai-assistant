import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import * as groq from "@/lib/groq";
import type { ForecastData } from "@/types";

vi.mock("@/lib/groq", () => ({
  getRecommendation: vi.fn(),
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

  it("returns 400 when activity is missing", async () => {
    const response = await POST(makeRequest({ forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when forecast is malformed", async () => {
    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: {} })
    );

    expect(response.status).toBe(400);
  });

  it("returns the recommendation result on success", async () => {
    const result = {
      type: "structured" as const,
      recommendation: {
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "17:00",
        reasoning: "Тепло и солнечно",
      },
    };
    vi.mocked(groq.getRecommendation).mockResolvedValue(result);

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual(result);
  });

  it("returns 502 when getRecommendation throws", async () => {
    vi.mocked(groq.getRecommendation).mockRejectedValue(new Error("Groq is down"));

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: validForecast })
    );

    expect(response.status).toBe(502);
  });

  it("returns a generic 502 message and does not leak internal error details", async () => {
    vi.mocked(groq.getRecommendation).mockRejectedValue(
      new Error("GROQ_API_KEY is not configured")
    );

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(502);
    expect(json).toEqual({ error: "AI временно недоступен, попробуйте позже" });
    expect(JSON.stringify(json)).not.toContain("GROQ_API_KEY");
  });

  it("returns 400 when activity exceeds 500 characters", async () => {
    const response = await POST(
      makeRequest({ activity: "a".repeat(501), forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("accepts activity at exactly 500 characters", async () => {
    const result = {
      type: "structured" as const,
      recommendation: {
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "17:00",
        reasoning: "Тепло и солнечно",
      },
    };
    vi.mocked(groq.getRecommendation).mockResolvedValue(result);

    const response = await POST(
      makeRequest({ activity: "a".repeat(500), forecast: validForecast })
    );

    expect(response.status).toBe(200);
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
      makeRequest({ activity: "покататься на велосипеде", forecast: oversizedForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("accepts forecast hourly arrays at exactly 200 entries", async () => {
    const result = {
      type: "structured" as const,
      recommendation: {
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "17:00",
        reasoning: "Тепло и солнечно",
      },
    };
    vi.mocked(groq.getRecommendation).mockResolvedValue(result);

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

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: maxForecast })
    );

    expect(response.status).toBe(200);
  });
});
