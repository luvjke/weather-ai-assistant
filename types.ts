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

export type RecommendationResult =
  | { type: "structured"; recommendation: Recommendation }
  | { type: "raw"; text: string };
