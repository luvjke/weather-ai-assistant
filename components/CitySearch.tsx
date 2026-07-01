"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { searchCity } from "@/lib/openMeteo";
import { useDebounce } from "@/lib/useDebounce";
import type { City } from "@/types";

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 500;

interface CitySearchProps {
  onSelect: (city: City) => void;
}

export function CitySearch({ onSelect }: CitySearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
  const trimmedQuery = debouncedQuery.trim();
  const isQueryTooShort = trimmedQuery.length < MIN_QUERY_LENGTH;

  useEffect(() => {
    if (isQueryTooShort) {
      return;
    }

    let ignore = false;
    // Documented React data-fetching pattern (react.dev/learn/you-might-not-need-an-effect#fetching-data):
    // flip the loading flag before kicking off the request, resolve it in the promise callbacks below.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsSearching(true);
    setError(null);

    searchCity(trimmedQuery)
      .then((cities) => {
        if (ignore) return;
        setResults(cities);
        if (cities.length === 0) {
          setError("Город не найден");
        }
      })
      .catch(() => {
        if (ignore) return;
        setResults([]);
        setError("Не удалось выполнить поиск города");
      })
      .finally(() => {
        if (!ignore) {
          setIsSearching(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [trimmedQuery, isQueryTooShort]);

  // A short query has no results of its own — mask whatever the last
  // completed search left behind instead of clearing it via setState.
  const visibleResults = isQueryTooShort ? [] : results;
  const visibleError = isQueryTooShort ? null : error;
  const visibleIsSearching = isQueryTooShort ? false : isSearching;

  function handleSelect(city: City) {
    setResults([]);
    setError(null);
    setQuery(city.name);
    onSelect(city);
  }

  return (
    <div className="relative">
      <div className="glass-panel flex items-center gap-2 rounded-full px-4 py-2">
        <Search className="h-4 w-4 shrink-0 text-[var(--glass-fg-muted)]" strokeWidth={1.5} />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Введите город"
          className="font-body min-w-0 flex-1 bg-transparent text-sm placeholder:text-[var(--glass-fg-muted)]"
        />
        {visibleIsSearching && (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-[var(--glass-fg-muted)]"
            strokeWidth={1.5}
          />
        )}
      </div>
      {visibleError && (
        <p className="font-body absolute left-4 top-full mt-1.5 text-xs text-[var(--glass-fg-muted)]">
          {visibleError}
        </p>
      )}
      {visibleResults.length > 0 && (
        <ul className="glass-panel absolute top-full z-10 mt-2 w-full divide-y divide-[var(--glass-border)] overflow-hidden rounded-2xl">
          {visibleResults.map((city) => (
            <li key={city.id}>
              <button
                type="button"
                onClick={() => handleSelect(city)}
                className="font-body flex w-full flex-col items-start px-4 py-2.5 text-left text-sm transition-colors hover:bg-[var(--glass-border)]"
              >
                <span>{city.name}</span>
                <span className="font-data text-xs text-[var(--glass-fg-muted)]">
                  {city.admin1 ? `${city.admin1}, ` : ""}
                  {city.country}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
