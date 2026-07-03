import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationCard } from "./RecommendationCard";
import type { ForecastData } from "@/lib/types";

const forecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-03T15:00", "2026-07-03T16:00", "2026-07-03T17:00"],
    temperature: [20, 22, 19],
    precipitationProbability: [10, 30, 0],
    windSpeed: [5, 6, 4],
    weatherCode: [1, 1, 2],
  },
};

describe("RecommendationCard", () => {
  it("always shows the activity text", () => {
    render(<RecommendationCard activityText="покататься на велосипеде" colorIndex={0} />);

    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
  });

  it("shows a loading message while loading", () => {
    render(<RecommendationCard activityText="покататься на велосипеде" colorIndex={0} loading />);

    expect(screen.getByText("Подбираю время...")).toBeInTheDocument();
  });

  it("shows an error message when present", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        error="AI не смог подобрать время для этого дела"
      />
    );

    expect(screen.getByText("AI не смог подобрать время для этого дела")).toBeInTheDocument();
  });

  it("renders a structured recommendation", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.getByText(/03\.07/)).toBeInTheDocument();
    expect(screen.getByText(/15:00–17:00/)).toBeInTheDocument();
    expect(screen.getByText("Тепло и без осадков")).toBeInTheDocument();
  });

  it("shows actual weather for the recommended slot when a forecast is provided", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
        forecast={forecast}
      />
    );

    expect(screen.getByText("20–22°")).toBeInTheDocument();
    expect(screen.getByText("преимущественно ясно")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
  });

  it("omits the weather line when no forecast is provided", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.queryByText(/°/)).not.toBeInTheDocument();
  });
});
