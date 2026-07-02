import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActivityForm } from "./ActivityForm";
import type { Activity } from "@/types";

describe("ActivityForm", () => {
  it("disables the add button while the input is empty", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} />);

    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();
  });

  it("enables the add button once text is entered", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });

    expect(screen.getByRole("button", { name: "Добавить" })).toBeEnabled();
  });

  it("adds a trimmed activity with the lowest unused color and clears the input", () => {
    const onChange = vi.fn();
    render(<ActivityForm activities={[]} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "  покататься на велосипеде  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    expect(onChange).toHaveBeenCalledWith([
      { id: expect.any(String), text: "покататься на велосипеде", colorIndex: 0 },
    ]);
    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toHaveValue("");
  });

  it("assigns the next unused color index when activities already exist", () => {
    const existing: Activity[] = [{ id: "a1", text: "первое", colorIndex: 0 }];
    const onChange = vi.fn();
    render(<ActivityForm activities={existing} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "второе" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    expect(onChange).toHaveBeenCalledWith([
      ...existing,
      { id: expect.any(String), text: "второе", colorIndex: 1 },
    ]);
  });

  it("lists existing activities", () => {
    const existing: Activity[] = [
      { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
      { id: "a2", text: "сходить в магазин", colorIndex: 1 },
    ];
    render(<ActivityForm activities={existing} onChange={() => {}} />);

    expect(screen.getByText("покататься на велосипеде")).toBeInTheDocument();
    expect(screen.getByText("сходить в магазин")).toBeInTheDocument();
  });

  it("removes an activity when its remove button is clicked", () => {
    const existing: Activity[] = [
      { id: "a1", text: "покататься на велосипеде", colorIndex: 0 },
      { id: "a2", text: "сходить в магазин", colorIndex: 1 },
    ];
    const onChange = vi.fn();
    render(<ActivityForm activities={existing} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить «покататься на велосипеде»" }));

    expect(onChange).toHaveBeenCalledWith([existing[1]]);
  });

  it("disables adding once the list reaches 5 activities", () => {
    const existing: Activity[] = Array.from({ length: 5 }, (_, i) => ({
      id: `a${i}`,
      text: `дело ${i}`,
      colorIndex: i,
    }));
    render(<ActivityForm activities={existing} onChange={() => {}} />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByText("Максимум 5 дел")).toBeInTheDocument();
  });

  it("respects the disabled prop", () => {
    render(<ActivityForm activities={[]} onChange={() => {}} disabled />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();
  });
});
