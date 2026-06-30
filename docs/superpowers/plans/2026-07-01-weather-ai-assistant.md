# AI-ассистент по погоде — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-page Next.js app where a user picks a city, sees a 7-day hourly weather forecast, describes an activity in plain text, and receives one AI-picked day/time slot (with reasoning) highlighted on the forecast.

**Architecture:** Next.js 15 App Router app. The browser talks directly to the free, keyless Open-Meteo Geocoding and Forecast APIs. A single server-side route handler (`app/api/recommend`) is the only place that holds the Groq API key; it builds a prompt from the forecast, asks Groq for a JSON recommendation, and falls back to returning raw text if the model's response isn't valid JSON. No database, no localStorage — all state lives in React `useState` and is lost on reload.

**Tech Stack:** React 19, TypeScript 5, Next.js 15 (App Router), Tailwind CSS, Vitest + React Testing Library, Open-Meteo API, Groq Chat Completions API.

## Global Constraints

- React 19, TypeScript 5, Next.js App Router (per spec stack).
- Open-Meteo Geocoding + Forecast APIs — no API key, called directly from the client.
- Groq API key (`GROQ_API_KEY`) must only ever be read in server-side code (`app/api/recommend/route.ts` and `lib/groq.ts`), never sent to or used in client components.
- One request → one response. No multi-turn chat history is sent to or stored for Groq.
- No database, no localStorage. All app state is in-memory React state.
- Path alias `@/*` maps to the project root (set via `create-next-app --import-alias "@/*" --no-src-dir`).

---

## Task 1: Project scaffolding (Next.js + TypeScript + Tailwind + Vitest/RTL)

**Files:**
- Create: entire Next.js scaffold (`package.json`, `tsconfig.json`, `app/`, `public/`, Tailwind config, `.gitignore`, etc.) via `create-next-app`
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Modify: `package.json` (add `test` / `test:watch` scripts)
- Test: N/A — this task is verified by running the build and test tooling, not by a test file

**Interfaces:**
- Consumes: nothing (first task)
- Produces: a working Next.js 15 + React 19 + TypeScript 5 + Tailwind project rooted at `weather-ai-assistant/`, with `npm run dev`, `npm run build`, `npm run lint`, `npm test` all working, and Vitest configured with `jsdom` environment and the `@/*` path alias.

- [ ] **Step 1: Scaffold the Next.js app**

Run from `C:\Users\nik_a\OneDrive\Desktop\projects\weather-ai-assistant` (already a git repo with `docs/` committed):

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --no-turbopack
```

Expected: command completes without prompting (all required flags were passed), creates `package.json`, `app/`, `tsconfig.json`, Tailwind CSS configuration, and a `.gitignore` that includes `.env*.local`.

- [ ] **Step 2: Install testing dependencies**

```bash
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom
```

Expected: packages added to `devDependencies` in `package.json`.

- [ ] **Step 3: Create the Vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
```

- [ ] **Step 4: Create the Vitest setup file**

Create `vitest.setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: Add test scripts to package.json**

Modify `package.json` — in the `"scripts"` block, add:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 6: Verify the test runner works with no tests yet**

```bash
npx vitest run --passWithNoTests
```

Expected: exits 0, reports "No test files found, exiting with code 0" (or similar).

- [ ] **Step 7: Verify the production build works**

```bash
npm run build
```

Expected: build completes successfully with no errors.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Scaffold Next.js 15 + React 19 + TypeScript 5 + Tailwind + Vitest project"
```

---

## Task 2: Shared types, weather-code descriptions, and Open-Meteo client

**Files:**
- Create: `types.ts`
- Create: `lib/weatherCodes.ts`
- Create: `lib/weatherCodes.test.ts`
- Create: `lib/openMeteo.ts`
- Create: `lib/openMeteo.test.ts`

**Interfaces:**
- Consumes: nothing beyond the scaffold from Task 1
- Produces:
  - `types.ts`: `City { id: number; name: string; country: string; admin1?: string; latitude: number; longitude: number; timezone: string }`, `HourlyForecast { time: string[]; temperature: number[]; precipitationProbability: number[]; windSpeed: number[]; weatherCode: number[] }`, `ForecastData { timezone: string; hourly: HourlyForecast }`
  - `lib/weatherCodes.ts`: `describeWeatherCode(code: number): string`
  - `lib/openMeteo.ts`: `searchCity(query: string): Promise<City[]>`, `getForecast(city: City): Promise<ForecastData>`

- [ ] **Step 1: Create the shared types**

Create `types.ts`:

```ts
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
```

- [ ] **Step 2: Write the failing test for weather-code descriptions**

Create `lib/weatherCodes.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { describeWeatherCode } from "./weatherCodes";

describe("describeWeatherCode", () => {
  it("returns the Russian description for a known code", () => {
    expect(describeWeatherCode(0)).toBe("ясно");
    expect(describeWeatherCode(61)).toBe("небольшой дождь");
  });

  it("falls back to a generic description for unknown codes", () => {
    expect(describeWeatherCode(999)).toBe("облачно");
  });
});
```

- [ ] **Step 3: Run the test and verify it fails**

```bash
npx vitest run lib/weatherCodes.test.ts
```

Expected: FAIL — `lib/weatherCodes.ts` does not exist.

- [ ] **Step 4: Implement the weather-code descriptions**

Create `lib/weatherCodes.ts`:

```ts
const WEATHER_DESCRIPTIONS: Record<number, string> = {
  0: "ясно",
  1: "преимущественно ясно",
  2: "переменная облачность",
  3: "пасмурно",
  45: "туман",
  48: "изморозь",
  51: "лёгкая морось",
  53: "морось",
  55: "сильная морось",
  61: "небольшой дождь",
  63: "дождь",
  65: "сильный дождь",
  71: "небольшой снег",
  73: "снег",
  75: "сильный снег",
  80: "ливень",
  81: "сильный ливень",
  82: "очень сильный ливень",
  95: "гроза",
  96: "гроза с градом",
  99: "сильная гроза с градом",
};

export function describeWeatherCode(code: number): string {
  return WEATHER_DESCRIPTIONS[code] ?? "облачно";
}
```

- [ ] **Step 5: Run the test and verify it passes**

```bash
npx vitest run lib/weatherCodes.test.ts
```

Expected: PASS (2 tests).

- [ ] **Step 6: Write the failing tests for searchCity**

Create `lib/openMeteo.test.ts`:

```ts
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
```

- [ ] **Step 7: Run the tests and verify they fail**

```bash
npx vitest run lib/openMeteo.test.ts
```

Expected: FAIL — `lib/openMeteo.ts` does not exist.

- [ ] **Step 8: Implement the Open-Meteo client**

Create `lib/openMeteo.ts`:

```ts
import type { City, ForecastData } from "@/types";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
  timezone: string;
}

interface GeocodingResponse {
  results?: GeocodingResult[];
}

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

interface ForecastResponse {
  timezone: string;
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weathercode: number[];
    windspeed_10m: number[];
  };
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
```

- [ ] **Step 9: Run the tests and verify they pass**

```bash
npx vitest run lib/openMeteo.test.ts lib/weatherCodes.test.ts
```

Expected: PASS (10 tests total).

- [ ] **Step 10: Commit**

```bash
git add types.ts lib/weatherCodes.ts lib/weatherCodes.test.ts lib/openMeteo.ts lib/openMeteo.test.ts
git commit -m "Add shared types, weather-code descriptions, and Open-Meteo client"
```

---

## Task 3: Groq client library

**Files:**
- Modify: `types.ts` (add `Recommendation` and `RecommendationResult`)
- Create: `lib/groq.ts`
- Create: `lib/groq.test.ts`
- Create: `.env.local.example`

**Interfaces:**
- Consumes: `ForecastData` from `types.ts`, `describeWeatherCode` from `lib/weatherCodes.ts`
- Produces:
  - `types.ts` additions: `Recommendation { day: string; startTime: string; endTime: string; reasoning: string }`, `RecommendationResult = { type: "structured"; recommendation: Recommendation } | { type: "raw"; text: string }`
  - `lib/groq.ts`: `formatForecastForPrompt(forecast: ForecastData): string`, `buildSystemPrompt(forecastText: string): string`, `parseRecommendation(rawContent: string): Recommendation`, `getRecommendation(activity: string, forecast: ForecastData): Promise<RecommendationResult>` (throws on network/auth/API failure; returns `{ type: "raw", text }` instead of throwing when the model's content isn't valid JSON)

- [ ] **Step 1: Add the Recommendation types**

Modify `types.ts` — append at the end:

```ts
export interface Recommendation {
  day: string;
  startTime: string;
  endTime: string;
  reasoning: string;
}

export type RecommendationResult =
  | { type: "structured"; recommendation: Recommendation }
  | { type: "raw"; text: string };
```

- [ ] **Step 2: Write the failing tests for prompt building and response parsing**

Create `lib/groq.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  formatForecastForPrompt,
  buildSystemPrompt,
  parseRecommendation,
  getRecommendation,
} from "./groq";
import type { ForecastData } from "@/types";

describe("formatForecastForPrompt", () => {
  it("formats each hour as a readable line", () => {
    const forecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T15:00", "2026-07-01T16:00"],
        temperature: [22.5, 23.1],
        precipitationProbability: [0, 5],
        windSpeed: [10, 12],
        weatherCode: [1, 2],
      },
    };

    const text = formatForecastForPrompt(forecast);

    expect(text).toBe(
      "2026-07-01T15:00 | 22.5°C | осадки 0% | ветер 10 км/ч | преимущественно ясно\n" +
        "2026-07-01T16:00 | 23.1°C | осадки 5% | ветер 12 км/ч | переменная облачность"
    );
  });
});

describe("buildSystemPrompt", () => {
  it("includes the forecast text and JSON format instructions", () => {
    const prompt = buildSystemPrompt("FORECAST_LINES");

    expect(prompt).toContain("FORECAST_LINES");
    expect(prompt).toContain('"day"');
    expect(prompt).toContain('"startTime"');
    expect(prompt).toContain('"endTime"');
    expect(prompt).toContain('"reasoning"');
  });
});

describe("parseRecommendation", () => {
  it("parses a valid JSON recommendation", () => {
    const raw = JSON.stringify({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и без осадков",
    });

    expect(parseRecommendation(raw)).toEqual({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и без осадков",
    });
  });

  it("throws for invalid JSON", () => {
    expect(() => parseRecommendation("not json")).toThrow(
      "Recommendation response is not valid JSON"
    );
  });

  it("throws when required fields are missing", () => {
    const raw = JSON.stringify({ day: "2026-07-03" });

    expect(() => parseRecommendation(raw)).toThrow(
      "Recommendation response is missing required fields"
    );
  });

  it("throws when fields have the wrong type", () => {
    const raw = JSON.stringify({
      day: "2026-07-03",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: 42,
    });

    expect(() => parseRecommendation(raw)).toThrow(
      "Recommendation response has fields of the wrong type"
    );
  });
});

describe("getRecommendation", () => {
  const forecast: ForecastData = {
    timezone: "Europe/Berlin",
    hourly: {
      time: ["2026-07-01T15:00"],
      temperature: [22.5],
      precipitationProbability: [0],
      windSpeed: [10],
      weatherCode: [1],
    },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
  });

  it("throws when GROQ_API_KEY is not configured", async () => {
    delete process.env.GROQ_API_KEY;

    await expect(
      getRecommendation("покататься на велосипеде", forecast)
    ).rejects.toThrow("GROQ_API_KEY is not configured");
  });

  it("calls the Groq API and returns a structured recommendation", async () => {
    const recommendation = {
      day: "2026-07-01",
      startTime: "15:00",
      endTime: "17:00",
      reasoning: "Тепло и солнечно",
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: JSON.stringify(recommendation) } }],
        }),
    } as Response);

    const result = await getRecommendation("покататься на велосипеде", forecast);

    expect(result).toEqual({ type: "structured", recommendation });
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("returns raw text when the model's content is not valid JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: "Лучше всего в среду днём" } }],
        }),
    } as Response);

    const result = await getRecommendation("покататься на велосипеде", forecast);

    expect(result).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("throws when the Groq request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    } as Response);

    await expect(
      getRecommendation("покататься на велосипеде", forecast)
    ).rejects.toThrow("Groq request failed with status 429");
  });
});
```

- [ ] **Step 3: Run the tests and verify they fail**

```bash
npx vitest run lib/groq.test.ts
```

Expected: FAIL — `lib/groq.ts` does not exist.

- [ ] **Step 4: Implement the Groq client**

Create `lib/groq.ts`:

```ts
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation, RecommendationResult } from "@/types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

export function formatForecastForPrompt(forecast: ForecastData): string {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } =
    forecast.hourly;

  const lines = time.map((isoTime, index) => {
    const description = describeWeatherCode(weatherCode[index]);
    return `${isoTime} | ${temperature[index]}°C | осадки ${precipitationProbability[index]}% | ветер ${windSpeed[index]} км/ч | ${description}`;
  });

  return lines.join("\n");
}

export function buildSystemPrompt(forecastText: string): string {
  return `Ты — ассистент по погоде. Тебе дан почасовой прогноз погоды на 7 дней вперёд (формат "ISO-время | температура | осадки | ветер | описание"):

${forecastText}

Пользователь опишет дело, которое хочет сделать. Подбери ОДИН лучший день и временной интервал из прогноза для этого дела и кратко объясни почему.

Ответь СТРОГО в формате JSON без какого-либо другого текста:
{"day": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", "reasoning": "краткое объяснение на русском языке"}`;
}

export function parseRecommendation(rawContent: string): Recommendation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error("Recommendation response is not valid JSON");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("day" in parsed) ||
    !("startTime" in parsed) ||
    !("endTime" in parsed) ||
    !("reasoning" in parsed)
  ) {
    throw new Error("Recommendation response is missing required fields");
  }

  const { day, startTime, endTime, reasoning } = parsed as Record<string, unknown>;

  if (
    typeof day !== "string" ||
    typeof startTime !== "string" ||
    typeof endTime !== "string" ||
    typeof reasoning !== "string"
  ) {
    throw new Error("Recommendation response has fields of the wrong type");
  }

  return { day, startTime, endTime, reasoning };
}

interface GroqResponse {
  choices: { message: { content: string } }[];
}

export async function getRecommendation(
  activity: string,
  forecast: ForecastData
): Promise<RecommendationResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const forecastText = formatForecastForPrompt(forecast);
  const systemPrompt = buildSystemPrompt(forecastText);

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: activity },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq request failed with status ${response.status}`);
  }

  const data = (await response.json()) as GroqResponse;
  const content = data.choices[0]?.message?.content;
  if (!content) {
    throw new Error("Groq response did not contain any content");
  }

  try {
    const recommendation = parseRecommendation(content);
    return { type: "structured", recommendation };
  } catch {
    return { type: "raw", text: content };
  }
}
```

- [ ] **Step 5: Run the tests and verify they pass**

```bash
npx vitest run lib/groq.test.ts
```

Expected: PASS (9 tests).

- [ ] **Step 6: Add the env var example file**

Create `.env.local.example`:

```
GROQ_API_KEY=your_groq_api_key_here
```

- [ ] **Step 7: Commit**

```bash
git add types.ts lib/groq.ts lib/groq.test.ts .env.local.example
git commit -m "Add Groq client with prompt building and JSON response parsing"
```

---

## Task 4: API route handler

**Files:**
- Create: `app/api/recommend/route.ts`
- Create: `app/api/recommend/route.test.ts`

**Interfaces:**
- Consumes: `getRecommendation` from `lib/groq.ts`, `ForecastData`/`RecommendationResult` from `types.ts`
- Produces: `POST` handler at `/api/recommend`. Request body: `{ activity: string; forecast: ForecastData }`. On success: `200` with body `RecommendationResult`. On validation failure: `400` with body `{ error: string }`. On upstream (Groq) failure: `502` with body `{ error: string }`.

- [ ] **Step 1: Write the failing tests**

Create `app/api/recommend/route.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import * as groq from "@/lib/groq";
import type { ForecastData } from "@/types";

vi.mock("@/lib/groq", () => ({
  getRecommendation: vi.fn(),
}));

const validForecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-01T15:00"],
    temperature: [22.5],
    precipitationProbability: [0],
    windSpeed: [10],
    weatherCode: [1],
  },
};

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/recommend", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/recommend", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 when activity is missing", async () => {
    const response = await POST(makeRequest({ forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when forecast is malformed", async () => {
    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: {} })
    );

    expect(response.status).toBe(400);
  });

  it("returns the recommendation result on success", async () => {
    const result = {
      type: "structured" as const,
      recommendation: {
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "17:00",
        reasoning: "Тепло и солнечно",
      },
    };
    vi.mocked(groq.getRecommendation).mockResolvedValue(result);

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual(result);
  });

  it("returns 502 when getRecommendation throws", async () => {
    vi.mocked(groq.getRecommendation).mockRejectedValue(new Error("Groq is down"));

    const response = await POST(
      makeRequest({ activity: "покататься на велосипеде", forecast: validForecast })
    );

    expect(response.status).toBe(502);
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```bash
npx vitest run app/api/recommend/route.test.ts
```

Expected: FAIL — `app/api/recommend/route.ts` does not exist.

- [ ] **Step 3: Implement the route handler**

Create `app/api/recommend/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { getRecommendation } from "@/lib/groq";
import type { ForecastData } from "@/types";

interface RecommendRequestBody {
  activity?: unknown;
  forecast?: unknown;
}

function isForecastData(value: unknown): value is ForecastData {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.timezone !== "string") {
    return false;
  }
  if (typeof candidate.hourly !== "object" || candidate.hourly === null) {
    return false;
  }
  const hourly = candidate.hourly as Record<string, unknown>;
  return (
    Array.isArray(hourly.time) &&
    Array.isArray(hourly.temperature) &&
    Array.isArray(hourly.precipitationProbability) &&
    Array.isArray(hourly.windSpeed) &&
    Array.isArray(hourly.weatherCode)
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: RecommendRequestBody;
  try {
    body = (await request.json()) as RecommendRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { activity, forecast } = body;

  if (typeof activity !== "string" || activity.trim().length === 0) {
    return NextResponse.json(
      { error: "Field 'activity' must be a non-empty string" },
      { status: 400 }
    );
  }

  if (!isForecastData(forecast)) {
    return NextResponse.json(
      { error: "Field 'forecast' is missing or malformed" },
      { status: 400 }
    );
  }

  try {
    const result = await getRecommendation(activity, forecast);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `AI временно недоступен: ${message}` },
      { status: 502 }
    );
  }
}
```

- [ ] **Step 4: Run the tests and verify they pass**

```bash
npx vitest run app/api/recommend/route.test.ts
```

Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add app/api/recommend/route.ts app/api/recommend/route.test.ts
git commit -m "Add /api/recommend route handler"
```

---

## Task 5: CitySearch component

**Files:**
- Create: `components/CitySearch.tsx`
- Create: `components/CitySearch.test.tsx`

**Interfaces:**
- Consumes: `searchCity` from `lib/openMeteo.ts`, `City` from `types.ts`
- Produces: `CitySearch` component with props `{ onSelect: (city: City) => void }`

- [ ] **Step 1: Write the failing tests**

Create `components/CitySearch.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CitySearch } from "./CitySearch";
import * as openMeteo from "@/lib/openMeteo";
import type { City } from "@/types";

vi.mock("@/lib/openMeteo", () => ({
  searchCity: vi.fn(),
}));

const berlin: City = {
  id: 2950159,
  name: "Berlin",
  country: "Germany",
  admin1: "Berlin",
  latitude: 52.52437,
  longitude: 13.41053,
  timezone: "Europe/Berlin",
};

describe("CitySearch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows matching cities after searching", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(screen.getByText("Berlin, Berlin, Germany")).toBeInTheDocument();
    });
  });

  it("calls onSelect with the chosen city", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    const onSelect = vi.fn();
    render(<CitySearch onSelect={onSelect} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    const option = await screen.findByText("Berlin, Berlin, Germany");
    fireEvent.click(option);

    expect(onSelect).toHaveBeenCalledWith(berlin);
  });

  it("shows an error message when no city is found", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Zzzzznotacity" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(screen.getByText("Город не найден")).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```bash
npx vitest run components/CitySearch.test.tsx
```

Expected: FAIL — `components/CitySearch.tsx` does not exist.

- [ ] **Step 3: Implement the component**

Create `components/CitySearch.tsx`:

```tsx
"use client";

import { useState, type FormEvent } from "react";
import { searchCity } from "@/lib/openMeteo";
import type { City } from "@/types";

interface CitySearchProps {
  onSelect: (city: City) => void;
}

export function CitySearch({ onSelect }: CitySearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  async function handleSearch(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSearching(true);
    try {
      const cities = await searchCity(query);
      setResults(cities);
      if (cities.length === 0) {
        setError("Город не найден");
      }
    } catch {
      setError("Не удалось выполнить поиск города");
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelect(city: City) {
    setResults([]);
    setQuery(city.name);
    onSelect(city);
  }

  return (
    <div>
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Введите город"
          className="flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={isSearching}
          className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          Найти
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-200 rounded border border-gray-200">
          {results.map((city) => (
            <li key={city.id}>
              <button
                type="button"
                onClick={() => handleSelect(city)}
                className="w-full px-3 py-2 text-left hover:bg-gray-100"
              >
                {city.name}
                {city.admin1 ? `, ${city.admin1}` : ""}, {city.country}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run the tests and verify they pass**

```bash
npx vitest run components/CitySearch.test.tsx
```

Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add components/CitySearch.tsx components/CitySearch.test.tsx
git commit -m "Add CitySearch component"
```

---

## Task 6: WeeklyForecast component

**Files:**
- Create: `components/WeeklyForecast.tsx`
- Create: `components/WeeklyForecast.test.tsx`

**Interfaces:**
- Consumes: `ForecastData`, `Recommendation` from `types.ts`; `describeWeatherCode` from `lib/weatherCodes.ts`
- Produces: `WeeklyForecast` component with props `{ forecast: ForecastData; highlightedSlot?: Pick<Recommendation, "day" | "startTime" | "endTime"> | null }`

- [ ] **Step 1: Write the failing tests**

Create `components/WeeklyForecast.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeeklyForecast } from "./WeeklyForecast";
import type { ForecastData } from "@/types";

const forecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-01T15:00", "2026-07-01T16:00", "2026-07-02T15:00"],
    temperature: [22.5, 23.1, 19.4],
    precipitationProbability: [0, 5, 40],
    windSpeed: [10, 12, 20],
    weatherCode: [1, 2, 61],
  },
};

describe("WeeklyForecast", () => {
  it("groups hours under their day and shows hourly details", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText("2026-07-01")).toBeInTheDocument();
    expect(screen.getByText("2026-07-02")).toBeInTheDocument();
    expect(
      screen.getByText("15:00 — 22.5°C, осадки 0%, ветер 10 км/ч, преимущественно ясно")
    ).toBeInTheDocument();
  });

  it("highlights the recommended slot", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-01T15:00")).toHaveClass("bg-yellow-200");
    expect(screen.getByTestId("hour-2026-07-01T16:00")).not.toHaveClass("bg-yellow-200");
  });

  it("does not highlight hours on other days", () => {
    render(
      <WeeklyForecast
        forecast={forecast}
        highlightedSlot={{ day: "2026-07-01", startTime: "15:00", endTime: "16:00" }}
      />
    );

    expect(screen.getByTestId("hour-2026-07-02T15:00")).not.toHaveClass("bg-yellow-200");
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```bash
npx vitest run components/WeeklyForecast.test.tsx
```

Expected: FAIL — `components/WeeklyForecast.tsx` does not exist.

- [ ] **Step 3: Implement the component**

Create `components/WeeklyForecast.tsx`:

```tsx
import { describeWeatherCode } from "@/lib/weatherCodes";
import type { ForecastData, Recommendation } from "@/types";

type HighlightedSlot = Pick<Recommendation, "day" | "startTime" | "endTime">;

interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlot?: HighlightedSlot | null;
}

interface DayGroup {
  date: string;
  hours: {
    time: string;
    hour: string;
    temperature: number;
    precipitationProbability: number;
    windSpeed: number;
    weatherCode: number;
  }[];
}

function groupByDay(forecast: ForecastData): DayGroup[] {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } =
    forecast.hourly;
  const groups = new Map<string, DayGroup>();

  time.forEach((isoTime, index) => {
    const [date, hour] = isoTime.split("T");
    if (!groups.has(date)) {
      groups.set(date, { date, hours: [] });
    }
    groups.get(date)!.hours.push({
      time: isoTime,
      hour: hour.slice(0, 5),
      temperature: temperature[index],
      precipitationProbability: precipitationProbability[index],
      windSpeed: windSpeed[index],
      weatherCode: weatherCode[index],
    });
  });

  return Array.from(groups.values());
}

function isHourHighlighted(
  hour: string,
  date: string,
  highlightedSlot?: HighlightedSlot | null
): boolean {
  if (!highlightedSlot || highlightedSlot.day !== date) {
    return false;
  }
  return hour >= highlightedSlot.startTime && hour < highlightedSlot.endTime;
}

export function WeeklyForecast({ forecast, highlightedSlot }: WeeklyForecastProps) {
  const days = groupByDay(forecast);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
      {days.map((day) => (
        <div key={day.date} className="rounded border border-gray-200 p-3">
          <h3 className="mb-2 font-semibold">{day.date}</h3>
          <ul className="space-y-1 text-sm">
            {day.hours.map((hour) => (
              <li
                key={hour.time}
                data-testid={`hour-${hour.time}`}
                className={
                  isHourHighlighted(hour.hour, day.date, highlightedSlot)
                    ? "rounded bg-yellow-200 px-1"
                    : "px-1"
                }
              >
                {hour.hour} — {hour.temperature}°C, осадки {hour.precipitationProbability}%,
                ветер {hour.windSpeed} км/ч, {describeWeatherCode(hour.weatherCode)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run the tests and verify they pass**

```bash
npx vitest run components/WeeklyForecast.test.tsx
```

Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add components/WeeklyForecast.tsx components/WeeklyForecast.test.tsx
git commit -m "Add WeeklyForecast component"
```

---

## Task 7: ActivityForm component

**Files:**
- Create: `components/ActivityForm.tsx`
- Create: `components/ActivityForm.test.tsx`

**Interfaces:**
- Consumes: nothing beyond React
- Produces: `ActivityForm` component with props `{ onSubmit: (activity: string) => void; disabled?: boolean }`

- [ ] **Step 1: Write the failing tests**

Create `components/ActivityForm.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActivityForm } from "./ActivityForm";

describe("ActivityForm", () => {
  it("disables the submit button while the input is empty", () => {
    render(<ActivityForm onSubmit={() => {}} />);

    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeDisabled();
  });

  it("enables the submit button once text is entered", () => {
    render(<ActivityForm onSubmit={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });

    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeEnabled();
  });

  it("calls onSubmit with the trimmed activity text", () => {
    const onSubmit = vi.fn();
    render(<ActivityForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "  покататься на велосипеде  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Подобрать время" }));

    expect(onSubmit).toHaveBeenCalledWith("покататься на велосипеде");
  });

  it("respects the disabled prop", () => {
    render(<ActivityForm onSubmit={() => {}} disabled />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```bash
npx vitest run components/ActivityForm.test.tsx
```

Expected: FAIL — `components/ActivityForm.tsx` does not exist.

- [ ] **Step 3: Implement the component**

Create `components/ActivityForm.tsx`:

```tsx
"use client";

import { useState, type FormEvent } from "react";

interface ActivityFormProps {
  onSubmit: (activity: string) => void;
  disabled?: boolean;
}

export function ActivityForm({ onSubmit, disabled = false }: ActivityFormProps) {
  const [activity, setActivity] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = activity.trim();
    if (trimmed.length === 0) {
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="text"
        value={activity}
        onChange={(event) => setActivity(event.target.value)}
        placeholder="Что хотите сделать? Например: покататься на велосипеде"
        className="flex-1 rounded border border-gray-300 px-3 py-2"
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || activity.trim().length === 0}
        className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        Подобрать время
      </button>
    </form>
  );
}
```

- [ ] **Step 4: Run the tests and verify they pass**

```bash
npx vitest run components/ActivityForm.test.tsx
```

Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add components/ActivityForm.tsx components/ActivityForm.test.tsx
git commit -m "Add ActivityForm component"
```

---

## Task 8: RecommendationCard component

**Files:**
- Create: `components/RecommendationCard.tsx`
- Create: `components/RecommendationCard.test.tsx`

**Interfaces:**
- Consumes: `Recommendation` from `types.ts`
- Produces: `RecommendationCard` component with props `{ recommendation?: Recommendation | null; rawText?: string | null; error?: string | null; loading?: boolean }`

- [ ] **Step 1: Write the failing tests**

Create `components/RecommendationCard.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationCard } from "./RecommendationCard";

describe("RecommendationCard", () => {
  it("shows a loading message while loading", () => {
    render(<RecommendationCard loading />);

    expect(screen.getByText("Подбираю время...")).toBeInTheDocument();
  });

  it("shows an error message when present", () => {
    render(<RecommendationCard error="AI временно недоступен" />);

    expect(screen.getByText("AI временно недоступен")).toBeInTheDocument();
  });

  it("renders a structured recommendation", () => {
    render(
      <RecommendationCard
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.getByText("2026-07-03, 15:00–17:00")).toBeInTheDocument();
    expect(screen.getByText("Тепло и без осадков")).toBeInTheDocument();
  });

  it("falls back to raw text when there is no structured recommendation", () => {
    render(<RecommendationCard rawText="Лучше всего в среду днём" />);

    expect(screen.getByText("Лучше всего в среду днём")).toBeInTheDocument();
  });

  it("renders nothing when there is no data", () => {
    const { container } = render(<RecommendationCard />);

    expect(container).toBeEmptyDOMElement();
  });
});
```

- [ ] **Step 2: Run the tests and verify they fail**

```bash
npx vitest run components/RecommendationCard.test.tsx
```

Expected: FAIL — `components/RecommendationCard.tsx` does not exist.

- [ ] **Step 3: Implement the component**

Create `components/RecommendationCard.tsx`:

```tsx
import type { Recommendation } from "@/types";

interface RecommendationCardProps {
  recommendation?: Recommendation | null;
  rawText?: string | null;
  error?: string | null;
  loading?: boolean;
}

export function RecommendationCard({
  recommendation,
  rawText,
  error,
  loading = false,
}: RecommendationCardProps) {
  if (loading) {
    return <p className="text-sm text-gray-500">Подбираю время...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }

  if (recommendation) {
    return (
      <div className="rounded border border-green-300 bg-green-50 p-4">
        <p className="font-semibold">
          {recommendation.day}, {recommendation.startTime}–{recommendation.endTime}
        </p>
        <p className="mt-1 text-sm">{recommendation.reasoning}</p>
      </div>
    );
  }

  if (rawText) {
    return (
      <div className="rounded border border-gray-300 bg-gray-50 p-4">
        <p className="text-sm">{rawText}</p>
      </div>
    );
  }

  return null;
}
```

- [ ] **Step 4: Run the tests and verify they pass**

```bash
npx vitest run components/RecommendationCard.test.tsx
```

Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add components/RecommendationCard.tsx components/RecommendationCard.test.tsx
git commit -m "Add RecommendationCard component"
```

---

## Task 9: Wire up the main page

**Files:**
- Modify: `app/page.tsx` (replace `create-next-app` boilerplate entirely)
- Modify: `app/layout.tsx` (update `lang` attribute and metadata)
- Create: `app/page.test.tsx`

**Interfaces:**
- Consumes: `getForecast` from `lib/openMeteo.ts`; `CitySearch`, `WeeklyForecast`, `ActivityForm`, `RecommendationCard` components; `City`, `ForecastData`, `Recommendation`, `RecommendationResult` from `types.ts`; `POST /api/recommend`
- Produces: `Home` default export rendering the full flow

- [ ] **Step 1: Write the failing integration test**

Create `app/page.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import * as openMeteo from "@/lib/openMeteo";
import type { City, ForecastData } from "@/types";

vi.mock("@/lib/openMeteo", () => ({
  searchCity: vi.fn(),
  getForecast: vi.fn(),
}));

const berlin: City = {
  id: 2950159,
  name: "Berlin",
  country: "Germany",
  admin1: "Berlin",
  latitude: 52.52437,
  longitude: 13.41053,
  timezone: "Europe/Berlin",
};

const forecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-01T15:00"],
    temperature: [22.5],
    precipitationProbability: [0],
    windSpeed: [10],
    weatherCode: [1],
  },
};

describe("Home page", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads the forecast after selecting a city and shows a recommendation after submitting an activity", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    vi.mocked(openMeteo.getForecast).mockResolvedValue(forecast);
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          type: "structured",
          recommendation: {
            day: "2026-07-01",
            startTime: "15:00",
            endTime: "16:00",
            reasoning: "Тепло и солнечно",
          },
        }),
    } as Response);

    render(<Home />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));
    fireEvent.click(await screen.findByText("Berlin, Berlin, Germany"));

    await waitFor(() => {
      expect(screen.getByText("2026-07-01")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Подобрать время" }));

    await waitFor(() => {
      expect(screen.getByText("2026-07-01, 15:00–16:00")).toBeInTheDocument();
    });
  });

  it("shows an error when the forecast fails to load", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    vi.mocked(openMeteo.getForecast).mockRejectedValue(new Error("network down"));

    render(<Home />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));
    fireEvent.click(await screen.findByText("Berlin, Berlin, Germany"));

    await waitFor(() => {
      expect(
        screen.getByText("Не удалось загрузить прогноз погоды. Попробуйте ещё раз.")
      ).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

```bash
npx vitest run app/page.test.tsx
```

Expected: FAIL — current `app/page.tsx` is still the `create-next-app` boilerplate and doesn't render any of the expected elements.

- [ ] **Step 3: Replace app/page.tsx**

Replace the entire contents of `app/page.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { CitySearch } from "@/components/CitySearch";
import { WeeklyForecast } from "@/components/WeeklyForecast";
import { ActivityForm } from "@/components/ActivityForm";
import { RecommendationCard } from "@/components/RecommendationCard";
import { getForecast } from "@/lib/openMeteo";
import type { City, ForecastData, Recommendation, RecommendationResult } from "@/types";

export default function Home() {
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [isLoadingForecast, setIsLoadingForecast] = useState(false);

  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [recommendationRawText, setRecommendationRawText] = useState<string | null>(null);
  const [recommendationError, setRecommendationError] = useState<string | null>(null);
  const [isLoadingRecommendation, setIsLoadingRecommendation] = useState(false);

  async function handleCitySelect(selectedCity: City) {
    setForecast(null);
    setForecastError(null);
    setRecommendation(null);
    setRecommendationRawText(null);
    setRecommendationError(null);
    setIsLoadingForecast(true);
    try {
      const data = await getForecast(selectedCity);
      setForecast(data);
    } catch {
      setForecastError("Не удалось загрузить прогноз погоды. Попробуйте ещё раз.");
    } finally {
      setIsLoadingForecast(false);
    }
  }

  async function handleActivitySubmit(activity: string) {
    if (!forecast) {
      return;
    }
    setRecommendation(null);
    setRecommendationRawText(null);
    setRecommendationError(null);
    setIsLoadingRecommendation(true);
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity, forecast }),
      });
      const data = await response.json();
      if (!response.ok) {
        setRecommendationError(data.error ?? "AI временно недоступен, попробуйте позже");
        return;
      }
      const result = data as RecommendationResult;
      if (result.type === "structured") {
        setRecommendation(result.recommendation);
      } else {
        setRecommendationRawText(result.text);
      }
    } catch {
      setRecommendationError("AI временно недоступен, попробуйте позже");
    } finally {
      setIsLoadingRecommendation(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">AI-ассистент по погоде</h1>
      <CitySearch onSelect={handleCitySelect} />
      {forecastError && <p className="text-sm text-red-600">{forecastError}</p>}
      {isLoadingForecast && <p className="text-sm text-gray-500">Загружаю прогноз...</p>}
      {forecast && (
        <>
          <WeeklyForecast forecast={forecast} highlightedSlot={recommendation} />
          <ActivityForm onSubmit={handleActivitySubmit} disabled={isLoadingRecommendation} />
          <RecommendationCard
            recommendation={recommendation}
            rawText={recommendationRawText}
            error={recommendationError}
            loading={isLoadingRecommendation}
          />
        </>
      )}
    </main>
  );
}
```

- [ ] **Step 4: Update app/layout.tsx metadata and language**

Modify `app/layout.tsx` — change the language attribute and metadata. Find the `export const metadata` block (generated by `create-next-app`, typically `title: "Create Next App"` / `description: "Generated by create next app"`) and replace it with:

```tsx
export const metadata: Metadata = {
  title: "AI-ассистент по погоде",
  description: "Подбор лучшего дня и времени для дела на основе прогноза погоды",
};
```

Find `<html lang="en">` and change it to:

```tsx
<html lang="ru">
```

(If `create-next-app` generated slightly different boilerplate text for these two spots, apply the same intent: set the page title/description to the strings above, and set `lang="ru"`.)

- [ ] **Step 5: Run the tests and verify they pass**

```bash
npx vitest run app/page.test.tsx
```

Expected: PASS (2 tests).

- [ ] **Step 6: Run the full test suite**

```bash
npm test
```

Expected: all tests across every file PASS.

- [ ] **Step 7: Commit**

```bash
git add app/page.tsx app/page.test.tsx app/layout.tsx
git commit -m "Wire up the main page: city search, weekly forecast, activity recommendation"
```

---

## Task 10: README, environment docs, and final verification

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: nothing
- Produces: documentation only, no runtime code

- [ ] **Step 1: Write the README**

Create `README.md`:

```markdown
# AI-ассистент по погоде

Выбираешь город — видишь почасовой прогноз погоды на 7 дней. Описываешь дело,
которое хочешь сделать, — AI подбирает лучший день и время для него на основе
прогноза и коротко объясняет, почему.

## Стек

- Next.js 15 (App Router), React 19, TypeScript 5, Tailwind CSS
- Погода: [Open-Meteo](https://open-meteo.com/) (бесплатно, без API-ключа)
- AI: [Groq](https://console.groq.com/) Chat Completions API (бесплатный тариф)

## Запуск локально

1. Установить зависимости:

   ```bash
   npm install
   ```

2. Получить бесплатный API-ключ на [console.groq.com](https://console.groq.com/keys)
   и скопировать `.env.local.example` в `.env.local`:

   ```bash
   cp .env.local.example .env.local
   ```

   Вписать ключ в `.env.local`:

   ```
   GROQ_API_KEY=твой_ключ
   ```

3. Запустить дев-сервер:

   ```bash
   npm run dev
   ```

   Приложение будет доступно на http://localhost:3000.

## Тесты

```bash
npm test
```

## Деплой на Vercel

1. Запушить репозиторий на GitHub.
2. Импортировать проект в [Vercel](https://vercel.com/new).
3. В настройках проекта (Settings → Environment Variables) добавить
   `GROQ_API_KEY` со своим ключом.
4. Задеплоить — Vercel автоматически соберёт Next.js-приложение и
   `app/api/recommend` route handler как serverless-функцию.
```

- [ ] **Step 2: Run the full test suite, lint, and build one more time**

```bash
npm test
npm run lint
npm run build
```

Expected: all three commands succeed with no errors.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "Add README with setup and deployment instructions"
```
