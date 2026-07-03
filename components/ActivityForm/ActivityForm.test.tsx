import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { ActivityForm } from "./ActivityForm";
import type { Activity } from "@/lib/types";

describe("ActivityForm", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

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

  it("blocks adding another activity for 15 seconds after a successful add", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ActivityForm activities={[]} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    const added = onChange.mock.calls[0][0] as Activity[];
    rerender(<ActivityForm activities={added} onChange={onChange} />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();
    expect(screen.getByText("Следующее дело можно будет добавить через 15 с")).toBeInTheDocument();
  });

  it("counts the cooldown down and re-enables adding after 15 seconds", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ActivityForm activities={[]} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

    const added = onChange.mock.calls[0][0] as Activity[];
    rerender(<ActivityForm activities={added} onChange={onChange} />);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText("Следующее дело можно будет добавить через 10 с")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Добавить" })).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(
      screen.queryByText(/Следующее дело можно будет добавить/)
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "сходить в магазин" },
    });
    expect(screen.getByRole("button", { name: "Добавить" })).toBeEnabled();
  });
});
