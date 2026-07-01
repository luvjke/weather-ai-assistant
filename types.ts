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
