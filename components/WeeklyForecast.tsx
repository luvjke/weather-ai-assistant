import { getSkyState } from "@/lib/sky";
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation } from "@/types";

type HighlightedSlot = Pick<Recommendation, "day" | "startTime" | "endTime">;

interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlot?: HighlightedSlot | null;
}

interface HourPoint {
  time: string;
  hour: string;
  hourNumber: number;
  temperature: number;
  weatherCode: number;
}

interface DayGroup {
  date: string;
  label: string;
  hours: HourPoint[];
  min: number;
  max: number;
}

function formatDayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  })
    .format(parsed)
    .replace(",", "");
}

function groupByDay(forecast: ForecastData): DayGroup[] {
  const { time, temperature, weatherCode } = forecast.hourly;
  const groups = new Map<string, DayGroup>();

  time.forEach((isoTime, index) => {
    const [date, hourPart] = isoTime.split("T");
    if (!groups.has(date)) {
      groups.set(date, {
        date,
        label: formatDayLabel(date),
        hours: [],
        min: Infinity,
        max: -Infinity,
      });
    }
    const group = groups.get(date)!;
    const temperatureAtHour = temperature[index];
    group.hours.push({
      time: isoTime,
      hour: hourPart.slice(0, 5),
      hourNumber: parseInt(hourPart.slice(0, 2), 10),
      temperature: temperatureAtHour,
      weatherCode: weatherCode[index],
    });
    group.min = Math.min(group.min, temperatureAtHour);
    group.max = Math.max(group.max, temperatureAtHour);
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
    <section className="glass-panel space-y-3 rounded-2xl p-4 sm:p-5">
      {days.map((day) => (
        <div
          key={day.date}
          className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4"
        >
          <div className="flex shrink-0 items-baseline justify-between gap-2 sm:w-24 sm:flex-col sm:items-start sm:gap-0">
            <span className="font-body text-sm font-medium capitalize">{day.label}</span>
            <span className="font-data text-xs text-[var(--glass-fg-muted)]">
              {Math.round(day.min)}–{Math.round(day.max)}°
            </span>
          </div>
          <div className="flex flex-1 gap-[2px]">
            {day.hours.map((hour) => (
              <div
                key={hour.time}
                data-testid={`hour-${hour.time}`}
                title={`${hour.hour} · ${Math.round(hour.temperature)}° · ${describeWeatherCode(hour.weatherCode)}`}
                className={
                  "h-6 flex-1 rounded-sm transition-transform hover:scale-y-125" +
                  (isHourHighlighted(hour.hour, day.date, highlightedSlot)
                    ? " swatch-highlighted"
                    : "")
                }
                style={{
                  backgroundColor: getSkyState(hour.weatherCode, hour.hourNumber).swatchColor,
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
