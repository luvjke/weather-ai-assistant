import { ACTIVITY_COLORS } from "@/lib/constants";
import type { Activity } from "@/lib/types";

export function pickColorIndex(activities: Activity[]): number {
  const used = new Set(activities.map((activity) => activity.colorIndex));
  const available = ACTIVITY_COLORS.map((_, index) => index).find((index) => !used.has(index));
  return available ?? 0;
}
