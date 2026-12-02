import { useState, type FormEvent } from "react";
import { GARDEN_RULES } from "../logic/constants";
import {
  getGrowthStage,
  getHealthState,
  getNextMilestone,
} from "../logic/gardenLogic";
import { calculateStreak, isCompletedOn } from "../logic/habits";
import type { Difficulty, GardenHabit, PlantHealth } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import EmptyState from "./EmptyState";
import Plant from "./Plant";
import SavingsRose from "./SavingsRose";

type DifficultyFilter = Difficulty | "all" | "savings";

type ExpandedHabitTableProps = {
  habits: GardenHabit[];
  today: string;
  onToggleToday: (habitId: string) => void | Promise<void>;
  onRename: (
    habitId: string,
    name: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onDelete: (habitId: string, name: string) => void | Promise<void>;
  onPlantFirstHabit: () => void;
  onTryExamples: () => void;
};

function formatDifficulty(difficulty: Difficulty): string {
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

function formatStreak(streak: number): string {
  return `${streak} ${streak === 1 ? "day" : "days"}`;
}

function formatHealth(health: PlantHealth): string {
  return health.charAt(0).toUpperCase() + health.slice(1);
}

export function filterHabits(
  habits: GardenHabit[],
  filter: DifficultyFilter,
): GardenHabit[] {
  if (filter === "all") return habits;
  if (filter === "savings") {
    return habits.filter((habit) => habit.kind === "savings");
  }
  return habits.filter(
    (habit) => habit.kind === "habit" && habit.difficulty === filter,
  );
}

export function filterHabitsByCategory(
  habits: GardenHabit[],
  category: string,
): GardenHabit[] {
  if (category === "all") return habits;
  return habits.filter(
    (habit) => (habit.category ?? "Other") === category,
  );
}

export default function ExpandedHabitTable({
  habits,
  today,
  onToggleToday,
  onRename,
  onDelete,
  onPlantFirstHabit,
  onTryExamples,
}: ExpandedHabitTableProps) {
  const [filter, setFilter] = useState<DifficultyFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [error, setError] = useState("");
  const difficultyFiltered = filterHabits(habits, filter);
  const categoryNames = [...new Set(habits.map((habit) => habit.category ?? "Other"))].sort();
  const filteredHabits = filterHabitsByCategory(
    difficultyFiltered,
    categoryFilter,
  );

  function startRename(habit: GardenHabit) {
    setEditingHabitId(habit.id);
    setDraftName(habit.name);
    setError("");
  }

  async function saveRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingHabitId) return;
    let result: HabitActionResult;
    try {
      result = await onRename(editingHabitId, draftName);
    } catch (renameError) {
      setError(
        renameError instanceof Error
          ? renameError.message
          : "That name couldn't be saved. Please try again.",
      );
      return;
    }
    if (result.error) {
      setError(result.error);
      return;
    }
    setEditingHabitId(null);
    setError(result.warning ?? "");
  }

  function renderTable() {
    if (filteredHabits.length === 0 && habits.length > 0) {
      return (
        <section className="habit-table-empty-result" role="status">
          <p>No habits match this filter</p>
          <button
            className="button button-soft"
            type="button"
            onClick={() => {
              setFilter("all");
              setCategoryFilter("all");
            }}
          >
            Clear filter
          </button>
        </section>
      );
    }

    return (
      <div className="habit-table-scroll">
        <table className="habit-table">
          <caption className="sr-only">Full garden task list</caption>
          <thead>
            <tr>
              <th scope="col">Plant</th>
              <th scope="col">Name</th>
              <th scope="col">Difficulty</th>
              <th scope="col">Streak</th>
              <th scope="col">Health</th>
              <th scope="col">Next milestone</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredHabits.map((habit) => {
              const stage = getGrowthStage(habit, today);
              const health = getHealthState(habit, today);
              const milestone = getNextMilestone(habit, today);
              const isEditing = editingHabitId === habit.id;

              return (
                <tr key={habit.id}>
                  <td data-label="Plant">
                    {habit.kind === "savings" ? (
                      <SavingsRose habit={habit} today={today} compact />
                    ) : (
                      <Plant
                        stage={stage}
                        species={habit.plantSpecies}
                        health={health}
                      />
                    )}
                  </td>
                  <th
                    scope="row"
                    className="habit-table-name"
                    data-label="Name"
                  >
                    {isEditing ? (
                      <form
                        className="habit-table-rename"
                        onSubmit={(event) => void saveRename(event)}
                      >
                        <label className="sr-only" htmlFor={`rename-${habit.id}`}>
                          Rename {habit.name}
                        </label>
                        <label className="habit-table-filter">
                          Category
                          <select
                            value={categoryFilter}
                            onChange={(event) => setCategoryFilter(event.target.value)}
                          >
                            <option value="all">All categories</option>
                            {categoryNames.map((category) => (
                              <option key={category} value={category}>{category}</option>
                            ))}
                          </select>
                        </label>
                        {(filter !== "all" || categoryFilter !== "all") && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => {
                              setFilter("all");
                              setCategoryFilter("all");
                            }}
                          >
                            Clear filters
                          </button>
                        )}
                        <input
                          id={`rename-${habit.id}`}
                          value={draftName}
                          maxLength={GARDEN_RULES.text.maximumHabitNameLength}
                          onChange={(event) => setDraftName(event.target.value)}
                        />
                        <button className="button button-primary" type="submit">
                          Save
                        </button>
                        <button
                          className="button button-soft"
                          type="button"
                          onClick={() => {
                            setEditingHabitId(null);
                            setError("");
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <span title={habit.name}>{habit.name}</span>
                    )}
                    {isEditing && error && (
                      <span className="form-message-error" role="alert">
                        {error}
                      </span>
                    )}
                    {!isEditing && error && (
                      <span className="sr-only" role="status">
                        {error}
                      </span>
                    )}
                  </th>
                  <td data-label="Difficulty">
                    {habit.kind === "savings"
                      ? "Savings"
                      : formatDifficulty(habit.difficulty)}
                  </td>
                  <td data-label="Streak">
                    {formatStreak(calculateStreak(habit, today))}
                  </td>
                  <td data-label="Health">
                    {habit.kind === "savings" ? (
                      "Not applicable"
                    ) : (
                      <>
                        <span
                          className={`health-dot health-dot-${health}`}
                          aria-hidden="true"
                        />
                        <span>{formatHealth(health)}</span>
                      </>
                    )}
                  </td>
                  <td className="habit-table-milestone" data-label="Next step">
                    {milestone}
                  </td>
                  <td data-label="Actions">
                    <div className="habit-table-actions">
                      <label className="habit-table-check">
                        <input
                          type="checkbox"
                          checked={isCompletedOn(habit, today)}
                          onChange={() => void onToggleToday(habit.id)}
                        />
                        {habit.kind === "savings"
                          ? `I saved ₹${habit.dailyAmount} today`
                          : "Done today"}
                      </label>
                      {!isEditing && (
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => startRename(habit)}
                        >
                          Rename
                        </button>
                      )}
                      <button
                        className="text-button habit-remove-button"
                        type="button"
                        onClick={() => void onDelete(habit.id, habit.name)}
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="habit-table-wrap">
      {habits.length === 0 ? (
        <EmptyState
          onPlantFirstHabit={onPlantFirstHabit}
          onTryExamples={onTryExamples}
        />
      ) : (
        <>
          <div className="habit-table-toolbar">
            <p>Every plant, in one tidy list.</p>
            <label className="habit-table-filter">
              Difficulty
              <select
                value={filter}
                onChange={(event) => {
                  const nextFilter = event.target.value;
                  if (
                    nextFilter === "all" ||
                    nextFilter === "easy" ||
                    nextFilter === "medium" ||
                    nextFilter === "hard" ||
                    nextFilter === "savings"
                  ) {
                    setFilter(nextFilter);
                  }
                }}
              >
                <option value="all">All difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="savings">Savings</option>
              </select>
            </label>
          </div>
          {renderTable()}
        </>
      )}
    </div>
  );
}
