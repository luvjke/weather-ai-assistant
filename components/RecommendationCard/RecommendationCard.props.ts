import type { ForecastData, Recommendation } from "@/types";

export interface RecommendationCardProps {
  recommendation?: Recommendation | null;
  rawText?: string | null;
  error?: string | null;
  loading?: boolean;
  /** Used to look up actual conditions (temp, precipitation, sky icon) during the recommended slot. */
  forecast?: ForecastData | null;
}
