import { useMemo, useState, type KeyboardEvent } from "react";
import type { GardenHabit } from "../logic/types";
import { HABIT_SCHEDULE_CONFIG } from "../logic/constants";
import { compareLocalDates, shiftLocalDate } from "../habits/date";
import {
  getCompletionRate,
  getMonthProgressDays,
  type ProgressDay,
} from "../habits/progress";
import { calculateScheduleStreak } from "../habits/schedule";

type HabitProgressViewProps = {
  habit: GardenHabit;
  today: string;
  onTogglePastDay: (date: string) => void;
};

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function HabitProgressView({
  habit,
  today,
  onTogglePastDay,
}: HabitProgressViewProps) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [period, setPeriod] = useState<"7" | "30" | "90" | "all">("30");
  const [editing, setEditing] = useState(false);
  const [focusedDate, setFocusedDate] = useState(today);
  const days = useMemo(
    () => getMonthProgressDays(habit, month, today),
    [habit, month, today],
  );
  const rate = getCompletionRate(habit, today, period);
  const streak = calculateScheduleStreak(habit, today);
  const firstWeekday = new Date(`${month}-01T12:00:00`).getDay();

  function changeMonth(delta: number) {
    const [year, monthNumber] = month.split("-").map(Number);
    const next = monthNumber + delta;
    const nextYear = next < 1 ? year - 1 : next > 12 ? year + 1 : year;
    const normalized = next < 1 ? 12 : next > 12 ? 1 : next;
    setMonth(`${nextYear}-${String(normalized).padStart(2, "0")}`);
  }

  function handleDayKey(
    event: KeyboardEvent<HTMLButtonElement>,
    day: ProgressDay,
  ) {
    let nextDate: string | null = null;
    if (event.key === "ArrowLeft") nextDate = shiftLocalDate(day.date, -1);
    if (event.key === "ArrowRight") nextDate = shiftLocalDate(day.date, 1);
    if (event.key === "ArrowUp") nextDate = shiftLocalDate(day.date, -7);
    if (event.key === "ArrowDown") nextDate = shiftLocalDate(day.date, 7);
    if (event.key === "PageUp") {
      event.preventDefault();
      changeMonth(-1);
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      changeMonth(1);
      return;
    }
    if (
      editing &&
      (event.key === "Enter" || event.key === " ") &&
      compareLocalDates(day.date, today) <= 0 &&
      compareLocalDates(today, day.date) <= HABIT_SCHEDULE_CONFIG.recentEditDays - 1
    ) {
      event.preventDefault();
      onTogglePastDay(day.date);
      return;
    }
    if (nextDate) {
      event.preventDefault();
      setFocusedDate(nextDate);
      setMonth(nextDate.slice(0, 7));
      document
        .querySelector<HTMLButtonElement>(`[data-progress-date="${nextDate}"]`)
        ?.focus();
    }
  }

  return (
    <section className="habit-progress-view" aria-label="Habit progress">
      <div className="habit-progress-summary">
        <p><strong>{streak}</strong> current streak</p>
        <label>
          Completion period
          <select
            value={period}
            onChange={(event) =>
              setPeriod(event.target.value as "7" | "30" | "90" | "all")
            }
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All time</option>
          </select>
        </label>
        <p>
          {rate.percent === null
            ? "No scheduled days in this period"
            : `${rate.completed} of ${rate.scheduled} scheduled days (${rate.percent}%)`}
        </p>
        {rate.extraDays > 0 && (
          <p>{rate.extraDays} extra {rate.extraDays === 1 ? "day" : "days"}</p>
        )}
      </div>
      <div className="habit-progress-calendar">
        <div className="habit-progress-calendar-header">
          <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month">←</button>
          <h4>{new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
            new Date(`${month}-01T12:00:00`),
          )}</h4>
          <button type="button" onClick={() => changeMonth(1)} aria-label="Next month">→</button>
        </div>
        {HABIT_SCHEDULE_CONFIG.recentEditDays > 0 && (
          <button
            type="button"
            className="text-button"
            aria-pressed={editing}
            onClick={() => setEditing((current) => !current)}
          >
            {editing ? "Finish editing recent days" : "Edit recent days"}
          </button>
        )}
        <div className="habit-progress-weekdays" aria-hidden="true">
          {weekdayLabels.map((label) => <span key={label}>{label}</span>)}
        </div>
        <div className="habit-progress-grid" role="grid" aria-label="Monthly habit progress">
          {Array.from({ length: firstWeekday }, (_, index) => (
            <span key={`blank-${index}`} role="gridcell" aria-hidden="true" />
          ))}
          {days.map((day) => {
            const editable =
              editing &&
              compareLocalDates(day.date, today) <= 0 &&
              compareLocalDates(today, day.date) <= HABIT_SCHEDULE_CONFIG.recentEditDays - 1;
            return (
              <button
                key={day.date}
                type="button"
                role="gridcell"
                data-progress-date={day.date}
                className={`habit-progress-day status-${day.status}${editable ? " is-editable" : ""}`}
                aria-label={day.label}
                tabIndex={day.date === focusedDate || day.date === today ? 0 : -1}
                onFocus={() => setFocusedDate(day.date)}
                onKeyDown={(event) => handleDayKey(event, day)}
                onClick={() => editable && onTogglePastDay(day.date)}
              >
                <span aria-hidden="true">{Number(day.date.slice(-2))}</span>
              </button>
            );
          })}
        </div>
        <p className="habit-progress-live" aria-live="polite">
          {editing
            ? "Recent-day editing is on. You can change only the last 7 days."
            : "Calendar progress is shown without changing your habit."}
        </p>
      </div>
    </section>
  );
}
