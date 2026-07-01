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
});
