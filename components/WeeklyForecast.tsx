import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation } from "@/types";

type HighlightedSlot = Pick<Recommendation, "day" | "startTime" | "endTime">;

interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlot?: HighlightedSlot | null;
}

interface DayGroup {
  date: string;
  hours: {
    time: string;
    hour: string;
    temperature: number;
    precipitationProbability: number;
    windSpeed: number;
    weatherCode: number;
  }[];
}

function groupByDay(forecast: ForecastData): DayGroup[] {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } =
    forecast.hourly;
  const groups = new Map<string, DayGroup>();

  time.forEach((isoTime, index) => {
    const [date, hour] = isoTime.split("T");
    if (!groups.has(date)) {
      groups.set(date, { date, hours: [] });
    }
    groups.get(date)!.hours.push({
      time: isoTime,
      hour: hour.slice(0, 5),
      temperature: temperature[index],
      precipitationProbability: precipitationProbability[index],
      windSpeed: windSpeed[index],
      weatherCode: weatherCode[index],
    });
  });

  return Array.from(groups.values());
}

function isHourHighlighted(
  hour: string,
  date: string,
  highlightedSlot?: HighlightedSlot | null
): boolean {
  if (!highlightedSlot || highlightedSlot.day !== date) {
    return false;
  }
  return hour >= highlightedSlot.startTime && hour < highlightedSlot.endTime;
}

export function WeeklyForecast({ forecast, highlightedSlot }: WeeklyForecastProps) {
  const days = groupByDay(forecast);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
      {days.map((day) => (
        <div key={day.date} className="rounded border border-gray-200 p-3">
          <h3 className="mb-2 font-semibold">{day.date}</h3>
          <ul className="space-y-1 text-sm">
            {day.hours.map((hour) => (
              <li
                key={hour.time}
                data-testid={`hour-${hour.time}`}
                className={
                  isHourHighlighted(hour.hour, day.date, highlightedSlot)
                    ? "rounded bg-yellow-200 px-1"
                    : "px-1"
                }
              >
                {hour.hour} — {hour.temperature}°C, осадки {hour.precipitationProbability}%,
                ветер {hour.windSpeed} км/ч, {describeWeatherCode(hour.weatherCode)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
