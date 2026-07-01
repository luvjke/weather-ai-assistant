import type { ForecastData } from "@/types";

export interface HighlightedSlot {
  activityId: string;
  day: string;
  startTime: string;
  endTime: string;
  reasoning: string;
  colorIndex: number;
}

export interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlots?: HighlightedSlot[];
}
