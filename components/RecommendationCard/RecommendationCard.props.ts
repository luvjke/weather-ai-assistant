import type { ForecastData, Recommendation } from "@/lib/types";

export interface RecommendationCardProps {
  activityText: string;
  colorIndex: number;
  recommendation?: Recommendation | null;
  error?: string | null;
  loading?: boolean;
  /** Used to look up actual conditions (temp, precipitation, sky icon) during the recommended slot. */
  forecast?: ForecastData | null;
}
