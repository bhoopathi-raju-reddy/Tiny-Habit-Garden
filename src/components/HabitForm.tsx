import { useState, type FormEvent, type KeyboardEvent } from "react";
import { GARDEN_RULES } from "../logic/constants";
import {
  addLocalDays,
  getDefaultSpecies,
  getSpeciesForDifficulty,
  isAllowedSpecies,
} from "../logic/gardenLogic";
import { getTodayString } from "../logic/habits";
import type { Difficulty, GardenHabitInput } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import {
  HABIT_CATEGORY_OPTIONS,
  HABIT_COLORS,
  sanitizePlainText,
} from "../habits/personalization";

type HabitFormProps = {
  onAdd: (
    habit: GardenHabitInput,
  ) => HabitActionResult | Promise<HabitActionResult>;
  initialName?: string;
  submitLabel?: string;
  idPrefix?: string;
  onCancel?: () => void;
  savingsExists?: boolean;
  allowSavings?: boolean;
};

function getMinimumTimedDays(difficulty: Difficulty): number {
  if (difficulty === "medium") {
    return GARDEN_RULES.duration.minimumTimedDays.medium;
  }
  if (difficulty === "hard") {
    return GARDEN_RULES.duration.minimumTimedDays.hard;
  }
  return GARDEN_RULES.calendar.inclusiveEndDateOffset;
}

function getMinimumEndDate(difficulty: Difficulty): string {
  const date = addLocalDays(
    getTodayString(),
    getMinimumTimedDays(difficulty) -
      GARDEN_RULES.calendar.inclusiveEndDateOffset,
  );
  return date ?? getTodayString();
}

export default function HabitForm({
  onAdd,
  initialName = "",
  submitLabel = "Add habit",
  idPrefix = "habit",
  onCancel,
  savingsExists = false,
  allowSavings = true,
}: HabitFormProps) {
  const [name, setName] = useState(initialName);
  const [kind, setKind] = useState<"habit" | "savings">("habit");
  const [dailyAmount, setDailyAmount] = useState(
    String(GARDEN_RULES.savings.defaultDailyAmount),
  );
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [durationType, setDurationType] = useState<"ongoing" | "time_limited">(
    "ongoing",
  );
  const [endDate, setEndDate] = useState(() => getMinimumEndDate("medium"));
  const [plantSpecies, setPlantSpecies] = useState(getDefaultSpecies("easy"));
  const [goalText, setGoalText] = useState("");
  const [goalNote, setGoalNote] = useState("");
  const [scheduleType, setScheduleType] = useState<"every-day" | "weekdays" | "weekly-target">("every-day");
  const [weekdaySet, setWeekdaySet] = useState<number[]>([1, 3, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [category, setCategory] = useState("Health");
  const [customCategory, setCustomCategory] = useState("");
  const [color, setColor] = useState<string>(HABIT_COLORS[0]);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("09:00");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(dailyAmount);
    if (
      kind === "savings" &&
      (!Number.isInteger(parsedAmount) ||
        parsedAmount < GARDEN_RULES.savings.minimumDailyAmount ||
        parsedAmount > GARDEN_RULES.savings.maximumDailyAmount)
    ) {
      setError(
        `Choose a whole daily amount from ₹${GARDEN_RULES.savings.minimumDailyAmount} to ₹${GARDEN_RULES.savings.maximumDailyAmount}.`,
      );
      setNotice("");
      return;
    }
    if (
      kind === "habit" &&
      difficulty !== "hard" &&
      scheduleType === "weekdays" &&
      weekdaySet.length === 0
    ) {
      setError("Choose at least one weekday for this habit.");
      setNotice("");
      return;
    }
    if (
      kind === "habit" &&
      difficulty !== "hard" &&
      scheduleType === "weekly-target" &&
      (!Number.isInteger(weeklyTarget) ||
        weeklyTarget < 1 ||
        weeklyTarget > 6)
    ) {
      setError("Choose a weekly target from 1 to 6 times.");
      setNotice("");
      return;
    }

    setBusy(true);
    let result: HabitActionResult;
    try {
      result = await onAdd(
        kind === "savings"
          ? {
              name,
              kind,
              dailyAmount: parsedAmount,
              difficulty: "easy",
              durationType: "ongoing",
              startDate: getTodayString(),
              endDate: null,
              plantSpecies: getDefaultSpecies("easy"),
              goalText: null,
              goalNote: null,
            }
          : {
              name,
              kind,
              difficulty,
              durationType,
              startDate: getTodayString(),
              endDate: durationType === "time_limited" ? endDate : null,
              plantSpecies,
              goalText: difficulty === "hard" ? goalText : null,
              goalNote: difficulty === "hard" ? goalNote : null,
              category: category === "Other"
                ? sanitizePlainText(customCategory, 20) || "Other"
                : category,
              color,
              reminder: {
                enabled: reminderEnabled,
                time: reminderTime,
                days: [],
                quietFrom: null,
                quietUntil: null,
                snoozedUntil: null,
              },
              schedules: [{
                effectiveFrom: getTodayString(),
                type: scheduleType,
                ...(scheduleType === "weekdays" ? { weekdays: weekdaySet } : {}),
                ...(scheduleType === "weekly-target" ? { weeklyTarget } : {}),
              }],
            },
      );
    } catch {
      setError("Your habit couldn't be saved. Please try again.");
      setNotice("");
      setBusy(false);
      return;
    }

    if (result.error) {
      setError(result.error);
      setNotice("");
      setBusy(false);
      return;
    }

    setName("");
    setGoalText("");
    setGoalNote("");
    setError("");
    setNotice(result.warning ?? "A new little habit has been planted.");
    setBusy(false);
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape" && onCancel) {
      event.preventDefault();
      onCancel();
    }
  }

  function changeDifficulty(nextDifficulty: Difficulty) {
    setDifficulty(nextDifficulty);
    setPlantSpecies(getDefaultSpecies(nextDifficulty));
    if (nextDifficulty === "hard") setDurationType("time_limited");
    const minimumEndDate = getMinimumEndDate(nextDifficulty);
    if (!endDate || endDate < minimumEndDate) setEndDate(minimumEndDate);
  }

  const minimumEndDate = getMinimumEndDate(difficulty);
  const species = getSpeciesForDifficulty(difficulty);
  const nameId = `${idPrefix}-name`;
  const difficultyId = `${idPrefix}-difficulty`;
  const durationId = `${idPrefix}-duration`;
  const speciesId = `${idPrefix}-species`;
  const dateId = `${idPrefix}-end-date`;
  const goalId = `${idPrefix}-goal`;
  const goalNoteId = `${idPrefix}-goal-note`;
  const errorId = `${idPrefix}-error`;

  return (
    <form
      className="habit-form"
      onSubmit={handleSubmit}
      onKeyDown={handleFormKeyDown}
      noValidate
    >
      <label className="habit-form-title" htmlFor={nameId}>
        {kind === "savings"
          ? "What would you like to grow?"
          : "What tiny habit would you like to grow?"}
      </label>
      <div className="habit-form-row">
        <input
          id={nameId}
          name="habitName"
          type="text"
          value={name}
          maxLength={GARDEN_RULES.text.maximumHabitNameLength}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
            setNotice("");
          }}
          placeholder="e.g. Read for 10 minutes"
          aria-describedby={error ? errorId : undefined}
        />
        <button className="button button-primary" type="submit" disabled={busy}>
          <span aria-hidden="true">＋</span> {busy ? "Planting…" : submitLabel}
        </button>
      </div>

      <div className="habit-form-options">
        <label htmlFor={`${idPrefix}-kind`}>
          Goal type
          <select
            id={`${idPrefix}-kind`}
            value={kind}
            onChange={(event) => {
              if (event.target.value === "habit") {
                setKind("habit");
              } else if (event.target.value === "savings" && !savingsExists) {
                setKind("savings");
                setDifficulty("easy");
                setDurationType("ongoing");
                setPlantSpecies(getDefaultSpecies("easy"));
                setGoalText("");
                setGoalNote("");
              }
              setError("");
              setNotice("");
            }}
          >
            <option value="habit">Growing habit</option>
            {allowSavings && (
              <option value="savings" disabled={savingsExists}>
                {savingsExists
                  ? "Savings goal (already planted)"
                  : "Savings goal"}
              </option>
            )}
          </select>
        </label>

        {kind === "savings" ? (
          <label
            className="habit-form-control savings-amount-control"
            htmlFor={`${idPrefix}-daily-amount`}
          >
            Daily amount to save
            <span className="savings-amount-input">
              <span aria-hidden="true">₹</span>
              <input
                id={`${idPrefix}-daily-amount`}
                type="number"
                min={GARDEN_RULES.savings.minimumDailyAmount}
                max={GARDEN_RULES.savings.maximumDailyAmount}
                step="1"
                value={dailyAmount}
                onChange={(event) => {
                  setDailyAmount(event.target.value);
                  setError("");
                }}
              />
            </span>
          </label>
        ) : (
          <>
        <label htmlFor={difficultyId}>
          Difficulty
          <select
            id={difficultyId}
            value={difficulty}
            onChange={(event) => {
              const nextDifficulty = event.target.value;
              if (
                nextDifficulty === "easy" ||
                nextDifficulty === "medium" ||
                nextDifficulty === "hard"
              ) {
                changeDifficulty(nextDifficulty);
              }
            }}
          >
            <option value="easy">Easy — a gentle start</option>
            <option value="medium">Medium — steady growth</option>
            <option value="hard">Hard — a focused goal</option>
          </select>
        </label>

        {difficulty !== "hard" && (
          <label htmlFor={durationId}>
            Plan
            <select
              id={durationId}
              value={durationType}
              onChange={(event) => {
                const nextDuration = event.target.value;
                if (
                  nextDuration === "ongoing" ||
                  nextDuration === "time_limited"
                ) {
                  setDurationType(nextDuration);
                }
              }}
            >
              <option value="ongoing">Ongoing habit</option>
              <option value="time_limited">Time-limited goal</option>
            </select>
          </label>
        )}

        {difficulty !== "hard" && kind === "habit" && (
          <fieldset className="habit-form-schedule">
            <legend>Schedule</legend>
            <div className="habit-form-schedule-options">
              <label>
                <input
                  type="radio"
                  name={`${idPrefix}-schedule`}
                  checked={scheduleType === "every-day"}
                  onChange={() => setScheduleType("every-day")}
                />
                Every day
              </label>
              <label>
                <input
                  type="radio"
                  name={`${idPrefix}-schedule`}
                  checked={scheduleType === "weekdays"}
                  onChange={() => setScheduleType("weekdays")}
                />
                Selected weekdays
              </label>
              <label>
                <input
                  type="radio"
                  name={`${idPrefix}-schedule`}
                  checked={scheduleType === "weekly-target"}
                  onChange={() => setScheduleType("weekly-target")}
                />
                Weekly target
              </label>
            </div>
            {scheduleType === "weekdays" && (
              <div className="habit-form-weekdays" aria-label="Scheduled weekdays">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, weekday) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={weekdaySet.includes(weekday)}
                    onClick={() =>
                      setWeekdaySet((current) =>
                        current.includes(weekday)
                          ? current.filter((item) => item !== weekday)
                          : [...current, weekday].sort(),
                      )
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {scheduleType === "weekly-target" && (
              <label className="habit-form-weekly-target">
                Times per week
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={weeklyTarget}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (Number.isInteger(next) && next >= 1 && next <= 6) {
                      setWeeklyTarget(next);
                    }
                  }}
                />
              </label>
            )}
            <p className="habit-form-schedule-summary" aria-live="polite">
              {scheduleType === "every-day"
                ? "Every day"
                : scheduleType === "weekly-target"
                  ? `${weeklyTarget} times a week`
                  : weekdaySet.length
                    ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
                        .filter((_, weekday) => weekdaySet.includes(weekday))
                        .join(", ")
                    : "Choose at least one weekday"}
            </p>
          </fieldset>
        )}

        {kind === "habit" && (
          <fieldset className="habit-form-personalization">
            <legend>Personal touches</legend>
            <label>
              Category
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                {HABIT_CATEGORY_OPTIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
                <option value="Other">Other / custom</option>
              </select>
            </label>
            {category === "Other" && (
              <label>
                Custom category
                <input
                  value={customCategory}
                  maxLength={20}
                  onChange={(event) => setCustomCategory(event.target.value)}
                />
              </label>
            )}
            <fieldset className="habit-form-colors" aria-label="Color tag">
              <legend>Color tag</legend>
              {HABIT_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="habit-color-button"
                  aria-label={`Use color ${option}`}
                  aria-pressed={color === option}
                  style={{ backgroundColor: option }}
                  onClick={() => setColor(option)}
                />
              ))}
            </fieldset>
            <label>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={async (event) => {
                  const enabled = event.target.checked;
                  if (enabled) {
                    setNotice("Reminders work only while Tiny Habit Garden is open in this browser tab. Browser notifications are optional; account/cloud reminder sync is coming soon.");
                    if ("Notification" in window) {
                      try {
                        await Notification.requestPermission();
                      } catch {
                        setNotice("Browser notifications are unavailable. A soft in-app reminder will be used.");
                      }
                    } else {
                      setNotice("Browser notifications are unavailable. A soft in-app reminder will be used.");
                    }
                  }
                  setReminderEnabled(enabled);
                }}
              />
              Gentle reminder
            </label>
            {reminderEnabled && (
              <label>
                Reminder time
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(event) => setReminderTime(event.target.value)}
                />
              </label>
            )}
          </fieldset>
        )}

        <div className="habit-form-plant-picker">
          <label htmlFor={speciesId}>
            Plant
            <select
              id={speciesId}
              value={plantSpecies}
              onChange={(event) => {
                if (isAllowedSpecies(difficulty, event.target.value)) {
                  setPlantSpecies(event.target.value);
                }
              }}
            >
              {species.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="text-button habit-surprise-button"
            type="button"
            onClick={() => {
              const choices = species.filter(
                (item) => item.id !== plantSpecies,
              );
              const choice =
                choices[Math.floor(Math.random() * choices.length)] ??
                species[0];
              if (!choice) return;
              setPlantSpecies(choice.id);
              setNotice(`A surprise ${choice.name} is ready to grow.`);
              setError("");
            }}
          >
            Surprise me
          </button>
        </div>
          </>
        )}
      </div>

      {kind === "habit" && durationType === "time_limited" && (
        <label className="habit-form-control" htmlFor={dateId}>
          Deadline
          <input
            id={dateId}
            type="date"
            value={endDate}
            min={minimumEndDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
          {difficulty !== "easy" && (
            <span className="form-help">
              {difficulty === "medium"
                ? `Medium goals need at least ${GARDEN_RULES.duration.minimumTimedDays.medium} days, counting today.`
                : `Hard goals need at least ${GARDEN_RULES.duration.minimumTimedDays.hard} days, counting today.`}
            </span>
          )}
        </label>
      )}

      {kind === "habit" && difficulty === "hard" && (
        <label className="habit-form-control" htmlFor={goalId}>
          Your goal (required)
          <input
            id={goalId}
            type="text"
            value={goalText}
            maxLength={GARDEN_RULES.text.maximumGoalTextLength}
            required
            onChange={(event) => setGoalText(event.target.value)}
            placeholder="e.g. Build a steady reading habit"
          />
          <span className="form-help">
            {goalText.length}/{GARDEN_RULES.text.maximumGoalTextLength}
          </span>
        </label>
      )}

      {kind === "habit" && difficulty === "hard" && (
        <label className="habit-form-control" htmlFor={goalNoteId}>
          Goal note{" "}
          {GARDEN_RULES.goals.goalNoteRequired ? "(required)" : "(optional)"}
          <textarea
            id={goalNoteId}
            value={goalNote}
            maxLength={GARDEN_RULES.text.maximumGoalNoteLength}
            required={GARDEN_RULES.goals.goalNoteRequired}
            onChange={(event) => setGoalNote(event.target.value)}
            placeholder="Add a little context or a kind reminder to yourself"
          />
          <span className="form-help">
            {goalNote.length}/{GARDEN_RULES.text.maximumGoalNoteLength}
          </span>
        </label>
      )}

      {onCancel && (
        <button
          className="text-button habit-form-cancel"
          type="button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
      {error && (
        <p
          className="form-message form-message-error"
          id={errorId}
          role="alert"
        >
          {error}
        </p>
      )}
      {!error && notice && (
        <p className="form-message" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
