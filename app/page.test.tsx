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

    // Both the todo-list item and the (loading) recommendation card show the
    // activity text, so more than one match is expected here.
    await waitFor(() => {
      expect(screen.getAllByText("покататься на велосипеде").length).toBeGreaterThan(0);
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
