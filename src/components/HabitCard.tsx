import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  getPlantStage,
  getWeeklySummary,
  isCompletedOn,
  isPlantResting,
} from "../logic/habits";
import type { Habit, PlantStage } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import Plant from "./Plant";

type HabitCardProps = {
  habit: Habit;
  growthTotal: number;
  today: string;
  streak: number;
  onToggleToday: () => void;
  onRename: (name: string) => HabitActionResult;
  onDelete: () => void;
};

function formatWeekday(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    new Date(year, month - 1, day),
  );
}

const STAGE_ORDER: Record<PlantStage, number> = {
  Seed: 0,
  Sprout: 1,
  Leafy: 2,
  Bloom: 3,
};

export default function HabitCard({
  habit,
  growthTotal,
  today,
  streak,
  onToggleToday,
  onRename,
  onDelete,
}: HabitCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(habit.name);
  const [editError, setEditError] = useState("");
  const [editNotice, setEditNotice] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const [growing, setGrowing] = useState(false);
  const celebrationTimer = useRef<number | null>(null);
  const growthTimer = useRef<number | null>(null);
  const completedToday = isCompletedOn(habit, today);
  const stage = getPlantStage(
    Math.max(habit.completions.length, growthTotal),
  );
  const previousStage = useRef(stage);
  const week = getWeeklySummary([habit], today).days;
  const resting = isPlantResting(habit, today);

  useEffect(() => {
    const oldStage = previousStage.current;
    previousStage.current = stage;

    if (growthTimer.current !== null) {
      window.clearTimeout(growthTimer.current);
      growthTimer.current = null;
    }

    if (STAGE_ORDER[stage] <= STAGE_ORDER[oldStage]) {
      setGrowing(false);
      return;
    }

    setGrowing(false);
    const frame = window.requestAnimationFrame(() => setGrowing(true));
    growthTimer.current = window.setTimeout(() => {
      setGrowing(false);
      growthTimer.current = null;
    }, 650);

    return () => {
      window.cancelAnimationFrame(frame);
      if (growthTimer.current !== null) {
        window.clearTimeout(growthTimer.current);
        growthTimer.current = null;
      }
    };
  }, [stage]);

  useEffect(
    () => () => {
      if (celebrationTimer.current !== null) {
        window.clearTimeout(celebrationTimer.current);
      }
    },
    [],
  );

  function handleToggleToday() {
    const completing = !completedToday;
    onToggleToday();

    if (!completing) return;

    setCelebrating(false);
    window.requestAnimationFrame(() => setCelebrating(true));
    if (celebrationTimer.current !== null) {
      window.clearTimeout(celebrationTimer.current);
    }
    celebrationTimer.current = window.setTimeout(
      () => setCelebrating(false),
      700,
    );
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = onRename(draft);

    if (result.error) {
      setEditError(result.error);
      setEditNotice("");
      return;
    }

    setEditing(false);
    setEditError("");
    setEditNotice(result.warning ?? "");
  }

  function handleEditKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setDraft(habit.name);
      setEditError("");
      setEditing(false);
    }
  }

  return (
    <article className={`habit-card${celebrating ? " is-celebrating" : ""}`}>
      <div className="habit-card-top">
        <div className={`habit-plant-wrap${growing ? " is-growing" : ""}`}>
          <Plant stage={stage} resting={resting} />
        </div>
        <div className="habit-heading">
          {editing ? (
            <form className="rename-form" onSubmit={handleSave}>
              <label className="sr-only" htmlFor={`rename-${habit.id}`}>
                Rename {habit.name}
              </label>
              <input
                id={`rename-${habit.id}`}
                autoFocus
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setEditError("");
                }}
                onKeyDown={handleEditKeyDown}
                aria-describedby={
                  editError ? `rename-error-${habit.id}` : undefined
                }
              />
              <div className="rename-actions">
                <button className="text-button" type="submit">
                  Save
                </button>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setDraft(habit.name);
                    setEditError("");
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </div>
              {editError && (
                <span
                  className="form-message form-message-error"
                  id={`rename-error-${habit.id}`}
                  role="alert"
                >
                  {editError}
                </span>
              )}
            </form>
          ) : (
            <>
              <h3>{habit.name}</h3>
              <span className="stage-label">{stage} stage</span>
            </>
          )}
        </div>
        {!editing && (
          <div className="habit-actions">
            <button
              className="icon-button"
              type="button"
              aria-label={`Rename ${habit.name}`}
              onClick={() => {
                setDraft(habit.name);
                setEditNotice("");
                setEditing(true);
              }}
            >
              Rename
            </button>
            <button
              className="icon-button icon-button-remove"
              type="button"
              aria-label={`Remove ${habit.name}`}
              onClick={onDelete}
            >
              Remove
            </button>
          </div>
        )}
      </div>

      <label
        className={`done-toggle${completedToday ? " is-done" : ""}`}
      >
        <input
          type="checkbox"
          checked={completedToday}
          onChange={handleToggleToday}
        />
        <span className="checkbox-mark" aria-hidden="true">
          {completedToday ? "✓" : ""}
        </span>
        <span>{completedToday ? "Done today — undo" : "Done today"}</span>
      </label>

      <div className="habit-streak" aria-live="polite">
        {streak > 0 ? (
          <span>
            {streak} {streak === 1 ? "day" : "days"} in a row 🌱
          </span>
        ) : (
          <span className="streak-resting">Ready when you are — no hurry.</span>
        )}
      </div>

      <div className="history-heading">
        <span>Last 7 days</span>
        {editNotice && <span className="edit-notice">{editNotice}</span>}
      </div>
      <ul className="week-history" aria-label={`${habit.name} weekly history`}>
        {week.map(({ date, completionCount }) => {
          const done = completionCount > 0;
          return (
            <li className="history-day" key={date}>
              <span>{formatWeekday(date)}</span>
              <span className={`history-dot${done ? " is-complete" : ""}`} aria-hidden="true" />
              <span className="sr-only">
                {date}: {done ? "completed" : "not completed"}
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
