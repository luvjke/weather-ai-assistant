import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { CitySearch } from "./CitySearch";
import * as openMeteo from "@/lib/openMeteo";
import type { City } from "@/types";

vi.mock("@/lib/openMeteo", () => ({
  searchCity: vi.fn(),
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

describe("CitySearch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not search immediately while typing", () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });

    expect(openMeteo.searchCity).not.toHaveBeenCalled();
  });

  it("searches automatically after the debounce delay", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(openMeteo.searchCity).toHaveBeenCalledWith("Berlin");
    expect(screen.getByText("Berlin")).toBeInTheDocument();
  });

  it("does not search for queries shorter than the minimum length", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "B" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(openMeteo.searchCity).not.toHaveBeenCalled();
  });

  it("resets the debounce timer on further typing", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);
    const input = screen.getByPlaceholderText("Введите город");

    fireEvent.change(input, { target: { value: "Ber" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    fireEvent.change(input, { target: { value: "Berlin" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(openMeteo.searchCity).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(openMeteo.searchCity).toHaveBeenCalledTimes(1);
    expect(openMeteo.searchCity).toHaveBeenCalledWith("Berlin");
  });

  it("calls onSelect with the chosen city and clears the results", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    const onSelect = vi.fn();
    render(<CitySearch onSelect={onSelect} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    fireEvent.click(screen.getByText("Berlin"));

    expect(onSelect).toHaveBeenCalledWith(berlin);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("does not reopen the dropdown once the debounce settles on the just-selected city name", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    fireEvent.click(screen.getByText("Berlin"));
    vi.mocked(openMeteo.searchCity).mockClear();

    // The click set the input back to "Berlin", which restarts the debounce
    // for that same text — this is exactly the regression being guarded.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(openMeteo.searchCity).not.toHaveBeenCalled();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("searches again if the user types after selecting a city", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);
    const input = screen.getByPlaceholderText("Введите город");

    fireEvent.change(input, { target: { value: "Berlin" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    fireEvent.click(screen.getByText("Berlin"));
    vi.mocked(openMeteo.searchCity).mockClear();

    fireEvent.change(input, { target: { value: "Berlin2" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(openMeteo.searchCity).toHaveBeenCalledWith("Berlin2");
  });

  it("shows an error message when no city is found", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Zzzzznotacity" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.getByText("Город не найден")).toBeInTheDocument();
  });

  it("shows an error message when the search fails", async () => {
    vi.mocked(openMeteo.searchCity).mockRejectedValue(new Error("network down"));
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.getByText("Не удалось выполнить поиск города")).toBeInTheDocument();
  });
});
