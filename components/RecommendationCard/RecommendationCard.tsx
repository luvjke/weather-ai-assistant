import type { ReactElement } from "react";
import { Droplets, Loader2 } from "lucide-react";
import { formatDayLabel, getSkyCondition, getDaypart } from "@/lib/sky";
import { getSkyIcon } from "@/lib/skyIcon";
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation } from "@/types";
import type { RecommendationCardProps } from "./RecommendationCard.props";

interface SlotWeather {
  minTemp: number;
  maxTemp: number;
  avgPrecip: number;
  weatherCode: number;
  hourNumber: number;
}

function findSlotWeather(
  forecast: ForecastData,
  recommendation: Recommendation
): SlotWeather | null {
  const { time, temperature, precipitationProbability, weatherCode } = forecast.hourly;
  let minTemp = Infinity;
  let maxTemp = -Infinity;
  let precipSum = 0;
  let count = 0;
  let firstWeatherCode: number | null = null;
  let firstHourNumber = 0;

  time.forEach((isoTime, index) => {
    const [date, hourPart] = isoTime.split("T");
    const hour = hourPart.slice(0, 5);
    if (
      date !== recommendation.day ||
      hour < recommendation.startTime ||
      hour >= recommendation.endTime
    ) {
      return;
    }
    minTemp = Math.min(minTemp, temperature[index]);
    maxTemp = Math.max(maxTemp, temperature[index]);
    precipSum += precipitationProbability[index];
    count += 1;
    if (firstWeatherCode === null) {
      firstWeatherCode = weatherCode[index];
      firstHourNumber = parseInt(hourPart.slice(0, 2), 10);
    }
  });

  if (count === 0 || firstWeatherCode === null) {
    return null;
  }

  return {
    minTemp,
    maxTemp,
    avgPrecip: Math.round(precipSum / count),
    weatherCode: firstWeatherCode,
    hourNumber: firstHourNumber,
  };
}

function renderSlotIcon(slotWeather: SlotWeather): ReactElement {
  const SlotIcon = getSkyIcon(
    getSkyCondition(slotWeather.weatherCode),
    getDaypart(slotWeather.hourNumber)
  );
  return <SlotIcon className="text-heading h-9 w-9 shrink-0" strokeWidth={1.5} />;
}

export function RecommendationCard({
  recommendation,
  rawText,
  error,
  loading = false,
  forecast,
}: RecommendationCardProps) {
  if (loading) {
    return (
      <div className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-3">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" strokeWidth={1.5} />
        <p className="font-data text-sm text-muted">Подбираю время...</p>
      </div>
    );
  }

  if (error) {
    return <p className="glass-panel rounded-2xl px-4 py-3 text-sm">{error}</p>;
  }

  if (recommendation) {
    const slotWeather = forecast ? findSlotWeather(forecast, recommendation) : null;

    return (
      <div className="glass-panel recommendation-glow border-accent-60 space-y-3 rounded-2xl p-5">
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
