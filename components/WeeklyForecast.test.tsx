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
  it("groups hours under their day, one row per day", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText(/01\.07/)).toBeInTheDocument();
    expect(screen.getByText(/02\.07/)).toBeInTheDocument();
  });

  it("renders an hour swatch for every hourly data point, with an accessible tooltip", () => {
    render(<WeeklyForecast forecast={forecast} />);

    const swatch = screen.getByTestId("hour-2026-07-01T15:00");
    expect(swatch).toHaveAttribute("title", "15:00 · 23° · преимущественно ясно");
  });

  it("shows the min/max temperature for each day", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText("23–23°")).toBeInTheDocument();
    expect(screen.getByText("19–19°")).toBeInTheDocument();
  });

  it("highlights the recommended slot", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-01T15:00")).toHaveClass("swatch-highlighted");
    expect(screen.getByTestId("hour-2026-07-01T16:00")).not.toHaveClass("swatch-highlighted");
  });

  it("does not highlight hours on other days", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-02T15:00")).not.toHaveClass("swatch-highlighted");
  });
});
