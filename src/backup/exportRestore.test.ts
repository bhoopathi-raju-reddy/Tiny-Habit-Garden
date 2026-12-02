import { describe, expect, it } from "vitest";
import type { GardenHabit } from "../logic/types";
import {
  createBackupDocument,
  exportHistoryCsv,
  parseBackupText,
  verifyBackupChecksum,
} from "./exportRestore";

function habit(): GardenHabit {
  return {
    id: "habit-1",
    name: "Read",
    createdAt: "2026-03-01T00:00:00.000Z",
    completions: ["2026-03-02"],
    kind: "habit",
    dailyAmount: 10,
    slotIndex: 0,
    archivedAt: null,
    growthTotal: 1,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: "2026-03-01",
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
    schedules: [{ effectiveFrom: "2026-03-01", type: "every-day" }],
    pauses: [],
  };
}

describe("backup and restore", () => {
  it("round trips JSON and verifies its checksum", async () => {
    const document = await createBackupDocument({
      habits: [habit()],
      growthTotals: { "habit-1": 1 },
      decorations: [],
      settings: {},
    });
    expect(await verifyBackupChecksum(document)).toBe(true);
    expect(parseBackupText(JSON.stringify(document)).data.habits).toHaveLength(1);
  });

  it("detects checksum mismatch", async () => {
    const document = await createBackupDocument({
      habits: [habit()],
      growthTotals: { "habit-1": 1 },
      decorations: [],
      settings: {},
    });
    document.data.habits[0]!.name = "Changed";
    expect(await verifyBackupChecksum(document)).toBe(false);
  });

  it("rejects newer schemas and unsafe keys", () => {
    expect(() => parseBackupText(JSON.stringify({
      schemaVersion: 999,
      appVersion: "1",
      exportedAt: "2026-03-01",
      checksum: "x",
      data: { habits: [], decorations: [] },
    }))).toThrow(/newer schema/i);
    expect(() => parseBackupText('{"__proto__":{},"schemaVersion":1}')).toThrow(/unsafe/i);
  });

  it("exports plain CSV history", () => {
    expect(exportHistoryCsv([habit()], "2026-03-02")).toContain("Read");
  });

  it("marks a completion as not scheduled on a bonus weekday", () => {
    const bonus = habit();
    bonus.schedules = [{
      effectiveFrom: "2026-03-01",
      type: "weekdays",
      weekdays: [1, 3, 5],
    }];
    bonus.completions = ["2026-03-03"];
    expect(exportHistoryCsv([bonus], "2026-03-03")).toContain(",no,yes");
  });
});
