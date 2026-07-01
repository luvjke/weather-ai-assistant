# Multi-activity Todo List on the Forecast Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single-activity input with a todo-style list (max 5 activities, in-memory only) where the AI schedules all activities in one batched request, trying not to overlap them, and each activity gets its own color shown consistently across the list, its recommendation card, and the forecast highlight.

**Architecture:** `app/page.tsx` holds an `Activity[]` list and debounces it before POSTing the whole list to `/api/recommend`, which calls a new `getRecommendations` in `lib/groq.ts` that asks the AI to schedule every activity in one completion and returns a `results` array keyed by activity id. A new `lib/activityColors.ts` assigns a stable color per activity; `WeeklyForecast`, `RecommendationCard`, and `ActivityForm` all read from that same palette so the same color appears in the todo list, the per-activity recommendation card, and the forecast highlight bar.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5 (strict), Tailwind CSS v4, Vitest + Testing Library, Groq Chat Completions API.

## Global Constraints

- Max 5 activities at once (enforced client-side in `ActivityForm` and server-side in the route handler).
- Activity list lives in `app/page.tsx` component state only — no `localStorage`, no persistence across reload.
- No "mark as done" — add and remove only.
- Changing city clears the activity list and any results.
- Recompute is automatic on every add/remove, debounced 500ms (reuse `lib/useDebounce.ts`).
- Never use `any` — use `unknown` and narrow, or a concrete type, per this repo's convention (`CLAUDE.md`).
- Components live in their own folder with `Component.tsx`, `Component.props.ts`, `Component.test.tsx`, `index.ts`; props types live in `Component.props.ts`; all cross-folder imports use the `@/` alias.
- Don't use Tailwind bracket arbitrary-value syntax for CSS-variable colors (`text-[var(--x)]` etc. silently drops) — use inline `style` with real color strings instead, matching the existing `segment.color` pattern in `WeeklyForecast`.
- `npm test` runs `vitest run` (no type-check). `npm run build` runs `next build`, which also type-checks the whole project including test files (`tsconfig.json` includes `**/*.ts`/`**/*.tsx`). `npm run lint` runs `eslint` directly.

---

### Task 1: Data model + batched Groq recommendations

**Files:**
- Modify: `types.ts`
- Modify: `lib/groq.ts`
- Modify: `lib/groq.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
  - `interface Activity { id: string; text: string; colorIndex: number }`
  - `type ActivityRecommendationResult = { activityId: string; type: "structured"; recommendation: Recommendation } | { activityId: string; type: "error"; error: string }`
  - `type RecommendBatchResult = { type: "batch"; results: ActivityRecommendationResult[] } | { type: "raw"; text: string }`
  - Removes the now-unused `RecommendationResult` type (only referenced from `lib/groq.ts` and `app/page.tsx`, both rewritten in this plan).
- Produces (in `lib/groq.ts`):
  - `buildActivitiesMessage(activities: { id: string; text: string }[]): string`
  - `parseBatchRecommendations(rawContent: string, activityIds: string[]): ActivityRecommendationResult[]`
  - `getRecommendations(activities: { id: string; text: string }[], forecast: ForecastData): Promise<RecommendBatchResult>` (replaces `getRecommendation`)
  - `formatForecastForPrompt` and `parseRecommendation` are unchanged.

- [ ] **Step 1: Update `types.ts`**

Add `Activity`, `ActivityRecommendationResult`, `RecommendBatchResult` and remove `RecommendationResult`. Full new file:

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
```

- [ ] **Step 2: Write the failing test for `lib/groq.ts`**

Replace `lib/groq.test.ts` entirely:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  formatForecastForPrompt,
  buildSystemPrompt,
  buildActivitiesMessage,
  parseRecommendation,
  parseBatchRecommendations,
  getRecommendations,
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
  it("includes the forecast text and batch JSON format instructions", () => {
    const prompt = buildSystemPrompt("FORECAST_LINES");

    expect(prompt).toContain("FORECAST_LINES");
    expect(prompt).toContain('"results"');
    expect(prompt).toContain('"id"');
    expect(prompt).toContain('"day"');
    expect(prompt).toContain('"startTime"');
    expect(prompt).toContain('"endTime"');
    expect(prompt).toContain('"reasoning"');
  });
});

describe("buildActivitiesMessage", () => {
  it("formats each activity as 'id: text' on its own line", () => {
    const message = buildActivitiesMessage([
      { id: "a1", text: "покататься на велосипеде" },
      { id: "a2", text: "сходить в магазин" },
    ]);

    expect(message).toBe("a1: покататься на велосипеде\na2: сходить в магазин");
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

describe("parseBatchRecommendations", () => {
  it("maps each result to its activity id", () => {
    const raw = JSON.stringify({
      results: [
        { id: "a1", day: "2026-07-03", startTime: "15:00", endTime: "17:00", reasoning: "Тепло" },
        { id: "a2", day: "2026-07-04", startTime: "09:00", endTime: "10:00", reasoning: "Сухо" },
      ],
    });

    const results = parseBatchRecommendations(raw, ["a1", "a2"]);

    expect(results).toEqual([
      {
        activityId: "a1",
        type: "structured",
        recommendation: {
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло",
        },
      },
      {
        activityId: "a2",
        type: "structured",
        recommendation: {
          day: "2026-07-04",
          startTime: "09:00",
          endTime: "10:00",
          reasoning: "Сухо",
        },
      },
    ]);
  });

  it("marks an activity as an error when its id is missing from the results", () => {
    const raw = JSON.stringify({
      results: [
        { id: "a1", day: "2026-07-03", startTime: "15:00", endTime: "17:00", reasoning: "Тепло" },
      ],
    });

    const results = parseBatchRecommendations(raw, ["a1", "a2"]);

    expect(results).toContainEqual({
      activityId: "a2",
      type: "error",
      error: "AI не смог подобрать время для этого дела",
    });
  });

  it("throws for invalid JSON", () => {
    expect(() => parseBatchRecommendations("not json", ["a1"])).toThrow();
  });

  it("throws when the 'results' array is missing", () => {
    expect(() => parseBatchRecommendations(JSON.stringify({}), ["a1"])).toThrow(
      "Recommendation response is missing a 'results' array"
    );
  });
});

describe("getRecommendations", () => {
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
  const activities = [{ id: "a1", text: "покататься на велосипеде" }];

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GROQ_API_KEY = "test-key";
  });

  afterEach(() => {
    delete process.env.GROQ_API_KEY;
  });

  it("throws when GROQ_API_KEY is not configured", async () => {
    delete process.env.GROQ_API_KEY;

    await expect(getRecommendations(activities, forecast)).rejects.toThrow(
      "GROQ_API_KEY is not configured"
    );
  });

  it("calls the Groq API and returns structured recommendations", async () => {
    const raw = {
      results: [
        {
          id: "a1",
          day: "2026-07-01",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и солнечно",
        },
      ],
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          choices: [{ message: { content: JSON.stringify(raw) } }],
        }),
    } as Response);

    const result = await getRecommendations(activities, forecast);

    expect(result).toEqual({
      type: "batch",
      results: [
        {
          activityId: "a1",
          type: "structured",
          recommendation: {
            day: "2026-07-01",
            startTime: "15:00",
            endTime: "17:00",
            reasoning: "Тепло и солнечно",
          },
        },
      ],
    });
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

    const result = await getRecommendations(activities, forecast);

    expect(result).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("throws when the Groq request fails", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
    } as Response);

    await expect(getRecommendations(activities, forecast)).rejects.toThrow(
      "Groq request failed with status 429"
    );
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run lib/groq.test.ts`
Expected: FAIL — `buildActivitiesMessage`, `parseBatchRecommendations`, `getRecommendations` are not exported yet.

- [ ] **Step 4: Implement `lib/groq.ts`**

Full new file:

```ts
import { describeWeatherCode } from "@/lib/weatherCodes";
import type {
  ActivityRecommendationResult,
  ForecastData,
  Recommendation,
  RecommendBatchResult,
} from "@/types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

export function formatForecastForPrompt(forecast: ForecastData): string {
  const { time, temperature, precipitationProbability, windSpeed, weatherCode } = forecast.hourly;

  const lines = time.map((isoTime, index) => {
    const description = describeWeatherCode(weatherCode[index]);
    return `${isoTime} | ${temperature[index]}°C | осадки ${precipitationProbability[index]}% | ветер ${windSpeed[index]} км/ч | ${description}`;
  });

  return lines.join("\n");
}

export function buildSystemPrompt(forecastText: string): string {
  return `Ты — ассистент по погоде. Тебе дан почасовой прогноз погоды на 7 дней вперёд (формат "ISO-время | температура | осадки | ветер | описание"):

${forecastText}

Пользователь пришлёт список дел, которые хочет сделать, в формате "id: описание дела" (по одному на строке). Для каждого дела подбери ОДИН лучший день и временной интервал из прогноза и кратко объясни почему. Если дел несколько, старайся не давать им пересекающиеся по времени интервалы — как при составлении реального расписания на день, — если это не мешает подобрать хорошую погоду для каждого дела.

Ответь СТРОГО в формате JSON без какого-либо другого текста:
{"results": [{"id": "id дела", "day": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", "reasoning": "краткое объяснение на русском языке"}, ...]}

Массив "results" должен содержать ровно один объект для каждого id из списка дел.`;
}

export function buildActivitiesMessage(activities: { id: string; text: string }[]): string {
  return activities.map((activity) => `${activity.id}: ${activity.text}`).join("\n");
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

function isRecommendationShape(value: unknown): value is Recommendation {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { day, startTime, endTime, reasoning } = value as Record<string, unknown>;
  return (
    typeof day === "string" &&
    typeof startTime === "string" &&
    typeof endTime === "string" &&
    typeof reasoning === "string"
  );
}

export function parseBatchRecommendations(
  rawContent: string,
  activityIds: string[]
): ActivityRecommendationResult[] {
  const parsed: unknown = JSON.parse(rawContent);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("results" in parsed) ||
    !Array.isArray((parsed as { results: unknown }).results)
  ) {
    throw new Error("Recommendation response is missing a 'results' array");
  }

  const byId = new Map<string, Recommendation>();
  for (const entry of (parsed as { results: unknown[] }).results) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      typeof (entry as { id?: unknown }).id !== "string"
    ) {
      continue;
    }
    const { id, ...rest } = entry as { id: string } & Record<string, unknown>;
    if (isRecommendationShape(rest)) {
      byId.set(id, rest);
    }
  }

  return activityIds.map((activityId) => {
    const recommendation = byId.get(activityId);
    if (!recommendation) {
      return {
        activityId,
        type: "error",
        error: "AI не смог подобрать время для этого дела",
      };
    }
    return { activityId, type: "structured", recommendation };
  });
}

interface GroqResponse {
  choices: { message: { content: string } }[];
}

export async function getRecommendations(
  activities: { id: string; text: string }[],
  forecast: ForecastData
): Promise<RecommendBatchResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const forecastText = formatForecastForPrompt(forecast);
  const systemPrompt = buildSystemPrompt(forecastText);
  const userMessage = buildActivitiesMessage(activities);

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
        { role: "user", content: userMessage },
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
    const results = parseBatchRecommendations(
      content,
      activities.map((activity) => activity.id)
    );
    return { type: "batch", results };
  } catch {
    return { type: "raw", text: content };
  }
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run lib/groq.test.ts`
Expected: PASS (all tests green)

- [ ] **Step 6: Commit**

```bash
git add types.ts lib/groq.ts lib/groq.test.ts
git commit -m "feat: add batched multi-activity scheduling to the Groq client"
```

---

### Task 2: Activity color palette

**Files:**
- Create: `lib/activityColors.ts`
- Create: `lib/activityColors.test.ts`

**Interfaces:**
- Consumes: `Activity` type from `types.ts` (Task 1).
- Produces:
  - `ACTIVITY_COLORS: string[]` — exactly 5 hex colors.
  - `pickColorIndex(activities: Activity[]): number`

- [ ] **Step 1: Write the failing test**

Create `lib/activityColors.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { ACTIVITY_COLORS, pickColorIndex } from "./activityColors";
import type { Activity } from "@/types";

describe("ACTIVITY_COLORS", () => {
  it("has exactly 5 colors", () => {
    expect(ACTIVITY_COLORS).toHaveLength(5);
  });
});

describe("pickColorIndex", () => {
  it("returns index 0 for an empty list", () => {
    expect(pickColorIndex([])).toBe(0);
  });

  it("returns the next unused index", () => {
    const activities: Activity[] = [
      { id: "a", text: "a", colorIndex: 0 },
      { id: "b", text: "b", colorIndex: 1 },
    ];

    expect(pickColorIndex(activities)).toBe(2);
  });

  it("reuses the lowest freed index after removal", () => {
    const activities: Activity[] = [{ id: "b", text: "b", colorIndex: 1 }];

    expect(pickColorIndex(activities)).toBe(0);
  });

  it("skips over gaps to find the lowest unused index among several", () => {
    const activities: Activity[] = [
      { id: "a", text: "a", colorIndex: 0 },
      { id: "c", text: "c", colorIndex: 2 },
    ];

    expect(pickColorIndex(activities)).toBe(1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/activityColors.test.ts`
Expected: FAIL with "Failed to resolve import" / module not found

- [ ] **Step 3: Implement `lib/activityColors.ts`**

```ts
import type { Activity } from "@/types";

export const ACTIVITY_COLORS: string[] = [
  "#7c5cff",
  "#ffb457",
  "#2dd4bf",
  "#ff6b9d",
  "#38bdf8",
];

export function pickColorIndex(activities: Activity[]): number {
  const used = new Set(activities.map((activity) => activity.colorIndex));
  const available = ACTIVITY_COLORS.map((_, index) => index).find((index) => !used.has(index));
  return available ?? 0;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/activityColors.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/activityColors.ts lib/activityColors.test.ts
git commit -m "feat: add shared activity color palette"
```

---

### Task 3: Batch recommend API route

**Files:**
- Modify: `app/api/recommend/route.ts`
- Modify: `app/api/recommend/route.test.ts`

**Interfaces:**
- Consumes: `getRecommendations(activities, forecast)` from `lib/groq.ts` (Task 1).
- Produces: `POST /api/recommend` accepting `{ activities: { id: string; text: string }[], forecast: ForecastData }`, responding `200 { results: ActivityRecommendationResult[] }` or `200 { type: "raw", text: string }` on success, `400 { error }` on validation failure, `502 { error }` on AI failure.

- [ ] **Step 1: Write the failing test**

Replace `app/api/recommend/route.test.ts` entirely:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import * as groq from "@/lib/groq";
import type { ForecastData } from "@/types";

vi.mock("@/lib/groq", () => ({
  getRecommendations: vi.fn(),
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

const validActivities = [{ id: "a1", text: "покататься на велосипеде" }];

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

  it("returns 400 when activities is missing", async () => {
    const response = await POST(makeRequest({ forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activities is an empty array", async () => {
    const response = await POST(makeRequest({ activities: [], forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activities exceeds 5 entries", async () => {
    const activities = Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, text: "дело" }));

    const response = await POST(makeRequest({ activities, forecast: validForecast }));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("returns 400 when an activity has a duplicate id", async () => {
    const activities = [
      { id: "a1", text: "покататься на велосипеде" },
      { id: "a1", text: "сходить в магазин" },
    ];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when an activity has empty text", async () => {
    const activities = [{ id: "a1", text: "  " }];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when activity text exceeds 500 characters", async () => {
    const activities = [{ id: "a1", text: "a".repeat(501) }];

    const response = await POST(makeRequest({ activities, forecast: validForecast }));

    expect(response.status).toBe(400);
  });

  it("returns 400 when forecast is malformed", async () => {
    const response = await POST(makeRequest({ activities: validActivities, forecast: {} }));

    expect(response.status).toBe(400);
  });

  it("returns the batch results on success", async () => {
    const results = [
      {
        activityId: "a1",
        type: "structured" as const,
        recommendation: {
          day: "2026-07-01",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и солнечно",
        },
      },
    ];
    vi.mocked(groq.getRecommendations).mockResolvedValue({ type: "batch", results });

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({ results });
  });

  it("returns the raw fallback when the AI response could not be parsed", async () => {
    vi.mocked(groq.getRecommendations).mockResolvedValue({
      type: "raw",
      text: "Лучше всего в среду днём",
    });

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({ type: "raw", text: "Лучше всего в среду днём" });
  });

  it("returns 502 when getRecommendations throws", async () => {
    vi.mocked(groq.getRecommendations).mockRejectedValue(new Error("Groq is down"));

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );

    expect(response.status).toBe(502);
  });

  it("returns a generic 502 message and does not leak internal error details", async () => {
    vi.mocked(groq.getRecommendations).mockRejectedValue(
      new Error("GROQ_API_KEY is not configured")
    );

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: validForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(502);
    expect(json).toEqual({ error: "AI временно недоступен, попробуйте позже" });
    expect(JSON.stringify(json)).not.toContain("GROQ_API_KEY");
  });

  it("returns 400 when forecast hourly arrays exceed 200 entries", async () => {
    const oversizedForecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: Array.from({ length: 201 }, (_, i) => `2026-07-01T${i}`),
        temperature: Array.from({ length: 201 }, () => 20),
        precipitationProbability: Array.from({ length: 201 }, () => 0),
        windSpeed: Array.from({ length: 201 }, () => 10),
        weatherCode: Array.from({ length: 201 }, () => 1),
      },
    };

    const response = await POST(
      makeRequest({ activities: validActivities, forecast: oversizedForecast })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(typeof json.error).toBe("string");
  });

  it("accepts exactly 5 activities and forecast at exactly 200 entries", async () => {
    vi.mocked(groq.getRecommendations).mockResolvedValue({ type: "batch", results: [] });
    const activities = Array.from({ length: 5 }, (_, i) => ({ id: `a${i}`, text: "дело" }));
    const maxForecast: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: Array.from({ length: 200 }, (_, i) => `2026-07-01T${i}`),
        temperature: Array.from({ length: 200 }, () => 20),
        precipitationProbability: Array.from({ length: 200 }, () => 0),
        windSpeed: Array.from({ length: 200 }, () => 10),
        weatherCode: Array.from({ length: 200 }, () => 1),
      },
    };

    const response = await POST(makeRequest({ activities, forecast: maxForecast }));

    expect(response.status).toBe(200);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/api/recommend/route.test.ts`
Expected: FAIL — the mock exports `getRecommendations` but `./route` still imports `getRecommendation` and expects the old single-`activity` body shape.

- [ ] **Step 3: Implement `app/api/recommend/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { getRecommendations } from "@/lib/groq";
import type { ForecastData } from "@/types";

interface RecommendRequestBody {
  activities?: unknown;
  forecast?: unknown;
}

interface ActivityInput {
  id?: unknown;
  text?: unknown;
}

interface ValidActivity {
  id: string;
  text: string;
}

const MAX_ACTIVITY_LENGTH = 500;
const MAX_ACTIVITIES = 5;
const MAX_HOURLY_ENTRIES = 200;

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

// Assumes isForecastData(value) already returned true — only checks size, not shape.
function isReasonablySizedForecast(forecast: ForecastData): boolean {
  const { hourly } = forecast;
  return (
    hourly.time.length <= MAX_HOURLY_ENTRIES &&
    hourly.temperature.length <= MAX_HOURLY_ENTRIES &&
    hourly.precipitationProbability.length <= MAX_HOURLY_ENTRIES &&
    hourly.windSpeed.length <= MAX_HOURLY_ENTRIES &&
    hourly.weatherCode.length <= MAX_HOURLY_ENTRIES
  );
}

function parseActivities(value: unknown): ValidActivity[] | string {
  if (!Array.isArray(value) || value.length === 0) {
    return "Field 'activities' must be a non-empty array";
  }
  if (value.length > MAX_ACTIVITIES) {
    return `Field 'activities' must not exceed ${MAX_ACTIVITIES} entries`;
  }

  const seenIds = new Set<string>();
  const parsed: ValidActivity[] = [];

  for (const entry of value as ActivityInput[]) {
    if (typeof entry !== "object" || entry === null) {
      return "Each activity must be an object with 'id' and 'text'";
    }
    const { id, text } = entry;
    if (typeof id !== "string" || id.trim().length === 0) {
      return "Each activity must have a non-empty string 'id'";
    }
    if (typeof text !== "string" || text.trim().length === 0) {
      return "Each activity must have a non-empty string 'text'";
    }
    if (text.length > MAX_ACTIVITY_LENGTH) {
      return `Each activity 'text' must not exceed ${MAX_ACTIVITY_LENGTH} characters`;
    }
    if (seenIds.has(id)) {
      return "Activity ids must be unique";
    }
    seenIds.add(id);
    parsed.push({ id, text });
  }

  return parsed;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: RecommendRequestBody;
  try {
    body = (await request.json()) as RecommendRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { activities, forecast } = body;

  const parsedActivities = parseActivities(activities);
  if (typeof parsedActivities === "string") {
    return NextResponse.json({ error: parsedActivities }, { status: 400 });
  }

  if (!isForecastData(forecast)) {
    return NextResponse.json(
      { error: "Field 'forecast' is missing or malformed" },
      { status: 400 }
    );
  }

  if (!isReasonablySizedForecast(forecast)) {
    return NextResponse.json(
      {
        error: `Field 'forecast.hourly' arrays must not exceed ${MAX_HOURLY_ENTRIES} entries`,
      },
      { status: 400 }
    );
  }

  try {
    const result = await getRecommendations(parsedActivities, forecast);
    if (result.type === "batch") {
      return NextResponse.json({ results: result.results });
    }
    return NextResponse.json({ type: "raw", text: result.text });
  } catch (error) {
    console.error("getRecommendations failed:", error);
    return NextResponse.json(
      { error: "AI временно недоступен, попробуйте позже" },
      { status: 502 }
    );
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/api/recommend/route.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/api/recommend/route.ts app/api/recommend/route.test.ts
git commit -m "feat: accept a batch of activities in the recommend API route"
```

---

### Task 4: Multi-highlight WeeklyForecast

**Files:**
- Modify: `components/WeeklyForecast/WeeklyForecast.props.ts`
- Modify: `components/WeeklyForecast/WeeklyForecast.tsx`
- Modify: `components/WeeklyForecast/WeeklyForecast.test.tsx`
- Modify: `components/WeeklyForecast/index.ts`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `ACTIVITY_COLORS` from `lib/activityColors.ts` (Task 2).
- Produces:
  - `interface HighlightedSlot { activityId: string; day: string; startTime: string; endTime: string; reasoning: string; colorIndex: number }` (exported from `components/WeeklyForecast`)
  - `WeeklyForecastProps.highlightedSlots?: HighlightedSlot[]` (replaces `highlightedSlot?: Recommendation | null`)

- [ ] **Step 1: Update `WeeklyForecast.props.ts`**

```ts
import type { ForecastData } from "@/types";

export interface HighlightedSlot {
  activityId: string;
  day: string;
  startTime: string;
  endTime: string;
  reasoning: string;
  colorIndex: number;
}

export interface WeeklyForecastProps {
  forecast: ForecastData;
  highlightedSlots?: HighlightedSlot[];
}
```

- [ ] **Step 2: Update `index.ts`**

```ts
export { WeeklyForecast } from "./WeeklyForecast";
export type { WeeklyForecastProps, HighlightedSlot } from "./WeeklyForecast.props";
```

- [ ] **Step 3: Write the failing test**

Replace `components/WeeklyForecast/WeeklyForecast.test.tsx` entirely:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeeklyForecast } from "./WeeklyForecast";
import { ACTIVITY_COLORS } from "@/lib/activityColors";
import type { ForecastData } from "@/types";
import type { HighlightedSlot } from "./WeeklyForecast.props";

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
  it("groups hours under their day, one row per day", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText(/01\.07/)).toBeInTheDocument();
    expect(screen.getByText(/02\.07/)).toBeInTheDocument();
  });

  it("shows the min/max temperature for each day", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByText("23–23°")).toBeInTheDocument();
    expect(screen.getByText("19–19°")).toBeInTheDocument();
  });

  it("splits a day into segments whenever the sky condition changes", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.getByTestId("segment-2026-07-01-15")).toBeInTheDocument();
    expect(screen.getByTestId("segment-2026-07-01-16")).toBeInTheDocument();
  });

  it("merges consecutive hours with the same condition into one segment", () => {
    const sameCondition: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T08:00", "2026-07-01T09:00", "2026-07-01T10:00"],
        temperature: [10, 11, 12],
        precipitationProbability: [0, 0, 0],
        windSpeed: [5, 5, 5],
        weatherCode: [0, 0, 0],
      },
    };
    render(<WeeklyForecast forecast={sameCondition} />);

    expect(screen.getByTestId("segment-2026-07-01-8")).toBeInTheDocument();
    expect(screen.queryByTestId("segment-2026-07-01-9")).not.toBeInTheDocument();
  });

  it("renders a weather icon inside each segment", () => {
    render(<WeeklyForecast forecast={forecast} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment.querySelector("svg")).toBeTruthy();
  });

  it("shows a tooltip with the time range, condition, and temperature", () => {
    render(<WeeklyForecast forecast={forecast} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment).toHaveAttribute("title", "15:00–16:00 · преимущественно ясно · 23–23°");
  });

  it("adds a precipitation note to the tooltip when significant", () => {
    const rainy: ForecastData = {
      timezone: "Europe/Berlin",
      hourly: {
        time: ["2026-07-01T15:00"],
        temperature: [18],
        precipitationProbability: [70],
        windSpeed: [10],
        weatherCode: [63],
      },
    };
    render(<WeeklyForecast forecast={rainy} />);

    const segment = screen.getByTestId("segment-2026-07-01-15");
    expect(segment.getAttribute("title")).toContain("осадки 70%");
  });

  it("positions a highlight over its recommended hour range", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const highlight = screen.getByTestId("highlight-2026-07-01-a1");
    expect(parseFloat(highlight.style.left)).toBeCloseTo(62.5, 1);
    expect(parseFloat(highlight.style.width)).toBeCloseTo(4.1667, 1);
  });

  it("shows a tooltip on the highlight with the day, time range, and AI reasoning", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const highlight = screen.getByTestId("highlight-2026-07-01-a1");
    expect(highlight.getAttribute("title")).toContain("15:00–16:00");
    expect(highlight.getAttribute("title")).toContain("Тепло и без осадков");
  });

  it("renders one highlight per activity scheduled on the same day, each in its own color", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло",
        colorIndex: 0,
      },
      {
        activityId: "a2",
        day: "2026-07-01",
        startTime: "16:00",
        endTime: "17:00",
        reasoning: "Сухо",
        colorIndex: 1,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    const first = screen.getByTestId("highlight-2026-07-01-a1");
    const second = screen.getByTestId("highlight-2026-07-01-a2");
    expect(first.innerHTML).toContain(ACTIVITY_COLORS[0]);
    expect(first.innerHTML).not.toContain(ACTIVITY_COLORS[1]);
    expect(second.innerHTML).toContain(ACTIVITY_COLORS[1]);
  });

  it("does not render a highlight for days that are not recommended", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    expect(screen.queryByTestId("highlight-2026-07-02-a1")).not.toBeInTheDocument();
  });

  it("does not render any highlight when no slots are recommended", () => {
    render(<WeeklyForecast forecast={forecast} />);

    expect(screen.queryByTestId("highlight-2026-07-01-a1")).not.toBeInTheDocument();
  });

  it("marks the whole recommended day, not just the hour range", () => {
    const highlightedSlots: HighlightedSlot[] = [
      {
        activityId: "a1",
        day: "2026-07-01",
        startTime: "15:00",
        endTime: "16:00",
        reasoning: "Тепло и без осадков",
        colorIndex: 0,
      },
    ];
    render(<WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />);

    expect(screen.getByTestId("recommended-day-2026-07-01")).toHaveClass("ring-highlight");
    expect(screen.queryByTestId("recommended-day-2026-07-02")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npx vitest run components/WeeklyForecast/WeeklyForecast.test.tsx`
Expected: FAIL — `WeeklyForecast` still reads `highlightedSlot` (singular) and doesn't produce `highlight-<day>-<activityId>` test ids or the `ring-highlight` class.

- [ ] **Step 5: Implement `WeeklyForecast.tsx`**

```tsx
import { Droplets } from "lucide-react";
import { formatDayLabel, isLightColor } from "@/lib/sky";
import { getSkyIcon } from "@/lib/skyIcon";
import { ACTIVITY_COLORS } from "@/lib/activityColors";
import type { WeeklyForecastProps } from "./WeeklyForecast.props";
import { HOUR_TICKS } from "./constants";
import { groupByDay, parseHourFraction } from "./utils";

export function WeeklyForecast({ forecast, highlightedSlots = [] }: WeeklyForecastProps) {
  const days = groupByDay(forecast);

  return (
    <section className="glass-panel space-y-3 rounded-2xl p-4 sm:p-4">
      {days.map((day) => {
        const dominant = day.segments.reduce((best, segment) =>
          segment.endHour - segment.startHour > best.endHour - best.startHour ? segment : best
        );
        const DayIcon = getSkyIcon(dominant.condition, dominant.daypart);

        const dayHighlights = highlightedSlots.filter((slot) => slot.day === day.date);
        const showHighlight = dayHighlights.length > 0;

        return (
          <div
            key={day.date}
            data-testid={showHighlight ? `recommended-day-${day.date}` : undefined}
            className={
              "flex flex-col gap-2 rounded-xl p-2 -m-2 sm:flex-row sm:items-center sm:gap-4" +
              (showHighlight ? " ring-highlight" : "")
            }
          >
            <div className="flex shrink-0 items-center justify-between gap-2 sm:w-24 sm:flex-col sm:items-start sm:gap-1">
              <div className="flex items-center gap-1.5">
                <DayIcon className="h-4 w-4 text-muted" />
                <span className="font-body text-sm font-medium capitalize">{day.label}</span>
              </div>
              <span className="font-data text-muted text-xs">
                {Math.round(day.min)}–{Math.round(day.max)}°
              </span>
            </div>

            <div className="flex-1">
              <div className="relative flex h-16 gap-px overflow-hidden rounded-lg">
                {dayHighlights.map((slot) => {
                  const color = ACTIVITY_COLORS[slot.colorIndex];
                  const left = (parseHourFraction(slot.startTime) / 24) * 100;
                  const width =
                    ((parseHourFraction(slot.endTime) - parseHourFraction(slot.startTime)) /
                      24) *
                    100;

                  return (
                    <div
                      key={slot.activityId}
                      data-testid={`highlight-${day.date}-${slot.activityId}`}
                      title={`${formatDayLabel(slot.day)}, ${slot.startTime}–${slot.endTime} · ${slot.reasoning}`}
                      className="absolute inset-y-0 z-10 cursor-help"
                      style={{ left: `${left}%`, width: `${width}%` }}
                    >
                      <div
                        className="absolute inset-0"
                        style={{ background: `color-mix(in srgb, ${color} 20%, transparent)` }}
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 h-1.5 rounded-full"
                        style={{
                          background: color,
                          boxShadow: `0 0 8px 2px color-mix(in srgb, ${color} 70%, transparent)`,
                        }}
                      />
                    </div>
                  );
                })}
                {day.segments.map((segment) => {
                  const Icon = getSkyIcon(segment.condition, segment.daypart);
                  const widthPercent = ((segment.endHour - segment.startHour) / 24) * 100;
                  const foreground = isLightColor(segment.color) ? "#14151a" : "#f6f5f2";
                  const startLabel = String(segment.startHour).padStart(2, "0");
                  const endLabel = String(segment.endHour % 24).padStart(2, "0");
                  const showDetails = widthPercent > 12;

                  return (
                    <div
                      key={`${day.date}-${segment.startHour}`}
                      data-testid={`segment-${day.date}-${segment.startHour}`}
                      title={`${startLabel}:00–${endLabel}:00 · ${segment.description} · ${Math.round(segment.min)}–${Math.round(segment.max)}°${segment.avgPrecip >= 20 ? ` · осадки ${segment.avgPrecip}%` : ""}`}
                      style={{
                        width: `${widthPercent}%`,
                        backgroundColor: segment.color,
                        color: foreground,
                      }}
                      className="flex flex-col items-center justify-center gap-1"
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                      {showDetails && (
                        <span className="font-data text-[10px] leading-none opacity-90">
                          {Math.round(segment.min)}–{Math.round(segment.max)}°
                        </span>
                      )}
                      {showDetails && segment.avgPrecip >= 20 && (
                        <span className="flex items-center gap-0.5 font-data text-[9px] leading-none opacity-80">
                          <Droplets className="h-2.5 w-2.5" strokeWidth={1.5} />
                          {segment.avgPrecip}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="text-muted mt-1 flex justify-between font-data text-[10px]">
                {HOUR_TICKS.map((tick) => (
                  <span key={tick}>{String(tick).padStart(2, "0")}</span>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
```

- [ ] **Step 6: Replace the now-unused single-accent CSS with a neutral highlight ring**

In `app/globals.css`, remove `--accent-storm` from `:root`:

```css
:root {
  --accent-solar: #ffb457;
}
```

Remove the `.text-storm` and `.ring-storm` rules, and add `.ring-highlight` in their place:

```css
.ring-highlight {
  background: color-mix(in srgb, var(--glass-fg) 6%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--glass-fg) 30%, transparent);
}
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `npx vitest run components/WeeklyForecast/WeeklyForecast.test.tsx`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add components/WeeklyForecast app/globals.css
git commit -m "feat: render one colored highlight per activity on the forecast"
```

---

### Task 5: Per-activity RecommendationCard

**Files:**
- Modify: `components/RecommendationCard/RecommendationCard.props.ts`
- Modify: `components/RecommendationCard/RecommendationCard.tsx`
- Modify: `components/RecommendationCard/RecommendationCard.test.tsx`

**Interfaces:**
- Consumes: `ACTIVITY_COLORS` from `lib/activityColors.ts` (Task 2); `findSlotWeather` from `./utils` (unchanged).
- Produces: `RecommendationCardProps` gains required `activityText: string` and `colorIndex: number`, loses `rawText`.

- [ ] **Step 1: Update `RecommendationCard.props.ts`**

```ts
import type { ForecastData, Recommendation } from "@/types";

export interface RecommendationCardProps {
  activityText: string;
  colorIndex: number;
  recommendation?: Recommendation | null;
  error?: string | null;
  loading?: boolean;
  /** Used to look up actual conditions (temp, precipitation, sky icon) during the recommended slot. */
  forecast?: ForecastData | null;
}
```

- [ ] **Step 2: Write the failing test**

Replace `components/RecommendationCard/RecommendationCard.test.tsx` entirely:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationCard } from "./RecommendationCard";
import type { ForecastData } from "@/types";

const forecast: ForecastData = {
  timezone: "Europe/Berlin",
  hourly: {
    time: ["2026-07-03T15:00", "2026-07-03T16:00", "2026-07-03T17:00"],
    temperature: [20, 22, 19],
    precipitationProbability: [10, 30, 0],
    windSpeed: [5, 6, 4],
    weatherCode: [1, 1, 2],
  },
};

describe("RecommendationCard", () => {
  it("always shows the activity text", () => {
    render(<RecommendationCard activityText="покататься на велосипеде" colorIndex={0} />);

    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
  });

  it("shows a loading message while loading", () => {
    render(<RecommendationCard activityText="покататься на велосипеде" colorIndex={0} loading />);

    expect(screen.getByText("Подбираю время...")).toBeInTheDocument();
  });

  it("shows an error message when present", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        error="AI не смог подобрать время для этого дела"
      />
    );

    expect(screen.getByText("AI не смог подобрать время для этого дела")).toBeInTheDocument();
  });

  it("renders a structured recommendation", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.getByText(/03\.07/)).toBeInTheDocument();
    expect(screen.getByText(/15:00–17:00/)).toBeInTheDocument();
    expect(screen.getByText("Тепло и без осадков")).toBeInTheDocument();
  });

  it("shows actual weather for the recommended slot when a forecast is provided", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
        forecast={forecast}
      />
    );

    expect(screen.getByText("20–22°")).toBeInTheDocument();
    expect(screen.getByText("преимущественно ясно")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
  });

  it("omits the weather line when no forecast is provided", () => {
    render(
      <RecommendationCard
        activityText="покататься на велосипеде"
        colorIndex={0}
        recommendation={{
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        }}
      />
    );

    expect(screen.queryByText(/°/)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run components/RecommendationCard/RecommendationCard.test.tsx`
Expected: FAIL — `activityText`/`colorIndex` are not accepted/rendered yet.

- [ ] **Step 4: Implement `RecommendationCard.tsx`**

```tsx
import type { ReactElement } from "react";
import { Droplets, Loader2 } from "lucide-react";
import { formatDayLabel, getSkyCondition, getDaypart } from "@/lib/sky";
import { getSkyIcon } from "@/lib/skyIcon";
import { describeWeatherCode } from "@/lib/weatherCodes";
import { ACTIVITY_COLORS } from "@/lib/activityColors";
import type { RecommendationCardProps } from "./RecommendationCard.props";
import { findSlotWeather, type SlotWeather } from "./utils";

function renderSlotIcon(slotWeather: SlotWeather): ReactElement {
  const SlotIcon = getSkyIcon(
    getSkyCondition(slotWeather.weatherCode),
    getDaypart(slotWeather.hourNumber)
  );
  return <SlotIcon className="text-heading h-9 w-9 shrink-0" strokeWidth={1.5} />;
}

export function RecommendationCard({
  activityText,
  colorIndex,
  recommendation,
  error,
  loading = false,
  forecast,
}: RecommendationCardProps) {
  const slotWeather =
    recommendation && forecast ? findSlotWeather(forecast, recommendation) : null;

  return (
    <div className="glass-panel space-y-2 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: ACTIVITY_COLORS[colorIndex] }}
        />
        <p className="font-body text-sm font-medium">{activityText}</p>
      </div>

      {loading && (
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" strokeWidth={1.5} />
          <p className="font-data text-sm text-muted">Подбираю время...</p>
        </div>
      )}

      {!loading && error && <p className="font-body text-sm text-muted">{error}</p>}

      {!loading && !error && recommendation && (
        <div className="recommendation-glow border-accent-60 space-y-2 rounded-xl border p-3">
          <div className="flex items-center gap-3">
            {slotWeather && renderSlotIcon(slotWeather)}
            <div>
              <p className="font-display text-2xl font-medium">
                {formatDayLabel(recommendation.day)}, {recommendation.startTime}–
                {recommendation.endTime}
              </p>
              {slotWeather && (
                <p className="font-data flex items-center gap-2 text-sm text-muted">
                  <span>
                    {Math.round(slotWeather.minTemp)}–{Math.round(slotWeather.maxTemp)}°
                  </span>
                  <span>·</span>
                  <span>{describeWeatherCode(slotWeather.weatherCode)}</span>
                  {slotWeather.avgPrecip >= 20 && (
                    <span className="flex items-center gap-0.5">
                      <Droplets className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {slotWeather.avgPrecip}%
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
          <p className="font-body text-sm text-muted">{recommendation.reasoning}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run components/RecommendationCard/RecommendationCard.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add components/RecommendationCard
git commit -m "feat: label RecommendationCard with its activity and color"
```

---

### Task 6: RecommendationList (new)

**Files:**
- Create: `components/RecommendationList/RecommendationList.props.ts`
- Create: `components/RecommendationList/RecommendationList.tsx`
- Create: `components/RecommendationList/RecommendationList.test.tsx`
- Create: `components/RecommendationList/index.ts`

**Interfaces:**
- Consumes: `Activity`, `ActivityRecommendationResult` from `types.ts` (Task 1); `RecommendationCard` from `@/components/RecommendationCard` (Task 5).
- Produces: `<RecommendationList activities results rawFallbackText loading forecast />`, exported from `@/components/RecommendationList`.

- [ ] **Step 1: Write the failing test**

Create `components/RecommendationList/RecommendationList.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecommendationList } from "./RecommendationList";
import type { Activity, ActivityRecommendationResult } from "@/types";

const activities: Activity[] = [
  { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
  { id: "a2", text: "сходить в магазин", colorIndex: 1 },
];

describe("RecommendationList", () => {
  it("renders nothing when there are no activities", () => {
    const { container } = render(
      <RecommendationList
        activities={[]}
        results={null}
        rawFallbackText={null}
        loading={false}
        forecast={null}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders one card per activity while loading", () => {
    render(
      <RecommendationList
        activities={activities}
        results={null}
        rawFallbackText={null}
        loading
        forecast={null}
      />
    );

    expect(screen.getAllByText("Подбираю время...")).toHaveLength(2);
    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
    expect(screen.getByText("сходить в магазин")).toBeInTheDocument();
  });

  it("matches each result to its activity by id", () => {
    const results: ActivityRecommendationResult[] = [
      {
        activityId: "a2",
        type: "structured",
        recommendation: {
          day: "2026-07-03",
          startTime: "15:00",
          endTime: "17:00",
          reasoning: "Тепло и без осадков",
        },
      },
      {
        activityId: "a1",
        type: "error",
        error: "AI не смог подобрать время для этого дела",
      },
    ];

    render(
      <RecommendationList
        activities={activities}
        results={results}
        rawFallbackText={null}
        loading={false}
        forecast={null}
      />
    );

    expect(screen.getByText("AI не смог подобрать время для этого дела")).toBeInTheDocument();
    expect(screen.getByText(/03\.07/)).toBeInTheDocument();
  });

  it("shows a shared banner instead of per-item cards when the whole response was unparseable", () => {
    render(
      <RecommendationList
        activities={activities}
        results={null}
        rawFallbackText="Лучше всего в среду днём"
        loading={false}
        forecast={null}
      />
    );

    expect(screen.getByText("Лучше всего в среду днём")).toBeInTheDocument();
    expect(screen.queryByText("покататься на велосипеде")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run components/RecommendationList/RecommendationList.test.tsx`
Expected: FAIL — module not found

- [ ] **Step 3: Implement the component**

Create `components/RecommendationList/RecommendationList.props.ts`:

```ts
import type { Activity, ActivityRecommendationResult, ForecastData } from "@/types";

export interface RecommendationListProps {
  activities: Activity[];
  results: ActivityRecommendationResult[] | null;
  rawFallbackText: string | null;
  loading: boolean;
  forecast: ForecastData | null;
}
```

Create `components/RecommendationList/RecommendationList.tsx`:

```tsx
import { RecommendationCard } from "@/components/RecommendationCard";
import type { RecommendationListProps } from "./RecommendationList.props";

export function RecommendationList({
  activities,
  results,
  rawFallbackText,
  loading,
  forecast,
}: RecommendationListProps) {
  if (activities.length === 0) {
    return null;
  }

  if (!loading && rawFallbackText) {
    return (
      <div className="glass-panel rounded-2xl p-5">
        <p className="font-body text-sm">{rawFallbackText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((activity) => {
        const result = loading
          ? null
          : (results?.find((entry) => entry.activityId === activity.id) ?? null);

        return (
          <RecommendationCard
            key={activity.id}
            activityText={activity.text}
            colorIndex={activity.colorIndex}
            loading={loading}
            recommendation={result?.type === "structured" ? result.recommendation : null}
            error={result?.type === "error" ? result.error : null}
            forecast={forecast}
          />
        );
      })}
    </div>
  );
}
```

Create `components/RecommendationList/index.ts`:

```ts
export { RecommendationList } from "./RecommendationList";
export type { RecommendationListProps } from "./RecommendationList.props";
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run components/RecommendationList/RecommendationList.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add components/RecommendationList
git commit -m "feat: add RecommendationList to render one card per activity"
```

---

### Task 7: ActivityForm becomes a todo list

**Files:**
- Modify: `components/ActivityForm/ActivityForm.props.ts`
- Modify: `components/ActivityForm/ActivityForm.tsx`
- Modify: `components/ActivityForm/ActivityForm.test.tsx`

**Interfaces:**
- Consumes: `Activity` from `types.ts` (Task 1); `ACTIVITY_COLORS`, `pickColorIndex` from `lib/activityColors.ts` (Task 2).
- Produces: `ActivityFormProps` becomes `{ activities: Activity[]; onChange: (activities: Activity[]) => void; disabled?: boolean }` (replaces `{ onSubmit; disabled? }`).

- [ ] **Step 1: Update `ActivityForm.props.ts`**

```ts
import type { Activity } from "@/types";

export interface ActivityFormProps {
  activities: Activity[];
  onChange: (activities: Activity[]) => void;
  disabled?: boolean;
}
```

- [ ] **Step 2: Write the failing test**

Replace `components/ActivityForm/ActivityForm.test.tsx` entirely:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActivityForm } from "./ActivityForm";
import type { Activity } from "@/types";

describe("ActivityForm", () => {
  it("disables the add button while the input is empty", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} />);

    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();
  });

  it("enables the add button once text is entered", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });

    expect(screen.getByRole("button", { name: "Добавить" })).toBeEnabled();
  });

  it("adds a trimmed activity with the lowest unused color and clears the input", () => {
    const onChange = vi.fn();
    render(<ActivityForm activities={[]} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "  покататься на велосипеде  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    expect(onChange).toHaveBeenCalledWith([
      { id: expect.any(String), text: "покататься на велосипеде", colorIndex: 0 },
    ]);
    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toHaveValue("");
  });

  it("assigns the next unused color index when activities already exist", () => {
    const existing: Activity[] = [{ id: "a1", text: "первое", colorIndex: 0 }];
    const onChange = vi.fn();
    render(<ActivityForm activities={existing} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "второе" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    expect(onChange).toHaveBeenCalledWith([
      ...existing,
      { id: expect.any(String), text: "второе", colorIndex: 1 },
    ]);
  });

  it("lists existing activities", () => {
    const existing: Activity[] = [
      { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
      { id: "a2", text: "сходить в магазин", colorIndex: 1 },
    ];
    render(<ActivityForm activities={existing} onChange={() => {}} />);

    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
    expect(screen.getByText("сходить в магазин")).toBeInTheDocument();
  });

  it("removes an activity when its remove button is clicked", () => {
    const existing: Activity[] = [
      { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
      { id: "a2", text: "сходить в магазин", colorIndex: 1 },
    ];
    const onChange = vi.fn();
    render(<ActivityForm activities={existing} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить «покататься на велосипеде»" }));

    expect(onChange).toHaveBeenCalledWith([existing[1]]);
  });

  it("disables adding once the list reaches 5 activities", () => {
    const existing: Activity[] = Array.from({ length: 5 }, (_, i) => ({
      id: `a${i}`,
      text: `дело ${i}`,
      colorIndex: i,
    }));
    render(<ActivityForm activities={existing} onChange={() => {}} />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByText("Максимум 5 дел")).toBeInTheDocument();
  });

  it("respects the disabled prop", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} disabled />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run components/ActivityForm/ActivityForm.test.tsx`
Expected: FAIL — `ActivityForm` still takes `onSubmit`, renders "Подобрать время" and no list.

- [ ] **Step 4: Implement `ActivityForm.tsx`**

```tsx
"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Activity } from "@/types";
import { ACTIVITY_COLORS, pickColorIndex } from "@/lib/activityColors";
import type { ActivityFormProps } from "./ActivityForm.props";

const MAX_ACTIVITIES = 5;

function createActivityId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ActivityForm({ activities, onChange, disabled = false }: ActivityFormProps) {
  const [text, setText] = useState("");
  const atLimit = activities.length >= MAX_ACTIVITIES;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length === 0 || atLimit) {
      return;
    }
    const newActivity: Activity = {
      id: createActivityId(),
      text: trimmed,
      colorIndex: pickColorIndex(activities),
    };
    onChange([...activities, newActivity]);
    setText("");
  }

  function handleRemove(id: string) {
    onChange(activities.filter((activity) => activity.id !== id));
  }

  return (
    <div className="space-y-2">
      <form onSubmit={handleSubmit} className="glass-panel flex gap-1.5 rounded-full p-1.5">
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Что хотите сделать? Например: покататься на велосипеде"
          className="placeholder-muted font-body min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm focus:outline-none"
          disabled={disabled || atLimit}
        />
        <button
          type="submit"
          disabled={disabled || atLimit || text.trim().length === 0}
          className="bg-accent font-body shrink-0 rounded-full px-4 py-1.5 text-sm font-medium text-[#14151a] transition-opacity disabled:opacity-50"
        >
          Добавить
        </button>
      </form>
      {atLimit && <p className="font-data text-xs text-muted">Максимум 5 дел</p>}
      {activities.length > 0 && (
        <ul className="space-y-1.5">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className="glass-panel flex items-center gap-2 rounded-full px-3 py-1.5"
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: ACTIVITY_COLORS[activity.colorIndex] }}
              />
              <span className="font-body min-w-0 flex-1 truncate text-sm">{activity.text}</span>
              <button
                type="button"
                onClick={() => handleRemove(activity.id)}
                aria-label={`Удалить «${activity.text}»`}
                className="hover-bg-glass-border shrink-0 rounded-full p-1 transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run components/ActivityForm/ActivityForm.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add components/ActivityForm
git commit -m "feat: turn ActivityForm into a 5-item todo list"
```

---

### Task 8: Wire it all together in `app/page.tsx`

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/page.test.tsx`

**Interfaces:**
- Consumes: `ActivityForm` (Task 7), `RecommendationList` (Task 6), `WeeklyForecast` + `HighlightedSlot` (Task 4), `Activity` + `ActivityRecommendationResult` (Task 1), `useDebounce` (existing, unchanged).

- [ ] **Step 1: Write the failing test**

Replace `app/page.test.tsx` entirely:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import * as openMeteo from "@/lib/openMeteo";
import type { City, ForecastData, Recommendation } from "@/types";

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

const moscow: City = {
  id: 524901,
  name: "Москва",
  country: "Россия",
  admin1: "Москва",
  latitude: 55.75222,
  longitude: 37.61556,
  timezone: "Europe/Moscow",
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

/** The app searches "Москва" on mount to load a default city — tests that
 * don't care about that flow keep it a no-op by only resolving other queries. */
function mockSearchOnlyFor(query: string, results: City[]) {
  vi.mocked(openMeteo.searchCity).mockImplementation((q: string) =>
    Promise.resolve(q === query ? results : [])
  );
}

/** Echoes back a structured recommendation for every activity id in the
 * request, so tests don't need to predict the randomly generated ids. */
function mockRecommendEcho(
  buildRecommendation: (activityId: string, index: number) => Recommendation
) {
  global.fetch = vi.fn().mockImplementation(async (_url: unknown, options: unknown) => {
    const body = JSON.parse((options as { body: string }).body) as {
      activities: { id: string; text: string }[];
    };
    return {
      ok: true,
      json: () =>
        Promise.resolve({
          results: body.activities.map((activity, index) => ({
            activityId: activity.id,
            type: "structured",
            recommendation: buildRecommendation(activity.id, index),
          })),
        }),
    } as Response;
  });
}

async function selectBerlin() {
  fireEvent.change(screen.getByPlaceholderText("Введите город"), {
    target: { value: "Berlin" },
  });
  fireEvent.click(await screen.findByText("Berlin", {}, { timeout: 2000 }));
  await waitFor(() => {
    expect(screen.getByText(/01\.07/)).toBeInTheDocument();
  });
}

function addActivity(text: string) {
  fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: "Добавить" }));
}

describe("Home page", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows an error when the forecast fails to load", async () => {
    mockSearchOnlyFor("Berlin", [berlin]);
    vi.mocked(openMeteo.getForecast).mockRejectedValue(new Error("network down"));

    render(<Home />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(await screen.findByText("Berlin", {}, { timeout: 2000 }));

    await waitFor(() => {
      expect(
        screen.getByText("Не удалось загрузить прогноз погоды. Попробуйте ещё раз.")
      ).toBeInTheDocument();
    });
  });

  it("loads Moscow as the default city on mount without prefilling the search input", async () => {
    mockSearchOnlyFor("Москва", [moscow]);
    vi.mocked(openMeteo.getForecast).mockResolvedValue(forecast);

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText("Москва")).toBeInTheDocument();
    });
    expect(screen.getByPlaceholderText("Введите город")).toHaveValue("");
  });

  it("shows a recommendation after adding an activity", async () => {
    mockSearchOnlyFor("Berlin", [berlin]);
    vi.mocked(openMeteo.getForecast).mockResolvedValue(forecast);
    mockRecommendEcho(() => ({
      day: "2026-07-01",
      startTime: "15:00",
      endTime: "16:00",
      reasoning: "Тепло и солнечно",
    }));

    render(<Home />);
    await selectBerlin();

    addActivity("покататься на велосипеде");

    await waitFor(
      () => {
        expect(screen.getByText(/15:00–16:00/)).toBeInTheDocument();
      },
      { timeout: 2000 }
    );
  });

  it("schedules multiple activities and shows a recommendation for each", async () => {
    mockSearchOnlyFor("Berlin", [berlin]);
    vi.mocked(openMeteo.getForecast).mockResolvedValue(forecast);
    mockRecommendEcho((_id, index) => ({
      day: "2026-07-01",
      startTime: index === 0 ? "15:00" : "17:00",
      endTime: index === 0 ? "16:00" : "18:00",
      reasoning: `Причина ${index + 1}`,
    }));

    render(<Home />);
    await selectBerlin();

    addActivity("покататься на велосипеде");
    await waitFor(
      () => {
        expect(screen.getByText(/15:00–16:00/)).toBeInTheDocument();
      },
      { timeout: 2000 }
    );

    addActivity("сходить в магазин");
    await waitFor(
      () => {
        expect(screen.getByText(/17:00–18:00/)).toBeInTheDocument();
      },
      { timeout: 2000 }
    );
    expect(screen.getByText(/15:00–16:00/)).toBeInTheDocument();
  });

  it("clears the activity list when the city changes", async () => {
    mockSearchOnlyFor("Berlin", [berlin]);
    vi.mocked(openMeteo.getForecast).mockResolvedValue(forecast);
    mockRecommendEcho(() => ({
      day: "2026-07-01",
      startTime: "15:00",
      endTime: "16:00",
      reasoning: "Тепло и солнечно",
    }));

    render(<Home />);
    await selectBerlin();
    addActivity("покататься на велосипеде");

    await waitFor(() => {
      expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
    });

    mockSearchOnlyFor("Vienna", [
      { ...berlin, id: 2761369, name: "Vienna", timezone: "Europe/Vienna" },
    ]);
    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Vienna" },
    });
    fireEvent.click(await screen.findByText("Vienna", {}, { timeout: 2000 }));

    await waitFor(() => {
      expect(screen.queryByText("покататься на велосипеде")).not.toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/page.test.tsx`
Expected: FAIL — `app/page.tsx` still renders the single-activity `ActivityForm`/`RecommendationCard` flow ("Подобрать время" button, no "Добавить" button).

- [ ] **Step 3: Implement `app/page.tsx`**

```tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { CitySearch } from "@/components/CitySearch";
import { WeeklyForecast } from "@/components/WeeklyForecast";
import { ActivityForm } from "@/components/ActivityForm";
import { RecommendationList } from "@/components/RecommendationList";
import { getForecast, searchCity } from "@/lib/openMeteo";
import { describeWeatherCode } from "@/lib/weatherCodes";
import { getSkyState, getLocalHour, getLocalTimeLabel, findNearestHourIndex } from "@/lib/sky";
import { useDebounce } from "@/lib/useDebounce";
import type { Activity, ActivityRecommendationResult, City, ForecastData } from "@/types";
import type { HighlightedSlot } from "@/components/WeeklyForecast";

const DEFAULT_GRADIENT = "linear-gradient(180deg, #2a3a68 0%, #6b5a8f 55%, #c98a72 100%)";
const RECOMMEND_DEBOUNCE_MS = 500;

export default function Home() {
  const [city, setCity] = useState<City | null>(null);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [isLoadingForecast, setIsLoadingForecast] = useState(false);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [results, setResults] = useState<ActivityRecommendationResult[] | null>(null);
  const [rawFallbackText, setRawFallbackText] = useState<string | null>(null);
  const [recommendationError, setRecommendationError] = useState<string | null>(null);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);

  const debouncedActivities = useDebounce(activities, RECOMMEND_DEBOUNCE_MS);

  const now = useMemo(() => {
    if (!city || !forecast) return null;
    const index = findNearestHourIndex(forecast.hourly.time, city.timezone);
    return {
      hour: getLocalHour(city.timezone),
      weatherCode: forecast.hourly.weatherCode[index],
      temperature: forecast.hourly.temperature[index],
    };
  }, [city, forecast]);

  const skyState = useMemo(() => (now ? getSkyState(now.weatherCode, now.hour) : null), [now]);

  const [skyLayers, setSkyLayers] = useState({ base: DEFAULT_GRADIENT, top: DEFAULT_GRADIENT });

  // Adjusted during render (not an effect): when the sky changes, remember the
  // previous gradient so the new one can cross-fade in over it.
  if (skyState && skyLayers.top !== skyState.gradient) {
    setSkyLayers({ base: skyLayers.top, top: skyState.gradient });
  }

  const glassTint = skyState?.glassTint ?? "dark";

  const highlightedSlots: HighlightedSlot[] = useMemo(() => {
    if (!results) return [];
    return results.flatMap((result) => {
      if (result.type !== "structured") return [];
      const activity = activities.find((candidate) => candidate.id === result.activityId);
      if (!activity) return [];
      return [
        {
          activityId: result.activityId,
          day: result.recommendation.day,
          startTime: result.recommendation.startTime,
          endTime: result.recommendation.endTime,
          reasoning: result.recommendation.reasoning,
          colorIndex: activity.colorIndex,
        },
      ];
    });
  }, [results, activities]);

  // Load a default city on first mount, without touching CitySearch's own
  // input — it stays empty until the user actually searches.
  useEffect(() => {
    let ignore = false;
    searchCity("Москва")
      .then((results) => {
        if (ignore || results.length === 0) return;
        handleCitySelect(results[0]);
      })
      .catch(() => {
        // Silent: this is a background default, not a user-initiated search.
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Auto-recomputes the schedule whenever the activity list settles after an
  // add/remove. A stale in-flight request is ignored if a newer list
  // supersedes it before it resolves.
  useEffect(() => {
    if (!forecast || debouncedActivities.length === 0) {
      setResults(null);
      setRawFallbackText(null);
      setRecommendationError(null);
      return;
    }

    let ignore = false;
    setIsLoadingRecommendations(true);
    setRecommendationError(null);

    fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activities: debouncedActivities.map(({ id, text }) => ({ id, text })),
        forecast,
      }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (ignore) return;
        if (!response.ok) {
          setRecommendationError(data.error ?? "AI временно недоступен, попробуйте позже");
          setResults(null);
          setRawFallbackText(null);
          return;
        }
        if ("results" in data) {
          setResults(data.results as ActivityRecommendationResult[]);
          setRawFallbackText(null);
        } else {
          setResults(null);
          setRawFallbackText(data.text as string);
        }
      })
      .catch(() => {
        if (!ignore) {
          setRecommendationError("AI временно недоступен, попробуйте позже");
          setResults(null);
          setRawFallbackText(null);
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingRecommendations(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [debouncedActivities, forecast]);

  async function handleCitySelect(selectedCity: City) {
    setCity(selectedCity);
    setForecast(null);
    setForecastError(null);
    setActivities([]);
    setResults(null);
    setRawFallbackText(null);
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

  return (
    <div data-glass={glassTint} className="min-h-full">
      <div className="sky-layer" style={{ backgroundImage: skyLayers.base }} />
      <div
        key={skyLayers.top}
        className="sky-layer sky-layer--fade"
        style={{ backgroundImage: skyLayers.top }}
      />

      <div className="mx-auto flex min-h-full max-w-7xl flex-col gap-8 px-5 pt-8 pb-0 sm:px-8 sm:pt-[38px] sm:pb-0">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-data text-xs uppercase tracking-[0.2em] text-muted">
            ° ассистент по погоде
          </p>
          <div className="w-full sm:w-80">
            <CitySearch onSelect={handleCitySelect} />
          </div>
        </header>

        {forecastError && (
          <p className="glass-panel max-w-2xl rounded-2xl px-4 py-3 text-sm">{forecastError}</p>
        )}
        {isLoadingForecast && (
          <div className="flex min-h-[65vh] flex-col items-center justify-center gap-3 text-muted">
            <Loader2 className="h-8 w-8 animate-spin" strokeWidth={1.5} />
            <p className="font-data text-sm">Загружаю прогноз…</p>
          </div>
        )}

        {city && forecast && now && (
          <>
            <section className="space-y-1">
              <h1 className="font-display text-heading text-4xl font-semibold leading-[1.1] sm:text-6xl">
                {city.name}
              </h1>
              <p className="font-body text-xl text-muted sm:text-2xl">
                {describeWeatherCode(now.weatherCode)} · {Math.round(now.temperature)}°
              </p>
              <p className="font-data text-xs uppercase tracking-[0.15em] text-muted">
                сейчас, {getLocalTimeLabel(city.timezone)}
              </p>
            </section>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[480px_minmax(0,1fr)]">
              <section className="space-y-3">
                <p className="font-display text-lg font-medium text-muted">Что хотите сделать?</p>
                <ActivityForm activities={activities} onChange={setActivities} />
                {recommendationError && (
                  <p className="glass-panel rounded-2xl px-4 py-3 text-sm">
                    {recommendationError}
                  </p>
                )}
                <RecommendationList
                  activities={activities}
                  results={results}
                  rawFallbackText={rawFallbackText}
                  loading={isLoadingRecommendations}
                  forecast={forecast}
                />
              </section>

              <div className="border-glass lg:border-l lg:pl-8">
                <WeeklyForecast forecast={forecast} highlightedSlots={highlightedSlots} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/page.test.tsx`
Expected: PASS

- [ ] **Step 5: Run the full suite, lint, and build**

Run: `npm test`
Expected: All test files PASS.

Run: `npm run lint`
Expected: No errors.

Run: `npm run build`
Expected: Build succeeds (this is also the project's full TypeScript check).

- [ ] **Step 6: Commit**

```bash
git add app/page.tsx app/page.test.tsx
git commit -m "feat: wire the multi-activity todo list into the home page"
```
