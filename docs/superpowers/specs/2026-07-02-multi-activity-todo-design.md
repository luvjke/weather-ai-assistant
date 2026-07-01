# Multi-activity todo list on the forecast

## Goal

Right now the user enters one activity, gets one AI-picked time slot, and sees
one highlight on `WeeklyForecast`. This changes the flow to a todo-style list:
the user can hold up to 5 activities at once, and the AI schedules all of them
in a single pass, trying not to overlap their time slots (like a real
schedule). Each activity gets its own color, shown consistently in the list,
in its recommendation card, and as its highlight on the forecast timeline.

## Scope decisions (from brainstorming)

- AI schedules all current activities together in one request, aware of each
  other's slots, and tries to avoid overlapping them.
- Recompute happens automatically on every list change (add/remove), debounced.
- List lives in page memory only — no localStorage, cleared on reload.
- Add/remove only. No "mark as done" checkbox.
- Changing city clears the activity list (and any results).
- Max 5 activities at once (palette size + prompt size).
- Differentiation on the graph: one fixed color per activity + legend (the
  color dot next to the activity in the list matches its highlight bar on
  the forecast).

## Data model (`types.ts`)

```ts
export interface Activity {
  id: string;
  text: string;
  colorIndex: number; // 0..4, index into the fixed 5-color palette
}

export type ActivityRecommendationResult =
  | { activityId: string; type: "structured"; recommendation: Recommendation }
  | { activityId: string; type: "error"; error: string };
```

`Recommendation` (day/startTime/endTime/reasoning) is unchanged and reused
inside the structured branch.

If the AI response as a whole isn't valid JSON, that's a request-level
failure, not a per-activity one — surfaced as a single raw/error banner
covering the whole list (same idea as today's `rawText` fallback), not as
individual `ActivityRecommendationResult` entries.

## Components

### `ActivityForm` (repurposed into a todo list)

- Text input + "Добавить" button (and Enter-to-add).
- Below it, one row per activity: color dot, text, remove (×) button.
- Add is disabled at 5 activities, with a "максимум 5 дел" hint.
- Assigns `colorIndex` on add: the smallest index in `0..4` not currently
  used by another activity in the list, so existing items keep their color
  when a sibling is removed.
- Emits the full `Activity[]` list to the parent on every change (add/remove).

### `RecommendationCard`

- Stays a single-result renderer (loading / error / structured), but gains a
  `colorIndex` prop to render a color dot matching the list and the graph.

### `RecommendationList` (new)

- Maps `activities` × `results` and renders one `RecommendationCard` per
  activity (matched by `activityId`), each in its loading/error/structured
  state.
- If the whole request failed or returned unparseable content, renders a
  single shared banner instead of per-item cards.

### `WeeklyForecast`

- `highlightedSlot` (single) becomes `highlightedSlots: Array<{ activityId, day, startTime, endTime, reasoning, colorIndex }>`.
- Each day row renders all highlight bars whose `day` matches, each colored
  by its `colorIndex` from the shared palette.

### `lib/activityColors.ts` (new)

- Fixed palette of 5 colors.
- `pickColorIndex(activities: Activity[]): number` — smallest unused index.

## Orchestration (`app/page.tsx`)

- `activities: Activity[]` state, replacing the single activity string.
- Debounced effect (reusing `lib/useDebounce.ts`) on `activities`: when the
  list is non-empty and a forecast is loaded, POST the full list to
  `/api/recommend`. When the list becomes empty, clear results without
  requesting.
- `handleCitySelect` clears `activities` in addition to the existing
  recommendation-state reset.

## API (`app/api/recommend/route.ts`)

Request body becomes:

```ts
{ activities: { id: string; text: string }[]; forecast: ForecastData }
```

Validation:

- 1–5 activities.
- Each `text` non-empty, ≤ 500 chars (existing `MAX_ACTIVITY_LENGTH`).
- `id`s unique.
- Existing forecast shape/size validation unchanged.

Response: `{ results: ActivityRecommendationResult[] }` on success, or the
existing raw/error fallback shape when the AI response couldn't be parsed at
all.

## `lib/groq.ts`

- `getRecommendation(activity, forecast)` → `getRecommendations(activities, forecast)`.
- System prompt: forecast text (as today) plus an instruction to schedule
  every listed activity, picking the best day/interval for each, and to
  avoid overlapping intervals between activities where reasonably possible —
  like building a real schedule.
- User message: numbered list of `id: text` for each activity.
- Expected model output: `{"results":[{"id":..., "day":..., "startTime":..., "endTime":..., "reasoning":...}, ...]}`.
- Parsing: if the top-level JSON is invalid, fall back to the existing raw
  response behavior (applies to the whole request). If valid but missing an
  `id` that was in the request, that specific activity gets
  `{ type: "error" }`; the rest are processed normally.

## Testing implications

- `ActivityForm`: add/remove behavior, max-5 disabling, color assignment
  (including reassignment after removal).
- `RecommendationList` (new): per-activity state mapping, shared-fallback
  rendering.
- `WeeklyForecast`: multiple highlights per day, correct color per activity.
- `app/api/recommend/route.ts`: multi-activity validation (count, duplicate
  ids, empty text), array response shape.
- `lib/groq.ts`: prompt construction with multiple activities, parsing of
  the `results` array, per-id error fallback, whole-response raw fallback.
