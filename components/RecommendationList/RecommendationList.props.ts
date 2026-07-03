import type { Activity, ActivityRecommendationResult, ForecastData } from "@/lib/types";

export interface RecommendationListProps {
  activities: Activity[];
  results: ActivityRecommendationResult[] | null;
  rawFallbackText: string | null;
  loading: boolean;
  forecast: ForecastData | null;
}
