import { Cloud, CloudLightning, CloudRain, CloudSnow, Moon, Sun } from "lucide-react";
import type { Daypart, SkyCondition } from "@/lib/types";

const SKY_ICONS: Record<SkyCondition, typeof Sun> = {
  clear: Sun,
  cloudy: Cloud,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

export function getSkyIcon(condition: SkyCondition, daypart: Daypart) {
  if (condition === "clear" && daypart === "night") {
    return Moon;
  }
  return SKY_ICONS[condition];
}
