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
