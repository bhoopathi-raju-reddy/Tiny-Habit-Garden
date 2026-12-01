import type { GardenHabit } from "../logic/types";
import type { TimeOfDaySlot } from "../logic/gardenLogic";
import type { HabitActionResult } from "../hooks/useHabits";
import Garden from "../components/Garden";

type GardenPageProps = {
  habits: GardenHabit[];
  today: string;
  timeOfDay: TimeOfDaySlot;
  storageOwnerId?: string | null;
  onPlantFirstHabit: () => void;
  onToggleToday: (habitId: string) => void | Promise<void>;
  onArchive: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onRestore: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
};

export default function GardenPage({
  habits,
  today,
  timeOfDay,
  storageOwnerId = null,
  onPlantFirstHabit,
  onToggleToday,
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
          today={today}
          timeOfDay={timeOfDay}
          storageOwnerId={storageOwnerId}
          onPlantFirstHabit={onPlantFirstHabit}
          onToggleToday={onToggleToday}
          panelTitle="Garden scene"
          allowMapView
          fullScreen
          onArchive={onArchive}
          onRestore={onRestore}
        />
      </div>
    </main>
  );
}
