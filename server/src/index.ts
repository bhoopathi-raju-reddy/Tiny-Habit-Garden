import { resolve } from "node:path";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { openDatabase } from "./database.js";
import { runMigrations } from "./migrations.js";
import { removeExpiredSessions } from "./sessions.js";

const database = openDatabase(config.databasePath);
const migrationDirectory = resolve(process.cwd(), "server", "migrations");
runMigrations(database, migrationDirectory);
removeExpiredSessions(database);
const sessionCleanup = setInterval(
  () => removeExpiredSessions(database),
  24 * 60 * 60 * 1000,
);
sessionCleanup.unref();

const app = createApp(database);

app.listen(config.port, () => {
  console.log(`Tiny Habit Garden API listening on port ${config.port}`);
});
