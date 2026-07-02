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

  // Masks stale results/errors from a previous fetch once there's nothing
  // left to recommend for (forecast cleared or activity list emptied),
  // rather than resetting that state from inside an effect.
  const hasActiveActivities = forecast !== null && debouncedActivities.length > 0;
  const visibleResults = hasActiveActivities ? results : null;
  const visibleRawFallbackText = hasActiveActivities ? rawFallbackText : null;
  const visibleRecommendationError = hasActiveActivities ? recommendationError : null;

  const highlightedSlots: HighlightedSlot[] = useMemo(() => {
    if (!visibleResults) return [];
    return visibleResults.flatMap((result) => {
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
  }, [visibleResults, activities]);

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
      // Nothing to fetch — visibleResults/visibleRecommendationError already
      // mask any stale state from a previous fetch while this holds.
      return;
    }

    let ignore = false;

    async function fetchRecommendations() {
      setIsLoadingRecommendations(true);
      setRecommendationError(null);
      try {
        const response = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activities: debouncedActivities.map(({ id, text }) => ({ id, text })),
            forecast,
          }),
        });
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
      } catch {
        if (!ignore) {
          setRecommendationError("AI временно недоступен, попробуйте позже");
          setResults(null);
          setRawFallbackText(null);
        }
      } finally {
        if (!ignore) {
          setIsLoadingRecommendations(false);
        }
      }
    }

    fetchRecommendations();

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
    setIsLoadingRecommendations(false);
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
                {visibleRecommendationError && (
                  <p className="glass-panel rounded-2xl px-4 py-3 text-sm">
                    {visibleRecommendationError}
                  </p>
                )}
                <RecommendationList
                  activities={activities}
                  results={visibleResults}
                  rawFallbackText={visibleRawFallbackText}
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
