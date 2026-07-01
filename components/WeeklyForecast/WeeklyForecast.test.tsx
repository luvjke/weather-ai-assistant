import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeeklyForecast } from "./WeeklyForecast";
import { ACTIVITY_COLORS } from "@/lib/activityColors";
import type { ForecastData } from "@/types";
import type { HighlightedSlot } from "./WeeklyForecast.props";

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

  it("shows the min/max temperature for each day", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText("23–23°")).toBeInTheDocument();
    expect(screen.getByText("19–19°")).toBeInTheDocument();
  });

  it("splits a day into segments whenever the sky condition changes", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByTestId("segment-2026-07-01-15")).toBeInTheDocument();
    expect(screen.getByTestId("segment-2026-07-01-16")).toBeInTheDocument();
  });

  it("merges consecutive hours with the same condition into one segment", () => {
    const sameCondition: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T08:00", "2026-07-01T09:00", "2026-07-01T10:00"],
        temperature: [10, 11, 12],
        precipitationProbability: [0, 0, 0],
        windSpeed: [5, 5, 5],
        weatherCode: [0, 0, 0],
      },
    };
    render(<WeeklyForecast forecast={sameCondition} />);

    expect(screen.getByTestId("segment-2026-07-01-8")).toBeInTheDocument();
    expect(screen.queryByTestId("segment-2026-07-01-9")).not.toBeInTheDocument();
  });

  it("renders a weather icon inside each segment", () => {
    render(<WeeklyForecast forecast={forecast} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment.querySelector("svg")).toBeTruthy();
  });

  it("shows a tooltip with the time range, condition, and temperature", () => {
    render(<WeeklyForecast forecast={forecast} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment).toHaveAttribute("title", "15:00–16:00 · преимущественно ясно · 23–23°");
  });

  it("adds a precipitation note to the tooltip when significant", () => {
    const rainy: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T15:00"],
        temperature: [18],
        precipitationProbability: [70],
        windSpeed: [10],
        weatherCode: [63],
      },
    };
    render(<WeeklyForecast forecast={rainy} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment.getAttribute("title")).toContain("осадки 70%");
  });

  it("positions a highlight over its recommended hour range", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const highlight = screen.getByTestId("highlight-2026-07-01-a1");
    expect(parseFloat(highlight.style.left)).toBeCloseTo(62.5, 1);
    expect(parseFloat(highlight.style.width)).toBeCloseTo(4.1667, 1);
  });

  it("shows a tooltip on the highlight with the day, time range, and AI reasoning", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const highlight = screen.getByTestId("highlight-2026-07-01-a1");
    expect(highlight.getAttribute("title")).toContain("15:00–16:00");
    expect(highlight.getAttribute("title")).toContain("Тепло и без осадков");
  });

  it("renders one highlight per activity scheduled on the same day, each in its own color", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло",
        colorIndex: 0,
      },
      {
        activityId: "a2",
        day: "2026-07-01",
        startTime: "16:00",
        endTime: "17:00",
        reasoning: "Сухо",
        colorIndex: 1,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const first = screen.getByTestId("highlight-2026-07-01-a1");
    const second = screen.getByTestId("highlight-2026-07-01-a2");
    expect(first.innerHTML).toContain(ACTIVITY_COLORS[0]);
    expect(first.innerHTML).not.toContain(ACTIVITY_COLORS[1]);
    expect(second.innerHTML).toContain(ACTIVITY_COLORS[1]);
  });

  it("does not render a highlight for days that are not recommended", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    expect(screen.queryByTestId("highlight-2026-07-02-a1")).not.toBeInTheDocument();
  });

  it("does not render any highlight when no slots are recommended", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.queryByTestId("highlight-2026-07-01-a1")).not.toBeInTheDocument();
  });

  it("marks the whole recommended day, not just the hour range", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    expect(screen.getByTestId("recommended-day-2026-07-01")).toHaveClass("ring-highlight");
    expect(screen.queryByTestId("recommended-day-2026-07-02")).not.toBeInTheDocument();
  });
});
