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
