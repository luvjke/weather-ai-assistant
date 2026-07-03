import type { ForecastData, Recommendation } from "@/lib/types";

export interface SlotWeather {
  minTemp: number;
  maxTemp: number;
  avgPrecip: number;
  weatherCode: number;
  hourNumber: number;
}

export function findSlotWeather(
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
