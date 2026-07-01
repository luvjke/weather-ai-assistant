import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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
    vi.restoreAllMocks();
  });

  it("shows matching cities after searching", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(screen.getByText("Berlin, Berlin, Germany")).toBeInTheDocument();
    });
  });

  it("calls onSelect with the chosen city", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([berlin]);
    const onSelect = vi.fn();
    render(<CitySearch onSelect={onSelect} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Berlin" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    const option = await screen.findByText("Berlin, Berlin, Germany");
    fireEvent.click(option);

    expect(onSelect).toHaveBeenCalledWith(berlin);
  });

  it("shows an error message when no city is found", async () => {
    vi.mocked(openMeteo.searchCity).mockResolvedValue([]);
    render(<CitySearch onSelect={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText("Введите город"), {
      target: { value: "Zzzzznotacity" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Найти" }));

    await waitFor(() => {
      expect(screen.getByText("Город не найден")).toBeInTheDocument();
    });
  });
});
