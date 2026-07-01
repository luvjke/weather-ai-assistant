import type { ReactElement } from "react";
import { Droplets, Loader2 } from "lucide-react";
import { formatDayLabel, getSkyCondition, getDaypart } from "@/lib/sky";
import { getSkyIcon } from "@/lib/skyIcon";
import { describeWeatherCode } from "@/lib/weatherCodes";
import { ACTIVITY_COLORS } from "@/lib/activityColors";
import type { RecommendationCardProps } from "./RecommendationCard.props";
import { findSlotWeather, type SlotWeather } from "./utils";

function renderSlotIcon(slotWeather: SlotWeather): ReactElement {
  const SlotIcon = getSkyIcon(
    getSkyCondition(slotWeather.weatherCode),
    getDaypart(slotWeather.hourNumber)
  );
  return <SlotIcon className="text-heading h-9 w-9 shrink-0" strokeWidth={1.5} />;
}

export function RecommendationCard({
  activityText,
  colorIndex,
  recommendation,
  error,
  loading = false,
  forecast,
}: RecommendationCardProps) {
  const slotWeather =
    recommendation && forecast ? findSlotWeather(forecast, recommendation) : null;

  return (
    <div className="glass-panel space-y-2 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: ACTIVITY_COLORS[colorIndex] }}
        />
        <p className="font-body text-sm font-medium">{activityText}</p>
      </div>

      {loading && (
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" strokeWidth={1.5} />
          <p className="font-data text-sm text-muted">Подбираю время...</p>
        </div>
      )}

      {!loading && error && <p className="font-body text-sm text-muted">{error}</p>}

      {!loading && !error && recommendation && (
        <div className="recommendation-glow border-accent-60 space-y-2 rounded-xl border p-3">
          <div className="flex items-center gap-3">
            {slotWeather && renderSlotIcon(slotWeather)}
            <div>
              <p className="font-display text-2xl font-medium">
                {formatDayLabel(recommendation.day)}, {recommendation.startTime}–
                {recommendation.endTime}
              </p>
              {slotWeather && (
                <p className="font-data flex items-center gap-2 text-sm text-muted">
                  <span>
                    {Math.round(slotWeather.minTemp)}–{Math.round(slotWeather.maxTemp)}°
                  </span>
                  <span>·</span>
                  <span>{describeWeatherCode(slotWeather.weatherCode)}</span>
                  {slotWeather.avgPrecip >= 20 && (
                    <span className="flex items-center gap-0.5">
                      <Droplets className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {slotWeather.avgPrecip}%
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
          <p className="font-body text-sm text-muted">{recommendation.reasoning}</p>
        </div>
      )}
    </div>
  );
}
