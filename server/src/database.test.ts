import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type SqliteDatabase } from "./database.js";
import { runMigrations } from "./migrations.js";

const migrationDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
let temporaryDirectory = "";
let database: SqliteDatabase | undefined;

function createTestDatabase(): SqliteDatabase {
  temporaryDirectory = mkdtempSync(join(tmpdir(), "tiny-habit-garden-"));
  database = openDatabase(join(temporaryDirectory, "test.sqlite"));
  runMigrations(database, migrationDirectory);
  return database;
}

afterEach(() => {
  database?.close();
  database = undefined;
  if (temporaryDirectory) {
    rmSync(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = "";
  }
});

describe("SQLite migrations", () => {
  it("applies the fresh schema once and is safe to rerun", () => {
    const db = createTestDatabase();
    const firstAppliedAt = db
      .prepare("SELECT applied_at FROM schema_migrations WHERE version = 1")
      .pluck()
      .get();

    runMigrations(db, migrationDirectory);

    expect(
      db.prepare("SELECT version FROM schema_migrations ORDER BY version").all(),
    ).toEqual([
      { version: 1 },
      { version: 2 },
      { version: 3 },
      { version: 4 },
      { version: 5 },
      { version: 6 },
      { version: 7 },
    ]);
    expect(
      db.prepare("SELECT applied_at FROM schema_migrations WHERE version = 1").pluck().get(),
    ).toBe(firstAppliedAt);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(db.pragma("journal_mode", { simple: true })).toBe("wal");
    const sessionColumns = db.pragma("table_info(sessions)") as Array<{
      name: string;
    }>;
    expect(
      sessionColumns.some((column) => column.name === "is_first_verified_login"),
    ).toBe(true);
    const habitColumns = db.pragma("table_info(habits)") as Array<{
      name: string;
    }>;
    expect(
      habitColumns.map((column) => column.name),
    ).toContain("goal_outcome_note");
    expect(habitColumns.map((column) => column.name)).toEqual(
      expect.arrayContaining([
        "goal_note",
        "kind",
        "daily_amount",
        "slot_index",
        "archived_at",
      ]),
    );
    const completionColumns = db.pragma("table_info(completions)") as Array<{
      name: string;
    }>;
    expect(completionColumns.map((column) => column.name)).toContain("note");
  });

  it("enforces normalized-email and completion uniqueness and cascades deletes", () => {
    const db = createTestDatabase();
    db.prepare(
      `INSERT INTO users (id, email, email_normalized, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run("user-1", "Test@example.com", "test@example.com", "hash", "2026-01-01");

    expect(() =>
      db.prepare(
        `INSERT INTO users (id, email, email_normalized, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run("user-2", "test@example.com", "test@example.com", "hash", "2026-01-01"),
    ).toThrow();

    db.prepare(
      "INSERT INTO habits (id, user_id, name, created_at) VALUES (?, ?, ?, ?)",
    ).run("habit-1", "user-1", "Stretch", "2026-01-01");
    const insertSavings = db.prepare(
      `INSERT INTO habits
         (id, user_id, name, created_at, kind, daily_amount)
       VALUES (?, ?, ?, ?, 'savings', 10)`,
    );
    insertSavings.run("savings-1", "user-1", "Save for books", "2026-01-01");
    expect(() =>
      insertSavings.run(
        "savings-2",
        "user-1",
        "Save for a trip",
        "2026-01-02",
      ),
    ).toThrow();
    const insertCompletion = db.prepare(
      "INSERT INTO completions (habit_id, user_id, date, created_at) VALUES (?, ?, ?, ?)",
    );
    insertCompletion.run("habit-1", "user-1", "2026-01-01", "2026-01-01");

    expect(() =>
      insertCompletion.run("habit-1", "user-1", "2026-01-01", "2026-01-01"),
    ).toThrow();

    db.prepare("DELETE FROM users WHERE id = ?").run("user-1");
    expect(db.prepare("SELECT count(*) AS count FROM habits").get()).toEqual({
      count: 0,
    });
    expect(db.prepare("SELECT count(*) AS count FROM completions").get()).toEqual({
      count: 0,
    });
  });

  it("enables foreign keys on every opened connection", () => {
    const db = createTestDatabase();
    const secondConnection = openDatabase(join(temporaryDirectory, "second.sqlite"));
    try {
      expect(secondConnection.pragma("foreign_keys", { simple: true })).toBe(1);
      expect(secondConnection.pragma("journal_mode", { simple: true })).toBe("wal");
    } finally {
      secondConnection.close();
    }

    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("upgrades an existing database without losing data", () => {
    temporaryDirectory = mkdtempSync(join(tmpdir(), "tiny-habit-garden-"));
    database = openDatabase(join(temporaryDirectory, "existing.sqlite"));
    database.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        filename TEXT NOT NULL,
        applied_at TEXT NOT NULL
      )
    `);
    database.exec(
      readFileSync(join(migrationDirectory, "001_init.sql"), "utf8"),
    );
    database
      .prepare(
        "INSERT INTO schema_migrations (version, filename, applied_at) VALUES (?, ?, ?)",
      )
      .run(1, "001_init.sql", "2026-01-01T00:00:00.000Z");
    database.exec(
      readFileSync(join(migrationDirectory, "002_first_verified_sign_in.sql"), "utf8"),
    );
    database
      .prepare(
        "INSERT INTO schema_migrations (version, filename, applied_at) VALUES (?, ?, ?)",
      )
      .run(2, "002_first_verified_sign_in.sql", "2026-01-02T00:00:00.000Z");
    database
      .prepare(
        `INSERT INTO users (id, email, email_normalized, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        "existing-user",
        "existing@example.com",
        "existing@example.com",
        "stored-hash",
        "2026-01-01T00:00:00.000Z",
      );
    database
      .prepare(
        `INSERT INTO habits
           (id, user_id, name, created_at, growth_total)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        "existing-habit",
        "existing-user",
        "Stretch",
        "2026-01-01T00:00:00.000Z",
        9,
      );
    database
      .prepare(
        "INSERT INTO completions (habit_id, user_id, date, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(
        "existing-habit",
        "existing-user",
        "2026-01-02",
        "2026-01-02T00:00:00.000Z",
      );

    runMigrations(database, migrationDirectory);

    expect(
      database
        .prepare("SELECT email FROM users WHERE id = ?")
        .pluck()
        .get("existing-user"),
    ).toBe("existing@example.com");
    expect(
      database
        .prepare("SELECT name FROM habits WHERE id = ?")
        .pluck()
        .get("existing-habit"),
    ).toBe("Stretch");
    expect(
      database
        .prepare("SELECT date FROM completions WHERE habit_id = ?")
        .pluck()
        .get("existing-habit"),
    ).toBe("2026-01-02");
    expect(
      database
        .prepare("SELECT growth_total FROM habits WHERE id = ?")
        .pluck()
        .get("existing-habit"),
    ).toBe(1);
    expect(
      database
        .prepare(
          `SELECT difficulty, duration_type, start_date, end_date,
                  plant_species, status, goal_outcome, goal_note
           FROM habits WHERE id = ?`,
        )
        .get("existing-habit"),
    ).toEqual({
      difficulty: "easy",
      duration_type: "ongoing",
      start_date: "2026-01-01",
      end_date: null,
      plant_species: "tulsi",
      status: "active",
      goal_outcome: null,
      goal_note: null,
    });
    const sessionColumns = database.pragma("table_info(sessions)") as Array<{
      name: string;
    }>;
    expect(
      sessionColumns.some(
        (column) => column.name === "is_first_verified_login",
      ),
    ).toBe(true);
    const userColumns = database.pragma("table_info(users)") as Array<{
      name: string;
    }>;
    expect(
      userColumns.some((column) => column.name === "first_verified_login_at"),
    ).toBe(true);
    expect(
      database.prepare("SELECT version FROM schema_migrations ORDER BY version").all(),
    ).toEqual([
      { version: 1 },
      { version: 2 },
      { version: 3 },
      { version: 4 },
      { version: 5 },
      { version: 6 },
      { version: 7 },
    ]);
    expect(
      database
        .prepare("SELECT kind, daily_amount, slot_index, archived_at FROM habits WHERE id = ?")
        .get("existing-habit"),
    ).toEqual({
      kind: "habit",
      daily_amount: 10,
      slot_index: 0,
      archived_at: null,
    });

    const freshDatabase = openDatabase(":memory:");
    try {
      runMigrations(freshDatabase, migrationDirectory);
      type SchemaObject = {
        type: string;
        name: string;
        tbl_name: string;
        sql: string | null;
      };
      const readSchema = (db: SqliteDatabase): SchemaObject[] =>
        (db
          .prepare(
            `SELECT type, name, tbl_name, sql
             FROM sqlite_master
             WHERE name NOT LIKE 'sqlite_%'
             ORDER BY type, name`,
          )
          .all() as SchemaObject[])
          .map((entry) => ({
            ...entry,
            sql:
              entry.sql !== null
                ? entry.sql.replace(/\s+/g, " ").trim()
                : entry.sql,
          }));
      expect(readSchema(database)).toEqual(readSchema(freshDatabase));
    } finally {
      freshDatabase.close();
    }
  });

  it("refuses an over-cap legacy garden without changing its schema or data", () => {
    temporaryDirectory = mkdtempSync(join(tmpdir(), "tiny-habit-garden-"));
    database = openDatabase(join(temporaryDirectory, "over-cap.sqlite"));
    database.exec(`
      CREATE TABLE schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        filename TEXT NOT NULL,
        applied_at TEXT NOT NULL
      )
    `);

    for (const migration of [
      "001_init.sql",
      "002_first_verified_sign_in.sql",
      "003_difficulty_and_health.sql",
      "004_goal_note.sql",
    ]) {
      database.exec(readFileSync(join(migrationDirectory, migration), "utf8"));
      database
        .prepare(
          "INSERT INTO schema_migrations (version, filename, applied_at) VALUES (?, ?, ?)",
        )
        .run(Number(migration.slice(0, 3)), migration, "2026-01-01T00:00:00.000Z");
    }

    database
      .prepare(
        `INSERT INTO users (id, email, email_normalized, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        "over-cap-user",
        "over-cap@example.com",
        "over-cap@example.com",
        "stored-hash",
        "2026-01-01T00:00:00.000Z",
      );
    const insertHabit = database.prepare(
      `INSERT INTO habits (id, user_id, name, created_at, difficulty)
       VALUES (?, ?, ?, ?, 'easy')`,
    );
    for (let index = 0; index < 61; index += 1) {
      insertHabit.run(
        `legacy-${index}`,
        "over-cap-user",
        `Habit ${index}`,
        `2026-01-${String((index % 28) + 1).padStart(2, "0")}T00:00:00.000Z`,
      );
    }

    expect(() => runMigrations(database as SqliteDatabase, migrationDirectory))
      .toThrow("No data was changed");
    expect(
      database.prepare("SELECT version FROM schema_migrations ORDER BY version").all(),
    ).toHaveLength(4);
    expect(database.prepare("SELECT count(*) AS count FROM habits").get()).toEqual({
      count: 61,
    });
    expect(
      (database.pragma("table_info(habits)") as Array<{ name: string }>).some(
        (column) => column.name === "slot_index",
      ),
    ).toBe(false);
  });
});
