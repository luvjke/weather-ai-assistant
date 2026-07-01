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
    return <p className="text-sm text-gray-500">Подбираю время...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }

  if (recommendation) {
    return (
      <div className="rounded border border-green-300 bg-green-50 p-4">
        <p className="font-semibold">
          {recommendation.day}, {recommendation.startTime}–{recommendation.endTime}
        </p>
        <p className="mt-1 text-sm">{recommendation.reasoning}</p>
      </div>
    );
  }

  if (rawText) {
    return (
      <div className="rounded border border-gray-300 bg-gray-50 p-4">
        <p className="text-sm">{rawText}</p>
      </div>
    );
  }

  return null;
}
