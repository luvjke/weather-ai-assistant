import { Droplets } from "lucide-react";
import { formatDayLabel, isLightColor } from "@/lib/sky";
import { getSkyIcon } from "@/lib/skyIcon";
import type { WeeklyForecastProps } from "./WeeklyForecast.props";
import { HOUR_TICKS } from "./constants";
import { groupByDay, parseHourFraction } from "./utils";

export function WeeklyForecast({ forecast, highlightedSlot }: WeeklyForecastProps) {
  const days = groupByDay(forecast);

  return (
    <section className="glass-panel space-y-3 rounded-2xl p-4 sm:p-4">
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
            data-testid={showHighlight ? `recommended-day-${day.date}` : undefined}
            className={
              "flex flex-col gap-2 rounded-xl p-2 -m-2 sm:flex-row sm:items-center sm:gap-4" +
              (showHighlight ? " ring-storm" : "")
            }
          >
            <div className="flex shrink-0 items-center justify-between gap-2 sm:w-24 sm:flex-col sm:items-start sm:gap-1">
              <div className="flex items-center gap-1.5">
                <DayIcon className={showHighlight ? "text-storm h-4 w-4" : "h-4 w-4 text-muted"} />
                <span
                  className={
                    "font-body text-sm font-medium capitalize" +
                    (showHighlight ? " text-storm" : "")
                  }
                >
                  {day.label}
                </span>
              </div>
              <span className="font-data text-muted text-xs">
                {Math.round(day.min)}–{Math.round(day.max)}°
              </span>
            </div>

            <div className="flex-1">
              <div className="relative flex h-16 gap-px overflow-hidden rounded-lg">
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
                        background: "color-mix(in srgb, var(--accent-storm) 20%, transparent)",
                      }}
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-1.5 rounded-full"
                      style={{
                        background: "var(--accent-storm)",
                        boxShadow:
                          "0 0 8px 2px color-mix(in srgb, var(--accent-storm) 70%, transparent)",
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
                      style={{
                        width: `${widthPercent}%`,
                        backgroundColor: segment.color,
                        color: foreground,
                      }}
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
              <div className="text-muted mt-1 flex justify-between font-data text-[10px]">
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
