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
    <div className="relative">
      <form onSubmit={handleSearch} className="glass-panel flex gap-1.5 rounded-full p-1.5">
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Введите город"
          className="font-body min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm placeholder:text-[var(--glass-fg-muted)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSearching}
          className="font-body shrink-0 rounded-full bg-[var(--accent-solar)] px-4 py-1.5 text-sm font-medium text-[#14151a] transition-opacity disabled:opacity-50"
        >
          Найти
        </button>
      </form>
      {error && (
        <p className="font-body absolute left-3 top-full mt-1.5 text-xs text-[var(--glass-fg-muted)]">
          {error}
        </p>
      )}
      {results.length > 0 && (
        <ul className="glass-panel absolute top-full z-10 mt-2 w-full divide-y divide-[var(--glass-border)] overflow-hidden rounded-2xl">
          {results.map((city) => (
            <li key={city.id}>
              <button
                type="button"
                onClick={() => handleSelect(city)}
                className="font-body w-full px-4 py-2 text-left text-sm transition-colors hover:bg-[var(--glass-border)]"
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
