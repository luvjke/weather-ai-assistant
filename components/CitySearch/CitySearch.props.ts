import type { City } from "@/lib/types";

export interface CitySearchProps {
  onSelect: (city: City) => void;
}
