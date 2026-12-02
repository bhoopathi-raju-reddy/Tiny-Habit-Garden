import type { GardenHabit } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import ExpandedHabitTable from "../components/ExpandedHabitTable";
import { useState } from "react";
import {
  createBackupDocument,
  exportHistoryCsv,
  parseBackupText,
  verifyBackupChecksum,
} from "../backup/exportRestore";

type HabitsPageProps = {
  habits: GardenHabit[];
  exportHabits?: GardenHabit[];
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
  exportHabits,
  today,
  onToggleToday,
  onRename,
  onDelete,
  onPlantFirstHabit,
  onTryExamples,
}: HabitsPageProps) {
  const [restorePreview, setRestorePreview] = useState<string>("");
  const [backupMessage, setBackupMessage] = useState("");

  function downloadText(filename: string, text: string, type: string) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function exportJson() {
    const decorations: unknown[] = [];
    try {
      const raw = window.localStorage.getItem("tiny-habit-garden:decorations:v1:guest");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.pieces)) decorations.push(...parsed.pieces);
      }
    } catch {
      setBackupMessage("Decorations could not be read, but habit data can still be exported.");
    }
    const document = await createBackupDocument({
      habits: exportHabits ?? habits,
      growthTotals: Object.fromEntries((exportHabits ?? habits).map((habit) => [habit.id, habit.growthTotal])),
      decorations,
      settings: { weekStartsOn: "monday" },
    });
    downloadText(
      `tiny-habit-garden-backup-${today}.json`,
      JSON.stringify(document, null, 2),
      "application/json",
    );
  }

  function exportCsv() {
    downloadText(
      `tiny-habit-garden-history-${today}.csv`,
      exportHistoryCsv(exportHabits ?? habits, today),
      "text/csv",
    );
  }

  async function inspectRestore(file: File) {
    setBackupMessage("");
    if (file.size > 5 * 1024 * 1024) {
      setBackupMessage("That file is larger than 5 MB and was not changed.");
      return;
    }
    try {
      const document = parseBackupText(await file.text());
      const validChecksum = await verifyBackupChecksum(document);
      if (!validChecksum) {
        setBackupMessage("The checksum does not match. Restore was stopped.");
        return;
      }
      setRestorePreview(
        `${document.data.habits.length} habits · ${document.data.habits.reduce((total, habit) => total + habit.completions.length, 0)} check-ins · ${document.data.decorations.length} decorations · ${document.data.habits.filter((habit) => habit.archivedAt).length} archived habits`,
      );
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : "This backup could not be read.");
    }
  }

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
          today={today}
          onToggleToday={onToggleToday}
          onRename={onRename}
          onDelete={onDelete}
          onPlantFirstHabit={onPlantFirstHabit}
          onTryExamples={onTryExamples}
        />
      </section>
      <section className="habits-data-tools" aria-labelledby="habits-data-title">
        <h2 id="habits-data-title">Data and backup</h2>
        <p>All data stays on this device. Your backup never leaves this browser unless you choose to share the file.</p>
        <div className="habits-data-actions">
          <button type="button" className="button button-soft" onClick={() => void exportJson()}>
            Download JSON backup
          </button>
          <button type="button" className="button button-quiet" onClick={exportCsv}>
            Download CSV history
          </button>
        </div>
        <label htmlFor="habit-backup-file">Preview restore file</label>
        <input
          id="habit-backup-file"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void inspectRestore(file);
          }}
        />
        {restorePreview && (
          <p role="status" aria-live="polite">
            Restore preview: {restorePreview}. Restore application is coming soon; no current garden data was changed.
          </p>
        )}
        {backupMessage && <p role="alert">{backupMessage}</p>}
      </section>
    </main>
  );
}
