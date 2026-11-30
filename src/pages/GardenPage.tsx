import type { GardenHabit } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import Garden from "../components/Garden";

type GardenPageProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  today: string;
  onPlantFirstHabit: () => void;
  onArchive: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onRestore: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
};

export default function GardenPage({
  habits,
  growthTotals,
  today,
  onPlantFirstHabit,
  onArchive,
  onRestore,
}: GardenPageProps) {
  return (
    <main className="full-page full-garden-page" id="page-content" tabIndex={-1}>
      <header className="full-page-heading">
        <p className="eyebrow">A little green space</p>
        <h1 id="page-title" tabIndex={-1}>
          Your garden
        </h1>
        <p>Every plant has room to grow at its own pace.</p>
      </header>
      <div className="full-page-garden">
        <Garden
          habits={habits}
          growthTotals={growthTotals}
          today={today}
          onPlantFirstHabit={onPlantFirstHabit}
          panelTitle="Garden scene"
          fullScreen
          onArchive={onArchive}
          onRestore={onRestore}
        />
      </div>
    </main>
  );
}
