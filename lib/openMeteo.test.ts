import { describe, it, expect, vi, beforeEach } from "vitest";
import { searchCity, getForecast } from "./openMeteo";
import type { City } from "@/types";

describe("searchCity", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns mapped cities when results are found", async () => {
    const mockResponse = {
      results: [
        {
          id: 2950159,
          name: "Berlin",
          latitude: 52.52437,
          longitude: 13.41053,
          country: "Germany",
          admin1: "Berlin",
          timezone: "Europe/Berlin",
        },
      ],
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    } as Response);

    const cities = await searchCity("Berlin");

    expect(cities).toEqual([
      {
        id: 2950159,
        name: "Berlin",
        country: "Germany",
        admin1: "Berlin",
        latitude: 52.52437,
        longitude: 13.41053,
        timezone: "Europe/Berlin",
      },
    ]);
  });

  it("returns an empty array when the API responds with no results field", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    } as Response);

    const cities = await searchCity("Zzzzznotacity");

    expect(cities).toEqual([]);
  });

  it("returns an empty array for a blank query without calling fetch", async () => {
    global.fetch = vi.fn();

    const cities = await searchCity("   ");

    expect(cities).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("throws when the geocoding request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({}),
    } as Response);

    await expect(searchCity("Berlin")).rejects.toThrow(
      "Geocoding request failed with status 500"
    );
  });
});

describe("getForecast", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const city: City = {
    id: 2950159,
    name: "Berlin",
    country: "Germany",
    admin1: "Berlin",
    latitude: 52.52437,
    longitude: 13.41053,
    timezone: "Europe/Berlin",
  };

  it("maps the hourly forecast response", async () => {
    const mockResponse = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T00:00", "2026-07-01T01:00"],
        temperature_2m: [18.2, 17.9],
        precipitation_probability: [0, 10],
        weathercode: [1, 2],
        windspeed_10m: [5.4, 4.9],
      },
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    } as Response);

    const forecast = await getForecast(city);

    expect(forecast).toEqual({
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T00:00", "2026-07-01T01:00"],
        temperature: [18.2, 17.9],
        precipitationProbability: [0, 10],
        windSpeed: [5.4, 4.9],
        weatherCode: [1, 2],
      },
    });
  });

  it("throws when the forecast request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.resolve({}),
    } as Response);

    await expect(getForecast(city)).rejects.toThrow(
      "Forecast request failed with status 503"
    );
  });
});
