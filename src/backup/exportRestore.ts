import type { GardenHabit } from "../logic/types.js";
import { sanitizePlainText } from "../habits/personalization.js";
import { isScheduledOn } from "../habits/schedule.js";
import { BACKUP_CONFIG } from "./config.js";

export type BackupData = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  decorations: unknown[];
  settings: Record<string, unknown>;
};

export type BackupDocument = {
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: BackupData;
  checksum: string;
};

async function sha256(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash.toString(16).padStart(8, "0");
  }
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function createBackupDocument(
  data: BackupData,
  exportedAt = new Date().toISOString(),
): Promise<BackupDocument> {
  const dataSection = JSON.stringify(data);
  return {
    schemaVersion: BACKUP_CONFIG.schemaVersion,
    appVersion: BACKUP_CONFIG.appVersion,
    exportedAt,
    data,
    checksum: await sha256(dataSection),
  };
}

export async function verifyBackupChecksum(document: BackupDocument): Promise<boolean> {
  return await sha256(JSON.stringify(document.data)) === document.checksum;
}

export function exportHistoryCsv(habits: readonly GardenHabit[], today: string): string {
  const rows = ["habit name,category,date,scheduled,completed"];
  for (const habit of habits) {
    const name = sanitizePlainText(habit.name, 40).replaceAll("\"", "\"\"");
    const category = sanitizePlainText(habit.category ?? "Other", 20).replaceAll("\"", "\"\"");
    for (const date of habit.completions) {
      const scheduled = isScheduledOn(habit, date) ? "yes" : "no";
      rows.push(`"${name}","${category}",${date},${scheduled},yes`);
    }
  }
  if (habits.length === 0) rows.push(`"No habits","",${today},no,no`);
  return rows.join("\n");
}

export function parseBackupText(text: string): BackupDocument {
  if (text.length > BACKUP_CONFIG.maximumFileBytes) {
    throw new Error("This backup is larger than 5 MB.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed) ||
    Object.keys(parsed).some((key) => ["__proto__", "constructor", "prototype"].includes(key))
  ) {
    throw new Error("This backup uses an unsupported or unsafe format.");
  }
  const document = parsed as Partial<BackupDocument>;
  if (
    typeof document.schemaVersion !== "number" ||
    document.schemaVersion > BACKUP_CONFIG.schemaVersion
  ) {
    throw new Error("This backup uses a newer schema that this app cannot read.");
  }
  if (
    typeof document.appVersion !== "string" ||
    typeof document.exportedAt !== "string" ||
    typeof document.checksum !== "string" ||
    typeof document.data !== "object" ||
    document.data === null ||
    !Array.isArray(document.data.habits) ||
    !Array.isArray(document.data.decorations)
  ) {
    throw new Error("This backup is incomplete or malformed.");
  }
  return document as BackupDocument;
}
