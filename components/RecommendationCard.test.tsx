import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationCard } from "./RecommendationCard";

describe("RecommendationCard", () => {
  it("shows a loading message while loading", () => {
    render(<RecommendationCard loading />);

    expect(screen.getByText("Подбираю время...")).toBeInTheDocument();
  });

  it("shows an error message when present", () => {
    render(<RecommendationCard error="AI временно недоступен" />);

    expect(screen.getByText("AI временно недоступен")).toBeInTheDocument();
  });

  it("renders a structured recommendation", () => {
    render(
      <RecommendationCard
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.getByText("2026-07-03, 15:00–17:00")).toBeInTheDocument();
    expect(screen.getByText("Тепло и без осадков")).toBeInTheDocument();
  });

  it("falls back to raw text when there is no structured recommendation", () => {
    render(<RecommendationCard rawText="Лучше всего в среду днём" />);

    expect(screen.getByText("Лучше всего в среду днём")).toBeInTheDocument();
  });

  it("renders nothing when there is no data", () => {
    const { container } = render(<RecommendationCard />);

    expect(container).toBeEmptyDOMElement();
  });
});
