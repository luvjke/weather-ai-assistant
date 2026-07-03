"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { ACTIVITY_COLORS, MAX_ACTIVITIES } from "@/lib/constants";
import { pickColorIndex } from "@/lib/activityColors";
import type { Activity } from "@/lib/types";
import type { ActivityFormProps } from "./ActivityForm.props";

const ADD_COOLDOWN_SECONDS = 15;

function createActivityId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ActivityForm({ activities, onChange, disabled = false }: ActivityFormProps) {
  const [text, setText] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const atLimit = activities.length >= MAX_ACTIVITIES;
  const isCoolingDown = cooldownSeconds > 0;

  // Ticks the cooldown down once a second; scheduling the next tick from
  // inside the callback (rather than a synchronous setState in the effect
  // body) keeps this clear of react-hooks/set-state-in-effect.
  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setTimeout(() => setCooldownSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length === 0 || atLimit || isCoolingDown) {
      return;
    }
    const newActivity: Activity = {
      id: createActivityId(),
      text: trimmed,
      colorIndex: pickColorIndex(activities),
    };
    onChange([...activities, newActivity]);
    setText("");
    setCooldownSeconds(ADD_COOLDOWN_SECONDS);
  }

  function handleRemove(id: string) {
    onChange(activities.filter((activity) => activity.id !== id));
  }

  const isAddBlocked = disabled || atLimit || isCoolingDown;

  return (
    <div className="space-y-2">
      <form onSubmit={handleSubmit} className="glass-panel flex gap-1.5 rounded-full p-1.5">
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Что хотите сделать? Например: покататься на велосипеде"
          className="placeholder-muted font-body min-w-0 flex-1 bg-transparent px-3 py-1.5 text-sm focus:outline-none"
          disabled={isAddBlocked}
        />
        <button
          type="submit"
          disabled={isAddBlocked || text.trim().length === 0}
          className="bg-accent font-body shrink-0 rounded-full px-4 py-1.5 text-sm font-medium text-[#14151a] transition-opacity disabled:opacity-50"
        >
          Добавить
        </button>
      </form>
      {atLimit && <p className="font-data text-xs text-muted">Максимум 5 дел</p>}
      {!atLimit && isCoolingDown && (
        <p className="font-data text-xs text-muted">
          Следующее дело можно будет добавить через {cooldownSeconds} с
        </p>
      )}
      {activities.length > 0 && (
        <ul className="space-y-1.5">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className="glass-panel flex items-center gap-2 rounded-full px-3 py-1.5"
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: ACTIVITY_COLORS[activity.colorIndex] }}
              />
              <span className="font-body min-w-0 flex-1 truncate text-sm">{activity.text}</span>
              <button
                type="button"
                onClick={() => handleRemove(activity.id)}
                aria-label={`Удалить «${activity.text}»`}
                className="hover-bg-glass-border shrink-0 rounded-full p-1 transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
