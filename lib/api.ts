import { FORECAST_URL, GEOCODING_URL } from "@/lib/constants";
import type { City, ForecastData, ForecastResponse, GeocodingResponse } from "@/lib/types";

export async function searchCity(query: string): Promise<City[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", trimmed);
  url.searchParams.set("count", "10");
  url.searchParams.set("language", "ru");
  url.searchParams.set("format", "json");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Geocoding request failed with status ${response.status}`);
  }

  const data = (await response.json()) as GeocodingResponse;
  if (!data.results) {
    return [];
  }

  return data.results.map((result) => ({
    id: result.id,
    name: result.name,
    country: result.country,
    admin1: result.admin1,
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone,
  }));
}

export async function getForecast(city: City): Promise<ForecastData> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(city.latitude));
  url.searchParams.set("longitude", String(city.longitude));
  url.searchParams.set(
    "hourly",
    "temperature_2m,precipitation_probability,weathercode,windspeed_10m"
  );
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Forecast request failed with status ${response.status}`);
  }

  const data = (await response.json()) as ForecastResponse;

  return {
    timezone: data.timezone,
    hourly: {
      time: data.hourly.time,
      temperature: data.hourly.temperature_2m,
      precipitationProbability: data.hourly.precipitation_probability,
      windSpeed: data.hourly.windspeed_10m,
      weatherCode: data.hourly.weathercode,
    },
  };
}
