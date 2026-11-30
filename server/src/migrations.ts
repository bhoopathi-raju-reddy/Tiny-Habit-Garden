import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GARDEN_RULES } from "../../src/logic/constants.js";
import type { SqliteDatabase } from "./database.js";

type MigrationFile = {
  version: number;
  filename: string;
};

function findMigrationFiles(directory: string): MigrationFile[] {
  const files = readdirSync(directory)
    .filter((filename) => filename.endsWith(".sql"))
    .map((filename) => {
      const match = /^(\d+)_.*\.sql$/.exec(filename);
      if (!match) {
        throw new Error(`Invalid migration filename: ${filename}`);
      }
      return { version: Number(match[1]), filename };
    })
    .sort((left, right) => left.version - right.version);

  for (let index = 1; index < files.length; index += 1) {
    if (files[index - 1].version === files[index].version) {
      throw new Error(`Duplicate migration version: ${files[index].version}`);
    }
  }

  return files;
}

export function runMigrations(
  database: SqliteDatabase,
  directory: string,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      filename TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `);

  const recordMigration = database.prepare(
    "INSERT INTO schema_migrations (version, filename, applied_at) VALUES (?, ?, ?)",
  );
  const isApplied = database.prepare(
    "SELECT 1 FROM schema_migrations WHERE version = ?",
  );

  for (const migration of findMigrationFiles(directory)) {
    if (isApplied.get(migration.version)) continue;

    const sql = readFileSync(join(directory, migration.filename), "utf8");
    database.transaction(() => {
      if (migration.version === 5) {
        assertLegacyHabitCaps(database);
      }
      if (migration.version === 6) {
        assertSingleActiveSavingsRose(database);
      }
      database.exec(sql);
      recordMigration.run(
        migration.version,
        migration.filename,
        new Date().toISOString(),
      );
    }).immediate();
  }
}

function assertSingleActiveSavingsRose(database: SqliteDatabase): void {
  const duplicate = database
    .prepare(
      `SELECT user_id
       FROM habits
       WHERE status = 'active' AND kind = 'savings'
       GROUP BY user_id
       HAVING count(*) > 1
       LIMIT 1`,
    )
    .get();
  if (duplicate) {
    throw new Error(
      "Migration 006 cannot continue: an account has more than one active savings rose. No data was changed; keep one active rose, then retry.",
    );
  }
}

function assertLegacyHabitCaps(database: SqliteDatabase): void {
  const rows = database
    .prepare(
      `SELECT user_id, difficulty, count(*) AS count
       FROM habits
       WHERE status = 'active'
       GROUP BY user_id, difficulty`,
    )
    .all() as Array<{ user_id: string; difficulty: string; count: number }>;
  const totals = new Map<string, number>();

  for (const row of rows) {
    totals.set(row.user_id, (totals.get(row.user_id) ?? 0) + row.count);
    if (
      row.difficulty !== "easy" &&
      row.difficulty !== "medium" &&
      row.difficulty !== "hard"
    ) {
      throw new Error(
        "Migration 005 cannot continue: an active habit has an unsupported tier.",
      );
    }
    if (row.count > GARDEN_RULES.limits.activeHabitCaps[row.difficulty]) {
      throw new Error(
        "Migration 005 cannot continue: an account exceeds a new active tier cap. No data was changed; reduce active habits to the configured caps, then retry.",
      );
    }
  }

  if (
    [...totals.values()].some(
      (count) => count > GARDEN_RULES.limits.maximumActiveHabits,
    )
  ) {
    throw new Error(
      "Migration 005 cannot continue: an account exceeds the overall active habit cap. No data was changed; reduce active habits to the configured cap, then retry.",
    );
  }
}
