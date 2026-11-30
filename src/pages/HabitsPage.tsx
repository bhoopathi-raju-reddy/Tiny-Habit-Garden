import type { GardenHabit } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import ExpandedHabitTable from "../components/ExpandedHabitTable";

type HabitsPageProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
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

export default function HabitsPage({
  habits,
  growthTotals,
  today,
  onToggleToday,
  onRename,
  onDelete,
  onPlantFirstHabit,
  onTryExamples,
}: HabitsPageProps) {
  return (
    <main className="full-page full-habits-page" id="page-content" tabIndex={-1}>
      <header className="full-page-heading">
        <p className="eyebrow">Small steps, gathered here</p>
        <h1 id="page-title" tabIndex={-1}>
          Your habits
        </h1>
        <p>Check in, see what is next, and tend each habit in its own time.</p>
      </header>
      <section className="full-habits-table" aria-label="All active habits">
        <ExpandedHabitTable
          habits={habits}
          growthTotals={growthTotals}
          today={today}
          onToggleToday={onToggleToday}
          onRename={onRename}
          onDelete={onDelete}
          onPlantFirstHabit={onPlantFirstHabit}
          onTryExamples={onTryExamples}
        />
      </section>
    </main>
  );
}
