import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActivityForm } from "./ActivityForm";

describe("ActivityForm", () => {
  it("disables the submit button while the input is empty", () => {
    render(<ActivityForm onSubmit={() => {}} />);

    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeDisabled();
  });

  it("enables the submit button once text is entered", () => {
    render(<ActivityForm onSubmit={() => {}} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "покататься на велосипеде" },
    });

    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeEnabled();
  });

  it("calls onSubmit with the trimmed activity text", () => {
    const onSubmit = vi.fn();
    render(<ActivityForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByPlaceholderText(/Что хотите сделать/), {
      target: { value: "  покататься на велосипеде  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Подобрать время" }));

    expect(onSubmit).toHaveBeenCalledWith("покататься на велосипеде");
  });

  it("respects the disabled prop", () => {
    render(<ActivityForm onSubmit={() => {}} disabled />);

    expect(screen.getByPlaceholderText(/Что хотите сделать/)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Подобрать время" })).toBeDisabled();
  });
});
