import { getSkyState, type Daypart, type SkyCondition } from "@/lib/sky";
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData } from "@/types";
import { formatDayLabel } from "@/lib/sky";

export interface HourPoint {
  time: string;
  hourNumber: number;
  temperature: number;
  precipitationProbability: number;
  weatherCode: number;
}

export interface Segment {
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

export interface DayGroup {
  date: string;
  label: string;
  hours: HourPoint[];
  min: number;
  max: number;
  segments: Segment[];
}

export function buildSegments(hours: HourPoint[]): Segment[] {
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

export function groupByDay(forecast: ForecastData): DayGroup[] {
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

export function parseHourFraction(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours + minutes / 60;
}
