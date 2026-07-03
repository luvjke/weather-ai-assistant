import { WEATHER_DESCRIPTIONS } from "@/lib/constants";

export function describeWeatherCode(code: number): string {
  return WEATHER_DESCRIPTIONS[code] ?? "облачно";
}
