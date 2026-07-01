import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeeklyForecast } from "./WeeklyForecast";
import type { ForecastData } from "@/types";

const forecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-01T15:00", "2026-07-01T16:00", "2026-07-02T15:00"],
    temperature: [22.5, 23.1, 19.4],
    precipitationProbability: [0, 5, 40],
    windSpeed: [10, 12, 20],
    weatherCode: [1, 2, 61],
  },
};

describe("WeeklyForecast", () => {
  it("groups hours under their day and shows hourly details", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText("2026-07-01")).toBeInTheDocument();
    expect(screen.getByText("2026-07-02")).toBeInTheDocument();
    expect(
      screen.getByText("15:00 — 22.5°C, осадки 0%, ветер 10 км/ч, преимущественно ясно")
    ).toBeInTheDocument();
  });

  it("highlights the recommended slot", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-01T15:00")).toHaveClass("bg-yellow-200");
    expect(screen.getByTestId("hour-2026-07-01T16:00")).not.toHaveClass("bg-yellow-200");
  });

  it("does not highlight hours on other days", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-02T15:00")).not.toHaveClass("bg-yellow-200");
  });
});
