import type { Recommendation } from "@/types";

interface RecommendationCardProps {
  recommendation?: Recommendation | null;
  rawText?: string | null;
  error?: string | null;
  loading?: boolean;
}

export function RecommendationCard({
  recommendation,
  rawText,
  error,
  loading = false,
}: RecommendationCardProps) {
  if (loading) {
    return (
      <p className="font-data text-sm text-[var(--glass-fg-muted)]">Подбираю время...</p>
    );
  }

  if (error) {
    return <p className="glass-panel rounded-2xl px-4 py-3 text-sm">{error}</p>;
  }

  if (recommendation) {
    return (
      <div className="glass-panel recommendation-glow rounded-2xl border-[var(--accent-solar)]/60 p-5">
        <p className="font-display text-2xl font-medium">
          {recommendation.day}, {recommendation.startTime}–{recommendation.endTime}
        </p>
        <p className="font-body mt-2 text-sm text-[var(--glass-fg-muted)]">
          {recommendation.reasoning}
        </p>
      </div>
    );
  }

  if (rawText) {
    return (
      <div className="glass-panel rounded-2xl p-5">
        <p className="font-body text-sm">{rawText}</p>
      </div>
    );
  }

  return null;
}
