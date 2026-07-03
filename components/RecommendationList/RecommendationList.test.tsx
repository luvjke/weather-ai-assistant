import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationList } from "./RecommendationList";
import type { Activity, ActivityRecommendationResult } from "@/lib/types";

const activities: Activity[] = [
  { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
  { id: "a2", text: "сходить в магазин", colorIndex: 1 },
];

describe("RecommendationList", () => {
  it("renders nothing when there are no activities", () => {
    const { container } = render(
      <RecommendationList
        activities={[]}
        results={null}
        rawFallbackText={null}
        loading={false}
        forecast={null}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders one card per activity while loading", () => {
    render(
      <RecommendationList
        activities={activities}
        results={null}
        rawFallbackText={null}
        loading
        forecast={null}
      />
    );

    expect(screen.getAllByText("Подбираю время...")).toHaveLength(2);
    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
    expect(screen.getByText("сходить в магазин")).toBeInTheDocument();
  });

  it("matches each result to its activity by id", () => {
    const results: ActivityRecommendationResult[] = [
      {
        activityId: "a2",
        type: "structured",
        recommendation: {
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        },
      },
      {
        activityId: "a1",
        type: "error",
        error: "AI не смог подобрать время для этого дела",
      },
    ];

    render(
      <RecommendationList
        activities={activities}
        results={results}
        rawFallbackText={null}
        loading={false}
        forecast={null}
      />
    );

    expect(screen.getByText("AI не смог подобрать время для этого дела")).toBeInTheDocument();
    expect(screen.getByText(/03\.07/)).toBeInTheDocument();
  });

  it("shows a shared banner instead of per-item cards when the whole response was unparseable", () => {
    render(
      <RecommendationList
        activities={activities}
        results={null}
        rawFallbackText="Лучше всего в среду днём"
        loading={false}
        forecast={null}
      />
    );

    expect(screen.getByText("Лучше всего в среду днём")).toBeInTheDocument();
    expect(screen.queryByText("покататься на велосипеде")).not.toBeInTheDocument();
  });
});
