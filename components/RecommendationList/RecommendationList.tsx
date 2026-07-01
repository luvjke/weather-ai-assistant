import { RecommendationCard } from "@/components/RecommendationCard";
import type { RecommendationListProps } from "./RecommendationList.props";

export function RecommendationList({
  activities,
  results,
  rawFallbackText,
  loading,
  forecast,
}: RecommendationListProps) {
  if (activities.length === 0) {
    return null;
  }

  if (!loading && rawFallbackText) {
    return (
      <div className="glass-panel rounded-2xl p-5">
        <p className="font-body text-sm">{rawFallbackText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((activity) => {
        const result = loading
          ? null
          : (results?.find((entry) => entry.activityId === activity.id) ?? null);

        return (
          <RecommendationCard
            key={activity.id}
            activityText={activity.text}
            colorIndex={activity.colorIndex}
            loading={loading}
            recommendation={result?.type === "structured" ? result.recommendation : null}
            error={result?.type === "error" ? result.error : null}
            forecast={forecast}
          />
        );
      })}
    </div>
  );
}
