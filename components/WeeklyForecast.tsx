import { Cloud, CloudLightning, CloudRain, CloudSnow, Droplets, Moon, Sun } from "lucide-react";
import { getSkyState, isLightColor, type Daypart, type SkyCondition } from "@/lib/sky";
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation } from "@/types";

type HighlightedSlot = Recommendation;

interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlot?: HighlightedSlot | null;
}

interface HourPoint {
  time: string;
  hourNumber: number;
  temperature: number;
  precipitationProbability: number;
  weatherCode: number;
}

interface Segment {
  condition: SkyCondition;
  daypart: Daypart;
  startHour: number;
  endHour: number;
  min: number;
  max: number;
  avgPrecip: number;
  color: string;
  description: string;
}

interface DayGroup {
  date: string;
  label: string;
  hours: HourPoint[];
  min: number;
  max: number;
  segments: Segment[];
}

const HOUR_TICKS = [0, 6, 12, 18];

const SKY_ICONS: Record<SkyCondition, typeof Sun> = {
  clear: Sun,
  cloudy: Cloud,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

function getSkyIcon(condition: SkyCondition, daypart: Daypart) {
  if (condition === "clear" && daypart === "night") {
    return Moon;
  }
  return SKY_ICONS[condition];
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

function buildSegments(hours: HourPoint[]): Segment[] {
  interface Accumulator extends Omit<Segment, "avgPrecip"> {
    precipSum: number;
    count: number;
  }

  const raw: Accumulator[] = [];

  for (const hour of hours) {
    const { condition, daypart, swatchColor } = getSkyState(hour.weatherCode, hour.hourNumber);
    const last = raw[raw.length - 1];
    if (last && last.condition === condition && last.daypart === daypart) {
      last.endHour = hour.hourNumber + 1;
      last.min = Math.min(last.min, hour.temperature);
      last.max = Math.max(last.max, hour.temperature);
      last.precipSum += hour.precipitationProbability;
      last.count += 1;
    } else {
      raw.push({
        condition,
        daypart,
        startHour: hour.hourNumber,
        endHour: hour.hourNumber + 1,
        min: hour.temperature,
        max: hour.temperature,
        precipSum: hour.precipitationProbability,
        count: 1,
        color: swatchColor,
        description: describeWeatherCode(hour.weatherCode),
      });
    }
  }

  return raw.map(({ precipSum, count, ...segment }) => ({
    ...segment,
    avgPrecip: Math.round(precipSum / count),
  }));
}

function groupByDay(forecast: ForecastData): DayGroup[] {
  const { time, temperature, precipitationProbability, weatherCode } = forecast.hourly;
  const groups = new Map<string, Omit<DayGroup, "segments">>();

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
      hourNumber: parseInt(hourPart.slice(0, 2), 10),
      temperature: temperatureAtHour,
      precipitationProbability: precipitationProbability[index],
      weatherCode: weatherCode[index],
    });
    group.min = Math.min(group.min, temperatureAtHour);
    group.max = Math.max(group.max, temperatureAtHour);
  });

  return Array.from(groups.values()).map((group) => ({
    ...group,
    segments: buildSegments(group.hours),
  }));
}

function parseHourFraction(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours + minutes / 60;
}

export function WeeklyForecast({ forecast, highlightedSlot }: WeeklyForecastProps) {
  const days = groupByDay(forecast);

  return (
    <section className="glass-panel space-y-5 rounded-2xl p-4 sm:p-5">
      {days.map((day) => {
        const dominant = day.segments.reduce((best, segment) =>
          segment.endHour - segment.startHour > best.endHour - best.startHour ? segment : best
        );
        const DayIcon = getSkyIcon(dominant.condition, dominant.daypart);

        const showHighlight = highlightedSlot?.day === day.date;
        const highlightLeft = showHighlight
          ? (parseHourFraction(highlightedSlot!.startTime) / 24) * 100
          : 0;
        const highlightWidth = showHighlight
          ? ((parseHourFraction(highlightedSlot!.endTime) -
              parseHourFraction(highlightedSlot!.startTime)) /
              24) *
            100
          : 0;

        return (
          <div
            key={day.date}
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 sm:w-24 sm:flex-col sm:items-start sm:gap-1">
              <div className="flex items-center gap-1.5">
                <DayIcon className="h-4 w-4 text-[var(--glass-fg-muted)]" />
                <span className="font-body text-sm font-medium capitalize">{day.label}</span>
              </div>
              <span className="font-data text-xs text-[var(--glass-fg-muted)]">
                {Math.round(day.min)}–{Math.round(day.max)}°
              </span>
            </div>

            <div className="flex-1">
              <div className="relative flex h-20 gap-px overflow-hidden rounded-lg">
                {showHighlight && (
                  <div
                    data-testid={`highlight-${day.date}`}
                    title={`${formatDayLabel(highlightedSlot!.day)}, ${highlightedSlot!.startTime}–${highlightedSlot!.endTime} · ${highlightedSlot!.reasoning}`}
                    className="absolute inset-y-0 z-10 cursor-help"
                    style={{ left: `${highlightLeft}%`, width: `${highlightWidth}%` }}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        background: "color-mix(in srgb, var(--accent-solar) 16%, transparent)",
                      }}
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-1.5 rounded-full"
                      style={{
                        background: "var(--accent-solar)",
                        boxShadow:
                          "0 0 8px 2px color-mix(in srgb, var(--accent-solar) 70%, transparent)",
                      }}
                    />
                  </div>
                )}
                {day.segments.map((segment) => {
                  const Icon = getSkyIcon(segment.condition, segment.daypart);
                  const widthPercent = ((segment.endHour - segment.startHour) / 24) * 100;
                  const foreground = isLightColor(segment.color) ? "#14151a" : "#f6f5f2";
                  const startLabel = String(segment.startHour).padStart(2, "0");
                  const endLabel = String(segment.endHour % 24).padStart(2, "0");
                  const showDetails = widthPercent > 12;

                  return (
                    <div
                      key={`${day.date}-${segment.startHour}`}
                      data-testid={`segment-${day.date}-${segment.startHour}`}
                      title={`${startLabel}:00–${endLabel}:00 · ${segment.description} · ${Math.round(segment.min)}–${Math.round(segment.max)}°${segment.avgPrecip >= 20 ? ` · осадки ${segment.avgPrecip}%` : ""}`}
                      style={{ width: `${widthPercent}%`, backgroundColor: segment.color, color: foreground }}
                      className="flex flex-col items-center justify-center gap-1"
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                      {showDetails && (
                        <span className="font-data text-[10px] leading-none opacity-90">
                          {Math.round(segment.min)}–{Math.round(segment.max)}°
                        </span>
                      )}
                      {showDetails && segment.avgPrecip >= 20 && (
                        <span className="flex items-center gap-0.5 font-data text-[9px] leading-none opacity-80">
                          <Droplets className="h-2.5 w-2.5" strokeWidth={1.5} />
                          {segment.avgPrecip}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-1 flex justify-between font-data text-[10px] text-[var(--glass-fg-muted)]">
                {HOUR_TICKS.map((tick) => (
                  <span key={tick}>{String(tick).padStart(2, "0")}</span>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
