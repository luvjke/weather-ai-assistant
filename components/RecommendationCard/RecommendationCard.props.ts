import type { Recommendation } from "@/types";

export interface RecommendationCardProps {
  recommendation?: Recommendation | null;
  rawText?: string | null;
  error?: string | null;
  loading?: boolean;
}
