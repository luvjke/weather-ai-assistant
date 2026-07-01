export type SkyCondition = "clear" | "cloudy" | "rain" | "snow" | "storm";
export type Daypart = "dawn" | "day" | "dusk" | "night";

export interface SkyState {
  condition: SkyCondition;
  daypart: Daypart;
  gradient: string;
  glassTint: "light" | "dark";
  swatchColor: string;
}

const CONDITION_GROUPS: Record<SkyCondition, number[]> = {
  clear: [0, 1],
  cloudy: [2, 3, 45, 48],
  rain: [51, 53, 55, 61, 63, 65, 80, 81, 82],
  snow: [71, 73, 75],
  storm: [95, 96, 99],
};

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

const SKY_STOPS: Record<SkyCondition, Record<Daypart, { from: string; to: string }>> = {
  clear: {
    dawn: { from: "#2b3a63", to: "#ffb37a" },
    day: { from: "#3f8fd6", to: "#eaf6ff" },
    dusk: { from: "#2a3a68", to: "#ff8a5c" },
    night: { from: "#050814", to: "#1c2454" },
  },
  cloudy: {
    dawn: { from: "#3a3f4d", to: "#d9a98c" },
    day: { from: "#7c8797", to: "#d6dae0" },
    dusk: { from: "#33394a", to: "#c98a72" },
    night: { from: "#14161c", to: "#2c2f3a" },
  },
  rain: {
    dawn: { from: "#2b3540", to: "#7c6a6a" },
    day: { from: "#3c4a55", to: "#8a9aa1" },
    dusk: { from: "#232b33", to: "#6b5a5f" },
    night: { from: "#0a0f13", to: "#202a31" },
  },
  snow: {
    dawn: { from: "#4a5b70", to: "#f2c9b0" },
    day: { from: "#aecbdb", to: "#ffffff" },
    dusk: { from: "#3a4a5f", to: "#e3a98d" },
    night: { from: "#1b2430", to: "#4a6070" },
  },
  storm: {
    dawn: { from: "#241a35", to: "#ff8a5c" },
    day: { from: "#241a35", to: "#5b3f74" },
    dusk: { from: "#1a1224", to: "#6a3f5c" },
    night: { from: "#0d0714", to: "#1f1430" },
  },
};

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
