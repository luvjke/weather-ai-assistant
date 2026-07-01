"use client";

import { useState, type FormEvent } from "react";

interface ActivityFormProps {
  onSubmit: (activity: string) => void;
  disabled?: boolean;
}

export function ActivityForm({ onSubmit, disabled = false }: ActivityFormProps) {
  const [activity, setActivity] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = activity.trim();
    if (trimmed.length === 0) {
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="glass-panel flex gap-1.5 rounded-full p-1.5">
      <input
        type="text"
        value={activity}
        onChange={(event) => setActivity(event.target.value)}
        placeholder="Что хотите сделать? Например: покататься на велосипеде"
        className="font-body min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm placeholder:text-[var(--glass-fg-muted)] focus:outline-none"
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled || activity.trim().length === 0}
        className="font-body shrink-0 rounded-full bg-[var(--accent-solar)] px-4 py-1.5 text-sm font-medium text-[#14151a] transition-opacity disabled:opacity-50"
      >
        Подобрать время
      </button>
    </form>
  );
}
