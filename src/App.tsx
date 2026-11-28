import { useState } from "react";
import EmptyState from "./components/EmptyState";
import Garden from "./components/Garden";
import HabitCard from "./components/HabitCard";
import HabitForm from "./components/HabitForm";
import Header from "./components/Header";
import WeeklySummary from "./components/WeeklySummary";
import { calculateStreak, isCompletedOn } from "./logic/habits";
import { useHabits } from "./hooks/useHabits";
import { useToday } from "./hooks/useToday";

export default function App() {
  const [announcement, setAnnouncement] = useState("");
  const today = useToday();
  const {
    habits,
    growthTotals,
    storageIssue,
    addHabit,
    renameHabit,
    deleteHabit,
    toggleToday,
    loadExamples,
  } = useHabits();

  function handleDelete(id: string, name: string) {
    const confirmed = window.confirm(
      `Remove “${name}” from your garden? Its check-in history will be removed too.`,
    );
    if (confirmed) deleteHabit(id);
  }

  function focusHabitInput() {
    document.getElementById("habit-name")?.focus();
  }

  return (
    <div className="app-shell">
      <Header today={today} />
      {storageIssue && (
        <p className="storage-note" role="status">
          {storageIssue.message}
        </p>
      )}
      {habits.length === 0 ? (
        <main className="empty-layout">
          <EmptyState
            onPlantFirstHabit={focusHabitInput}
            onTryExamples={loadExamples}
          />
          <HabitForm onAdd={addHabit} />
        </main>
      ) : (
        <main>
          <div className="overview-grid">
            <Garden habits={habits} growthTotals={growthTotals} today={today} />
            <WeeklySummary habits={habits} today={today} />
          </div>
          <div className="habit-section-heading">
            <div>
              <h2>Your tiny habits</h2>
              <p>Every check-in is a little bit of care.</p>
            </div>
            <HabitForm onAdd={addHabit} />
          </div>
          <section className="habit-grid" aria-label="Your habits">
            {habits.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                growthTotal={growthTotals[habit.id] ?? 0}
                today={today}
                streak={calculateStreak(habit, today)}
                onToggleToday={() => {
                  const completing = !isCompletedOn(habit, today);
                  toggleToday(habit.id);
                  setAnnouncement(
                    completing
                      ? `${habit.name} completed for today. Lovely work.`
                      : `${habit.name} marked as not done today.`,
                  );
                }}
                onRename={(name) => renameHabit(habit.id, name)}
                onDelete={() => handleDelete(habit.id, habit.name)}
              />
            ))}
          </section>
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </p>
        </main>
      )}
    </div>
  );
}
