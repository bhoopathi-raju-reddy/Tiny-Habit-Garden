import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  GARDEN_RULES,
  PLANT_SPECIES,
} from "../logic/constants";
import {
  evaluateHabitStatus,
  getGrowthStage,
  getNextMilestone,
  getPlantOrnaments,
  getProgress,
} from "../logic/gardenLogic";
import {
  getWeeklySummary,
  isCompletedOn,
  isPlantResting,
} from "../logic/habits";
import type {
  GardenHabit,
  GardenHabitInput,
  GoalOutcome,
  GrowthStage,
} from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import HabitForm from "./HabitForm";
import Plant from "./Plant";
import SavingsRose from "./SavingsRose";
import HabitProgressView from "./HabitProgressView";
import {
  getHabitTodayStatus,
  getWeeklyProgress,
  getScheduleAt,
} from "../habits/schedule";

type HabitCardProps = {
  habit: GardenHabit;
  today: string;
  streak: number;
  onToggleToday: () => void | Promise<void>;
  onRename: (
    name: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onDelete: () => void | Promise<void>;
  onSetGoalOutcome: (
    outcome: Exclude<GoalOutcome, "pending">,
    note: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onReplant: (
    input: GardenHabitInput,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onPause: () => HabitActionResult | Promise<HabitActionResult>;
  onResume: () => HabitActionResult | Promise<HabitActionResult>;
  onTogglePastDay: (date: string) => void | Promise<void>;
};

function formatWeekday(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    new Date(year, month - 1, day),
  );
}

const STAGE_ORDER: Record<GrowthStage, number> = {
  Seed: 0,
  Sprout: 1,
  Leafy: 2,
  "Leafy plant": 2,
  "Young plant": 2,
  Sapling: 2,
  Shrub: 3,
  "Small tree": 3,
  "Young tree": 3,
  Bloom: 4,
  "Growing tree": 4,
  "Big tree": 4,
};

export default function HabitCard({
  habit,
  today,
  streak,
  onToggleToday,
  onRename,
  onDelete,
  onSetGoalOutcome,
  onReplant,
  onPause,
  onResume,
  onTogglePastDay,
}: HabitCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(habit.name);
  const [editError, setEditError] = useState("");
  const [editNotice, setEditNotice] = useState("");
  const [stageAnnouncement, setStageAnnouncement] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const [growing, setGrowing] = useState(false);
  const [reflectionNote, setReflectionNote] = useState(
    habit.goalOutcomeNote ?? "",
  );
  const [reflectionError, setReflectionError] = useState("");
  const [reflectionBusy, setReflectionBusy] = useState(false);
  const [replanting, setReplanting] = useState(false);
  const celebrationTimer = useRef<number | null>(null);
  const growthTimer = useRef<number | null>(null);
  const completedToday = isCompletedOn(habit, today);
  const lifecycle = evaluateHabitStatus(habit, today);
  const todayStatus = getHabitTodayStatus(habit, today);
  const schedule = getScheduleAt(habit, today);
  const weeklyProgress = schedule.type === "weekly-target"
    ? getWeeklyProgress(habit, today)
    : null;
  const health = lifecycle.health;
  const progress = getProgress(habit, today);
  const plantSpecies = PLANT_SPECIES.find(
    (species) => species.id === habit.plantSpecies,
  );
  const canCheckIn =
    lifecycle.status === "active" && !lifecycle.needsReflection;
  const stage = getGrowthStage(habit, today);
  const previousStage = useRef(stage);
  const week = getWeeklySummary([habit], today).days;
  const resting = isPlantResting(habit, today);
  const ornaments = getPlantOrnaments(
    habit.id,
    today,
    habit.plantSpecies,
    stage,
    health,
  );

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

    if (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setGrowing(false);
      setStageAnnouncement(`${habit.name} reached ${stage}.`);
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

  async function handleToggleToday() {
    const completing = !completedToday;
    await onToggleToday();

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

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let result: HabitActionResult;
    try {
      result = await onRename(draft);
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : "That name couldn't be saved. Please try again.",
      );
      setEditNotice("");
      return;
    }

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

  async function saveGoalOutcome(
    outcome: Exclude<GoalOutcome, "pending">,
  ): Promise<void> {
    setReflectionBusy(true);
    setReflectionError("");
    try {
      const result = await onSetGoalOutcome(outcome, reflectionNote);
      if (result.error) setReflectionError(result.error);
    } catch (error) {
      setReflectionError(
        error instanceof Error
          ? error.message
          : "Your reflection couldn't be saved. Please try again.",
      );
    } finally {
      setReflectionBusy(false);
    }
  }

  async function handleReplant(
    input: GardenHabitInput,
  ): Promise<HabitActionResult> {
    const result = await onReplant(input);
    if (!result.error) {
      setReplanting(false);
      setEditNotice(
        result.warning ?? "A fresh little plant has joined your garden.",
      );
    }
    return result;
  }

  return (
    <article
      className={`habit-card${celebrating ? " is-celebrating" : ""}`}
      data-health={health}
      data-kind={habit.kind}
    >
      <h3 className="sr-only">{habit.name}</h3>
      <p className="sr-only" aria-live="polite">
        {stageAnnouncement}
      </p>
      <div className="task-row">
        <label className={`task-row-check${completedToday ? " is-done" : ""}`}>
          <input
            type="checkbox"
            checked={completedToday}
            disabled={!canCheckIn}
            aria-label={
              completedToday
                ? `Undo today's check-in for ${habit.name}`
                : `Mark done today for ${habit.name}`
            }
            onChange={() => void handleToggleToday()}
          />
          <span
            className="checkbox-mark"
            aria-hidden="true"
            data-tooltip={
              completedToday
                ? `Undo today's check-in`
                : `Mark done today`
            }
          >
            {completedToday ? "✓" : ""}
          </span>
          <span className="task-row-check-label">
            {weeklyProgress
              ? `${weeklyProgress.completed} of ${weeklyProgress.target} this week`
              : todayStatus === "done"
                ? "Done"
                : todayStatus === "paused"
                  ? "Resting (paused)"
                  : todayStatus === "not-scheduled"
                    ? "Not scheduled today"
                    : "Due today"}
          </span>
        </label>
        <button
          className="task-row-expand"
          type="button"
          aria-expanded={expanded}
          aria-controls={`habit-details-${habit.id}`}
          onClick={() => setExpanded((current) => !current)}
        >
          <span className="task-row-name" title={habit.name}>
            {habit.name}
          </span>
          <span className={`task-row-plant${growing ? " is-growing" : ""}`}>
            {habit.kind === "savings" ? (
              <SavingsRose habit={habit} today={today} compact />
            ) : (
              <Plant
                stage={stage}
                species={habit.plantSpecies}
                health={health}
                resting={resting}
                ornaments={ornaments}
              />
            )}
          </span>
          <span className="task-row-health-status">
            {habit.kind !== "savings" && (
              <span
                className={`task-row-health health-dot-${health}`}
                aria-hidden="true"
              />
            )}
            <span className="task-row-health-word">
              {habit.kind === "savings"
                ? "Savings"
                : `${health.charAt(0).toUpperCase()}${health.slice(1)}`}
            </span>
          </span>
          <span
            className="task-row-streak"
            title={
              streak > 0
                ? `${streak} ${streak === 1 ? "day" : "days"} in a row`
                : "Ready when you are — no hurry."
            }
          >
            {streak > 0
              ? `${streak} ${streak === 1 ? "day" : "days"}`
              : ""}
          </span>
          <span className="task-row-chevron" aria-hidden="true">
            {expanded ? "⌃" : "⌄"}
          </span>
        </button>
      </div>

      {expanded && (
        <div
          className="task-row-details"
          id={`habit-details-${habit.id}`}
          aria-label={`${habit.name} details`}
        >
          <div className="task-row-tags">
            {habit.kind === "savings" ? (
              <span className="habit-tag">Savings goal · ongoing</span>
            ) : (
              <>
                <span className={`habit-tag difficulty-${habit.difficulty}`}>
                  {habit.difficulty} ·{" "}
                  {habit.durationType === "ongoing"
                    ? "ongoing"
                    : "time-limited"}
                </span>
                {plantSpecies && (
                  <span className="habit-tag">{plantSpecies.name}</span>
                )}
                <span className="habit-tag">{stage}</span>
              </>
            )}
            {lifecycle.status !== "active" && (
              <span className="habit-tag habit-status-tag">
                {lifecycle.status === "withered" ? "Resting" : "Complete"}
              </span>
            )}
          </div>
          {habit.kind === "savings" && (
            <SavingsRose habit={habit} today={today} />
          )}
          {editNotice && (
            <p className="task-row-feedback" role="status">
              {editNotice}
            </p>
          )}

          {progress.totalDays !== null && (
            <div className="task-progress-line">
              <span>
                {progress.completedDays} of {progress.totalDays} days
              </span>
              <progress
                value={progress.progressPercent ?? 0}
                max={GARDEN_RULES.calendar.percentageScale}
                aria-label={`${habit.name} goal progress`}
              />
              <span>
                {Math.round(progress.progressPercent ?? 0)}%
                {lifecycle.status === "active" && progress.daysLeft !== null
                  ? ` · ${progress.daysLeft} left`
                  : ""}
              </span>
            </div>
          )}

          {habit.goalText && (
            <p className="habit-goal-text">
              <strong>Your goal:</strong> {habit.goalText}
            </p>
          )}
          {habit.goalNote && (
            <p className="habit-goal-note">
              <strong>Goal note:</strong> {habit.goalNote}
            </p>
          )}
          {habit.kind === "habit" && (
            todayStatus === "paused" ? (
              <button
                type="button"
                className="text-button"
                onClick={() => void onResume()}
              >
                Resume habit
              </button>
            ) : (
              <button
                type="button"
                className="text-button"
                onClick={() => void onPause()}
              >
                Pause until I resume
              </button>
            )
          )}

          <p className="habit-milestone">{getNextMilestone(habit, today)}</p>

          <HabitProgressView
            habit={habit}
            today={today}
            onTogglePastDay={onTogglePastDay}
          />

          {lifecycle.needsReflection && (
            <section
              className="goal-reflection"
              aria-labelledby={`reflection-${habit.id}`}
            >
              <h4 id={`reflection-${habit.id}`}>A moment to reflect</h4>
              <p>
                Your goal window has passed. How did it go? Every step can teach
                you something useful.
              </p>
              <label htmlFor={`reflection-note-${habit.id}`}>
                Optional note
                <textarea
                  id={`reflection-note-${habit.id}`}
                  value={reflectionNote}
                  maxLength={GARDEN_RULES.text.maximumJournalNoteLength}
                  onChange={(event) => {
                    setReflectionNote(event.target.value);
                    setReflectionError("");
                  }}
                />
              </label>
              <span className="form-help">
                {reflectionNote.length}/
                {GARDEN_RULES.text.maximumJournalNoteLength}
              </span>
              <div className="reflection-actions">
                <button
                  className="button button-primary"
                  type="button"
                  disabled={reflectionBusy}
                  onClick={() => void saveGoalOutcome("reached")}
                >
                  I reached my goal
                </button>
                <button
                  className="button button-soft"
                  type="button"
                  disabled={reflectionBusy}
                  onClick={() => void saveGoalOutcome("not_reached")}
                >
                  I’m still working toward it
                </button>
              </div>
              {reflectionError && (
                <p className="form-message form-message-error" role="alert">
                  {reflectionError}
                </p>
              )}
            </section>
          )}

          {lifecycle.status === "withered" && (
            <div className="replant-prompt">
              <p>
                This plant’s growing season has ended. Its story stays here, and
                a fresh start is always possible.
              </p>
              {!replanting && (
                <button
                  className="button button-soft"
                  type="button"
                  onClick={() => setReplanting(true)}
                >
                  Replant this habit
                </button>
              )}
              {replanting && (
                <HabitForm
                  idPrefix={`replant-${habit.id}`}
                  initialName={habit.name}
                  submitLabel="Plant again"
                  onCancel={() => setReplanting(false)}
                  allowSavings={false}
                  onAdd={handleReplant}
                />
              )}
            </div>
          )}

          {lifecycle.status === "completed" && (
            <p className="completed-note">
              {habit.goalOutcome === "reached"
                ? "Your goal is complete. Take a moment to enjoy how far you’ve grown."
                : "This growing season is complete. Your plant’s progress is here to celebrate."}
            </p>
          )}
          {habit.goalOutcomeNote && (
            <p className="habit-reflection-note">
              <strong>Your reflection:</strong> {habit.goalOutcomeNote}
            </p>
          )}

          <div className="history-heading">
            <span>Last 7 days</span>
          </div>
          <ul
            className="week-history"
            aria-label={`${habit.name} weekly history`}
          >
            {week.map(({ date, completionCount }) => {
              const done = completionCount > 0;
              return (
                <li className="history-day" key={date}>
                  <span>{formatWeekday(date)}</span>
                  <span
                    className={`history-dot${done ? " is-complete" : ""}`}
                    aria-hidden="true"
                  />
                  <span className="sr-only">
                    {date}: {done ? "completed" : "not completed"}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="task-row-actions">
            {editing ? (
              <form className="rename-form" onSubmit={handleSave}>
                <label className="sr-only" htmlFor={`rename-${habit.id}`}>
                  Rename {habit.name}
                </label>
                <input
                  id={`rename-${habit.id}`}
                  autoFocus
                  value={draft}
                  maxLength={GARDEN_RULES.text.maximumHabitNameLength}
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
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setDraft(habit.name);
                  setEditNotice("");
                  setEditing(true);
                }}
              >
                Rename
              </button>
            )}
            <button
              className="text-button task-remove-button"
              type="button"
              onClick={() => void onDelete()}
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
