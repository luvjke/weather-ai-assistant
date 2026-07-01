import type { Activity } from "@/types";

export const ACTIVITY_COLORS: string[] = [
  "#7c5cff",
  "#ffb457",
  "#2dd4bf",
  "#ff6b9d",
  "#38bdf8",
];

export function pickColorIndex(activities: Activity[]): number {
  const used = new Set(activities.map((activity) => activity.colorIndex));
  const available = ACTIVITY_COLORS.map((_, index) => index).find((index) => !used.has(index));
  return available ?? 0;
}
