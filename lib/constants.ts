import type { Daypart, SkyCondition } from "@/lib/types";

export const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
export const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_MODEL = "llama-3.3-70b-versatile";

export const MAX_ACTIVITIES = 5;
export const MAX_ACTIVITY_LENGTH = 500;
export const MAX_HOURLY_ENTRIES = 200;

export const MIN_QUERY_LENGTH = 2;
export const DEBOUNCE_MS = 500;

export const HOUR_TICKS = [0, 6, 12, 18];

export const ACTIVITY_COLORS: string[] = [
  "#7c5cff",
  "#ffb457",
  "#2dd4bf",
  "#ff6b9d",
  "#38bdf8",
];

export const WEATHER_DESCRIPTIONS: Record<number, string> = {
  0: "ясно",
  1: "преимущественно ясно",
  2: "переменная облачность",
  3: "пасмурно",
  45: "туман",
  48: "изморозь",
  51: "лёгкая морось",
  53: "морось",
  55: "сильная морось",
  61: "небольшой дождь",
  63: "дождь",
  65: "сильный дождь",
  71: "небольшой снег",
  73: "снег",
  75: "сильный снег",
  80: "ливень",
  81: "сильный ливень",
  82: "очень сильный ливень",
  95: "гроза",
  96: "гроза с градом",
  99: "сильная гроза с градом",
};

export const CONDITION_GROUPS: Record<SkyCondition, number[]> = {
  clear: [0, 1],
  cloudy: [2, 3, 45, 48],
  rain: [51, 53, 55, 61, 63, 65, 80, 81, 82],
  snow: [71, 73, 75],
  storm: [95, 96, 99],
};

export const SKY_STOPS: Record<SkyCondition, Record<Daypart, { from: string; to: string }>> = {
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
