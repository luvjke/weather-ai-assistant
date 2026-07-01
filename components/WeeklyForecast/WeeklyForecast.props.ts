import type { ForecastData, Recommendation } from "@/types";

export interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlot?: Recommendation | null;
}
