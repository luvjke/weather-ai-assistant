import { CONDITION_GROUPS, SKY_STOPS } from "@/lib/constants";
import type { Daypart, SkyCondition, SkyState } from "@/lib/types";

export function getSkyCondition(weatherCode: number): SkyCondition {
  for (const condition of Object.keys(CONDITION_GROUPS) as SkyCondition[]) {
    if (CONDITION_GROUPS[condition].includes(weatherCode)) {
      return condition;
    }
  }
  return "cloudy";
}

export function getDaypart(hour: number): Daypart {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 21) return "dusk";
  return "night";
}

function hexLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const channel = (start: number) => parseInt(value.slice(start, start + 2), 16) / 255;
  const [r, g, b] = [channel(0), channel(2), channel(4)].map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Whether a hex color is light enough that dark foreground content reads better on it. */
export function isLightColor(hex: string): boolean {
  return hexLuminance(hex) > 0.45;
}

export function getSkyState(weatherCode: number, hour: number): SkyState {
  const condition = getSkyCondition(weatherCode);
  const daypart = getDaypart(hour);
  const { from, to } = SKY_STOPS[condition][daypart];
  const avgLuminance = (hexLuminance(from) + hexLuminance(to)) / 2;

  return {
    condition,
    daypart,
    gradient: `linear-gradient(180deg, ${from} 0%, ${to} 100%)`,
    glassTint: avgLuminance > 0.45 ? "light" : "dark",
    swatchColor: to,
  };
}

export function getLocalHour(timezone: string, date: Date = new Date()): number {
  const hourString = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    hour12: false,
  }).format(date);
  return parseInt(hourString, 10) % 24;
}

export function getLocalTimeLabel(timezone: string, date: Date = new Date()): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  })
    .format(parsed)
    .replace(",", "");
}

export function findNearestHourIndex(
  times: string[],
  timezone: string,
  date: Date = new Date()
): number {
  const nowLocalString = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(" ", "T")
    .slice(0, 13);

  let bestIndex = 0;
  for (let i = 0; i < times.length; i++) {
    if (times[i].slice(0, 13) <= nowLocalString) {
      bestIndex = i;
    } else {
      break;
    }
  }
  return bestIndex;
}
