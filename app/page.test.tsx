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
