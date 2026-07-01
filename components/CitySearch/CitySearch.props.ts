import type { City } from "@/types";

export interface CitySearchProps {
  onSelect: (city: City) => void;
}
