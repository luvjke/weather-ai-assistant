export interface City {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface HourlyForecast {
  time: string[];
  temperature: number[];
  precipitationProbability: number[];
  windSpeed: number[];
  weatherCode: number[];
}

export interface ForecastData {
  timezone: string;
  hourly: HourlyForecast;
}

export interface Recommendation {
  day: string;
  startTime: string;
  endTime: string;
  reasoning: string;
}

export interface Activity {
  id: string;
  text: string;
  colorIndex: number;
}

export type ActivityRecommendationResult =
  | { activityId: string; type: "structured"; recommendation: Recommendation }
  | { activityId: string; type: "error"; error: string };

export type RecommendBatchResult =
  | { type: "batch"; results: ActivityRecommendationResult[] }
  | { type: "raw"; text: string };

export type SkyCondition = "clear" | "cloudy" | "rain" | "snow" | "storm";
export type Daypart = "dawn" | "day" | "dusk" | "night";

export interface SkyState {
  condition: SkyCondition;
  daypart: Daypart;
  gradient: string;
  glassTint: "light" | "dark";
  swatchColor: string;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
  timezone: string;
}

export interface GeocodingResponse {
  results?: GeocodingResult[];
}

export interface ForecastResponse {
  timezone: string;
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weathercode: number[];
    windspeed_10m: number[];
  };
}

export interface GroqResponse {
  choices: { message: { content: string } }[];
}

export interface RecommendRequestBody {
  activities?: unknown;
  forecast?: unknown;
}

export interface ActivityInput {
  id?: unknown;
  text?: unknown;
}

export interface ValidActivity {
  id: string;
  text: string;
}
