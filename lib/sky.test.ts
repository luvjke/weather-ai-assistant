import { describe, it, expect } from "vitest";
import {
  getSkyCondition,
  getDaypart,
  getSkyState,
  findNearestHourIndex,
  isLightColor,
  getLocalTimeLabel,
  formatDayLabel,
} from "./sky";

describe("getSkyCondition", () => {
  it("groups WMO codes into named conditions", () => {
    expect(getSkyCondition(0)).toBe("clear");
    expect(getSkyCondition(1)).toBe("clear");
    expect(getSkyCondition(3)).toBe("cloudy");
    expect(getSkyCondition(63)).toBe("rain");
    expect(getSkyCondition(73)).toBe("snow");
    expect(getSkyCondition(95)).toBe("storm");
  });

  it("falls back to cloudy for an unknown code", () => {
    expect(getSkyCondition(999)).toBe("cloudy");
  });
});

describe("getDaypart", () => {
  it("buckets hours into dawn/day/dusk/night", () => {
    expect(getDaypart(6)).toBe("dawn");
    expect(getDaypart(12)).toBe("day");
    expect(getDaypart(18)).toBe("dusk");
    expect(getDaypart(23)).toBe("night");
    expect(getDaypart(2)).toBe("night");
  });

  it("has boundary hours belong to the later bucket", () => {
    expect(getDaypart(5)).toBe("dawn");
    expect(getDaypart(8)).toBe("day");
    expect(getDaypart(17)).toBe("dusk");
    expect(getDaypart(21)).toBe("night");
  });
});

describe("getSkyState", () => {
  it("returns a gradient, glass tint, and swatch color for a clear day", () => {
    const state = getSkyState(0, 12);

    expect(state.condition).toBe("clear");
    expect(state.daypart).toBe("day");
    expect(state.gradient).toContain("linear-gradient");
    expect(state.glassTint).toBe("light");
    expect(state.swatchColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("returns a dark glass tint for a clear night", () => {
    const state = getSkyState(0, 2);

    expect(state.daypart).toBe("night");
    expect(state.glassTint).toBe("dark");
  });
});

describe("isLightColor", () => {
  it("treats near-white colors as light", () => {
    expect(isLightColor("#eaf6ff")).toBe(true);
  });

  it("treats near-black colors as dark", () => {
    expect(isLightColor("#050814")).toBe(false);
  });
});

describe("getLocalTimeLabel", () => {
  it("formats the local time as zero-padded HH:MM", () => {
    const date = new Date("2026-07-01T13:37:00Z");

    expect(getLocalTimeLabel("UTC", date)).toBe("13:37");
  });

  it("converts to the target timezone", () => {
    const date = new Date("2026-07-01T13:37:00Z");

    expect(getLocalTimeLabel("Europe/Berlin", date)).toBe("15:37");
  });
});

describe("formatDayLabel", () => {
  it("formats a date as a short weekday plus day.month", () => {
    expect(formatDayLabel("2026-07-01")).toContain("01.07");
  });
});

describe("findNearestHourIndex", () => {
  const times = [
    "2026-07-01T00:00",
    "2026-07-01T01:00",
    "2026-07-01T02:00",
    "2026-07-01T03:00",
  ];

  it("finds the most recent hour at or before now", () => {
    const now = new Date("2026-07-01T01:30:00Z");
    const index = findNearestHourIndex(times, "UTC", now);

    expect(index).toBe(1);
  });

  it("returns the first index when now is before all times", () => {
    const now = new Date("2025-01-01T00:00:00Z");
    const index = findNearestHourIndex(times, "UTC", now);

    expect(index).toBe(0);
  });
});
