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

type HabitFormProps = {
  onAdd: (
    habit: GardenHabitInput,
  ) => HabitActionResult | Promise<HabitActionResult>;
  initialName?: string;
  submitLabel?: string;
  idPrefix?: string;
  onCancel?: () => void;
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
}: HabitFormProps) {
  const [name, setName] = useState(initialName);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [durationType, setDurationType] = useState<"ongoing" | "time_limited">(
    "ongoing",
  );
  const [endDate, setEndDate] = useState(() => getMinimumEndDate("medium"));
  const [plantSpecies, setPlantSpecies] = useState(getDefaultSpecies("easy"));
  const [goalText, setGoalText] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    let result: HabitActionResult;
    try {
      result = await onAdd({
        name,
        difficulty,
        durationType,
        startDate: getTodayString(),
        endDate: durationType === "time_limited" ? endDate : null,
        plantSpecies,
        goalText: difficulty === "hard" ? goalText : null,
      });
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
  const errorId = `${idPrefix}-error`;

  return (
    <form
      className="habit-form"
      onSubmit={handleSubmit}
      onKeyDown={handleFormKeyDown}
      noValidate
    >
      <label htmlFor={nameId}>What tiny habit would you like to grow?</label>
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
      </div>

      {durationType === "time_limited" && (
        <label className="habit-form-control" htmlFor={dateId}>
          Goal end date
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
                ? `Medium goals need at least ${GARDEN_RULES.duration.minimumTimedDays.medium} days.`
                : `Hard goals need at least ${GARDEN_RULES.duration.minimumTimedDays.hard} days.`}
            </span>
          )}
        </label>
      )}

      {difficulty === "hard" && (
        <label className="habit-form-control" htmlFor={goalId}>
          What would reaching this goal mean to you?
          <textarea
            id={goalId}
            value={goalText}
            maxLength={GARDEN_RULES.text.maximumGoalTextLength}
            onChange={(event) => setGoalText(event.target.value)}
            placeholder="A short, kind promise to yourself"
          />
          <span className="form-help">
            {goalText.length}/{GARDEN_RULES.text.maximumGoalTextLength}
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
