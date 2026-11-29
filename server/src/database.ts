import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

export type SqliteDatabase = InstanceType<typeof Database>;

export function openDatabase(path: string): SqliteDatabase {
  if (path !== ":memory:") {
    const resolvedPath = resolve(path);
    mkdirSync(dirname(resolvedPath), { recursive: true });
    path = resolvedPath;
  }

  const database = new Database(path);
  configureConnection(database);
  return database;
}

function configureConnection(database: SqliteDatabase): void {
  database.pragma("foreign_keys = ON");
  database.pragma("journal_mode = WAL");
  database.pragma("busy_timeout = 5000");
}
