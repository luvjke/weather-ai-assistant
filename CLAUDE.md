# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack

Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4. Weather data from Open-Meteo (no key). AI recommendations from Groq Chat Completions (free tier).

## Commands

- `npm test` — runs `vitest run` (not `npm run test:watch`, which watches)
- `npm run lint` — runs `eslint` directly, not `next lint`
- `npm run build` — also runs the TypeScript type-check; treat a failing build as a type error, not just a bundling issue

## Architecture boundary: GROQ_API_KEY

`process.env.GROQ_API_KEY` must only ever be read in `lib/groq.ts` and `app/api/recommend/route.ts`. Never read it from a `"use client"` component — it would leak to the browser. The client only ever calls `POST /api/recommend`; it never talks to Groq directly. Open-Meteo has no key and is called straight from client components.

## Conventions

- **Shared constants, types, and network requests live in `lib/constants.ts`, `lib/types.ts`, and `lib/api.ts`** respectively — not scattered across the modules that use them. `lib/api.ts` holds only the client-safe Open-Meteo requests (`searchCity`, `getForecast`); the Groq request stays in `lib/groq.ts` alongside its prompt-building/parsing helpers so `GROQ_API_KEY` reading isn't relocated into a file that client components also import (see the boundary above). Component-level `.props.ts` files still keep their own prop types inline rather than moving them to `lib/types.ts`.
- **Components live in their own folder**: `components/ComponentName/` containing `ComponentName.tsx`, `ComponentName.props.ts`, `ComponentName.test.tsx`, and an `index.ts` that re-exports the component (and its props type). Consumers import from `@/components/ComponentName` — that path resolves to `index.ts` automatically, so the folder's internal layout never leaks into import statements elsewhere.
- **Props types live in `ComponentName.props.ts`**, not inline in the component file. The component imports its props type from `./ComponentName.props`.
- **All imports use the `@/` alias** (configured in `tsconfig.json`) for anything outside the current folder. Only same-folder siblings (e.g. a component importing its own `.props` file) use relative `./` imports.
- **Never use `any`.** Use `unknown` and narrow it, or a concrete type/interface. This applies to catch blocks, parsed JSON, and third-party data alike.

## Known gotchas

- **Tailwind arbitrary values referencing CSS variables are ambiguous.** `text-[var(--x)]`, `border-[var(--x)]`, `bg-[var(--x)]` can't be resolved as color vs. length/image by Tailwind and get silently dropped (no error, the element just falls back to inherited/default styling). This bit us for real — the city heading rendered plain black because of it. Don't use this pattern for CSS-variable colors. Use the named classes already defined in `app/globals.css` instead (`text-heading`, `text-muted`, `bg-accent`, `border-accent-60`, `placeholder-muted`, `hover-bg-glass-border`), and add new ones there following the same pattern if you need another dynamic color.
- **`react-hooks/set-state-in-effect` (eslint) is strict.** It flags synchronous `setState` calls inside `useEffect`, including the standard React data-fetching pattern of setting a loading flag before starting an async call. Prefer deriving values at render time instead of clearing state in an effect (see the sky-layer crossfade logic in `app/page.tsx` for the pattern). If a synchronous setState-in-effect is genuinely correct (e.g. flipping a loading flag before a fetch), it's fine to disable the rule for that one line with a comment explaining why — see `components/CitySearch/CitySearch.tsx` history for precedent, but check if a render-time derivation avoids the need first.
- **Google Fonts via `next/font/google` don't all support Cyrillic.** All UI copy is in Russian. Before adding/swapping a font in `app/layout.tsx`, confirm it has a `cyrillic` subset — Fraunces and Sora don't (already hit this twice); Playfair Display, Unbounded, and Golos Text do.
- **`.env.local.example` is force-added to git** despite the repo's `.env*` gitignore rule (it's a placeholder template, not a secret). Don't delete it.

## Testing patterns

- Components that mock a module (`vi.mock(...)`) and assert `not.toHaveBeenCalled()` need `vi.resetAllMocks()` in `beforeEach` — `vi.restoreAllMocks()` does not clear a `vi.fn()`'s call history, so calls from an earlier test in the same file leak into the next one's assertions.
- Debounced behavior (`lib/useDebounce.ts`, `CitySearch`) is tested with `vi.useFakeTimers()` + `await vi.advanceTimersByTimeAsync(ms)` wrapped in `act(async () => ...)` — this advances both the timer and any microtasks it triggers together, which plain `advanceTimersByTime` + `waitFor` does not reliably do.

## Design system

`lib/sky.ts` maps `(weatherCode, hour)` to a "sky state" (gradient, glass tint, swatch color) — this drives the page background and the per-hour swatches in `WeeklyForecast`. Glass panels read `--glass-fg`, `--glass-fg-muted`, `--glass-bg`, `--glass-border` from `[data-glass="light"|"dark"]`, set on the page root based on the current sky's computed luminance. Keep new UI in this glass/sky idiom rather than introducing flat/opaque panels.
