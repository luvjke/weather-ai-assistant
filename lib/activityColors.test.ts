import { describe, it, expect } from "vitest";
import { pickColorIndex } from "./activityColors";
import { ACTIVITY_COLORS } from "@/lib/constants";
import type { Activity } from "@/lib/types";

describe("ACTIVITY_COLORS", () => {
  it("has exactly 5 colors", () => {
    expect(ACTIVITY_COLORS).toHaveLength(5);
  });
});

describe("pickColorIndex", () => {
  it("returns index 0 for an empty list", () => {
    expect(pickColorIndex([])).toBe(0);
  });

  it("returns the next unused index", () => {
    const activities: Activity[] = [
      { id: "a", text: "a", colorIndex: 0 },
      { id: "b", text: "b", colorIndex: 1 },
    ];

    expect(pickColorIndex(activities)).toBe(2);
  });

  it("reuses the lowest freed index after removal", () => {
    const activities: Activity[] = [{ id: "b", text: "b", colorIndex: 1 }];

    expect(pickColorIndex(activities)).toBe(0);
  });

  it("skips over gaps to find the lowest unused index among several", () => {
    const activities: Activity[] = [
      { id: "a", text: "a", colorIndex: 0 },
      { id: "c", text: "c", colorIndex: 2 },
    ];

    expect(pickColorIndex(activities)).toBe(1);
  });
});
