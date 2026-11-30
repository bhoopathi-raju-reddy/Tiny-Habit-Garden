import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { GARDEN_RULES } from "../../src/logic/constants.js";
import { addLocalDays } from "../../src/logic/gardenLogic.js";
import { getTodayString } from "../../src/logic/habits.js";
import { createApp } from "./app.js";
import { openDatabase, type SqliteDatabase } from "./database.js";
import { runMigrations } from "./migrations.js";
import { fileURLToPath } from "node:url";

const migrationDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
const appOrigin = "http://localhost:5173";
let database: SqliteDatabase | undefined;
let server: Server | undefined;
let baseUrl = "";

async function startTestServer(): Promise<void> {
  database = openDatabase(":memory:");
  runMigrations(database, migrationDirectory);
  server = createServer(
    createApp(database, { mailer: async () => undefined }),
  );
  await new Promise<void>((resolve) => {
    server?.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not start.");
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
}

async function apiRequest(
  path: string,
  method: string,
  body?: unknown,
  cookie?: string,
): Promise<Response> {
  const headers: Record<string, string> = { origin: appOrigin };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createVerifiedAccount(email = "import@example.com"): Promise<string> {
  await apiRequest(
    "/api/auth/signup",
    "POST",
    { email, password: "A gentle garden 42" },
  );
  database
    ?.prepare("UPDATE users SET email_verified_at = ? WHERE email_normalized = ?")
    .run(new Date().toISOString(), email);
  const login = await apiRequest(
    "/api/auth/login",
    "POST",
    { email, password: "A gentle garden 42" },
  );
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Expected an authenticated session cookie.");
  return cookie;
}

function createPayload() {
  const id = randomUUID();
  const today = getTodayString();
  return {
    habits: [
      {
        id,
        name: "Read a little",
        createdAt: new Date().toISOString(),
        completions: [today],
      },
    ],
    growthTotals: { [id]: 3 },
  };
}

afterEach(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
  database?.close();
  database = undefined;
  server = undefined;
  baseUrl = "";
});

describe("one-time guest garden import", () => {
  it("applies active tier caps while retaining terminal memories", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const today = getTodayString();
    const habits = Array.from({ length: 61 }, (_, index) => ({
      id: randomUUID(),
      name: `Easy ${index}`,
      createdAt: new Date().toISOString(),
      completions: [],
      growthTotal: 0,
      difficulty: "easy",
      durationType: "ongoing",
      startDate: today,
      endDate: null,
      plantSpecies: "tulsi",
      status: "active",
    }));
    const growthTotals = Object.fromEntries(
      habits.map((habit) => [habit.id, habit.growthTotal]),
    );

    const overCap = await apiRequest(
      "/api/habits/import",
      "POST",
      { habits, growthTotals },
      cookie,
    );
    expect(overCap.status).toBe(400);
    expect(await overCap.json()).toMatchObject({
      message: "Your easy rows are full. Finish or archive a plant to make room.",
    });

    habits[habits.length - 1].status = "completed";
    const withMemory = await apiRequest(
      "/api/habits/import",
      "POST",
      { habits, growthTotals },
      cookie,
    );
    expect(withMemory.status).toBe(200);
    expect(await withMemory.json()).toMatchObject({ imported: true });
    expect(
      database?.prepare("SELECT COUNT(*) AS count FROM habits").get(),
    ).toEqual({ count: 61 });
    expect(
      database
        ?.prepare(
          "SELECT COUNT(*) AS count FROM habits WHERE status = 'active' AND difficulty = 'easy'",
        )
        .get(),
    ).toEqual({ count: 60 });
  });

  it("imports a garden once, preserving IDs, completions, and growth", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const payload = createPayload();

    const first = await apiRequest(
      "/api/habits/import",
      "POST",
      payload,
      cookie,
    );
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ imported: true });

    const second = await apiRequest(
      "/api/habits/import",
      "POST",
      payload,
      cookie,
    );
    expect(await second.json()).toMatchObject({
      imported: false,
      reason: "already-imported",
    });

    const habits = (await (
      await apiRequest("/api/habits", "GET", undefined, cookie)
    ).json()) as {
      habits: Array<{
        id: string;
        completions: string[];
        growthTotal: number;
      }>;
    };
    expect(habits.habits).toHaveLength(1);
    expect(habits.habits[0].id).toBe(payload.habits[0].id);
    expect(habits.habits[0].completions).toEqual(payload.habits[0].completions);
    expect(habits.habits[0].growthTotal).toBe(3);
    expect(
      database
        ?.prepare("SELECT guest_imported_at FROM users")
        .pluck()
        .get(),
    ).toBeTruthy();
  });

  it("imports a savings rose with its amount and unique savings slot", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const id = randomUUID();
    const today = getTodayString();
    const savings = {
      id,
      name: "Save for books",
      createdAt: new Date().toISOString(),
      completions: [today],
      growthTotal: 1,
      kind: "savings",
      dailyAmount: 35,
      difficulty: "easy",
      durationType: "ongoing",
      startDate: today,
      endDate: null,
      plantSpecies: "tulsi",
      status: "active",
      goalText: null,
      goalNote: null,
      goalOutcome: null,
      goalOutcomeNote: null,
      archivedAt: null,
      completionNotes: {},
    };

    const response = await apiRequest(
      "/api/habits/import",
      "POST",
      { habits: [savings], growthTotals: { [id]: 1 } },
      cookie,
    );

    expect(response.status).toBe(200);
    expect(
      database
        ?.prepare(
          "SELECT kind, daily_amount, slot_index FROM habits WHERE id = ?",
        )
        .get(id),
    ).toEqual({ kind: "savings", daily_amount: 35, slot_index: 0 });
  });

  it("only accepts an import from the account's first verified session", async () => {
    await startTestServer();
    const firstSessionCookie = await createVerifiedAccount();
    const laterLogin = await apiRequest(
      "/api/auth/login",
      "POST",
      { email: "import@example.com", password: "A gentle garden 42" },
    );
    const laterCookie = laterLogin.headers.get("set-cookie")?.split(";")[0];
    const payload = createPayload();

    const laterImport = await apiRequest(
      "/api/habits/import",
      "POST",
      payload,
      laterCookie,
    );
    expect(laterImport.status).toBe(409);

    const firstImport = await apiRequest(
      "/api/habits/import",
      "POST",
      payload,
      firstSessionCookie,
    );
    expect(firstImport.status).toBe(200);
    expect(await firstImport.json()).toMatchObject({ imported: true });
  });

  it("preserves difficulty, deadlines, species, and completion notes on import", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const payload = createPayload();
    const today = getTodayString();
    const habit = payload.habits[0];
    const enrichedPayload = {
      ...payload,
      habits: [
        {
          ...habit,
          difficulty: "medium",
          durationType: "time_limited",
          startDate: today,
          endDate: addLocalDays(
            today,
            GARDEN_RULES.duration.minimumTimedDays.medium - 1,
          ),
          plantSpecies: "rose-bush",
          status: "active",
          goalOutcome: null,
          goalOutcomeNote: null,
          completionNotes: { [today]: "A calm first check-in" },
        },
      ],
    };

    const response = await apiRequest(
      "/api/habits/import",
      "POST",
      enrichedPayload,
      cookie,
    );
    expect(response.status).toBe(200);
    const imported = await apiRequest(
      `/api/habits/${habit.id}`,
      "GET",
      undefined,
      cookie,
    );
    expect(await imported.json()).toMatchObject({
      habit: {
        difficulty: "medium",
        durationType: "time_limited",
        startDate: today,
        plantSpecies: "rose-bush",
        completionNotes: { [today]: "A calm first check-in" },
      },
    });
  });

  it("imports a Hard goal note into its dedicated database field", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const payload = createPayload();
    const today = getTodayString();
    const goalNote = "Read just a few pages after breakfast.";
    const hardHabit = {
      ...payload.habits[0],
      difficulty: "hard",
      durationType: "time_limited",
      startDate: today,
      endDate: addLocalDays(
        today,
        GARDEN_RULES.duration.minimumTimedDays.hard - 1,
      ),
      plantSpecies: "mango",
      goalText: "Build a steady reading practice",
      goalNote,
      goalOutcome: "pending",
      goalOutcomeNote: null,
    };

    const imported = await apiRequest(
      "/api/habits/import",
      "POST",
      { ...payload, habits: [hardHabit] },
      cookie,
    );
    expect(imported.status).toBe(200);
    const result = await apiRequest(
      `/api/habits/${hardHabit.id}`,
      "GET",
      undefined,
      cookie,
    );
    expect(await result.json()).toMatchObject({
      habit: {
        goalText: "Build a steady reading practice",
        goalNote,
      },
    });
  });

  it("rejects malformed entries and rolls back all inserts on a database failure", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const malformed = createPayload();
    malformed.habits[0].completions.push(malformed.habits[0].completions[0]);
    const invalid = await apiRequest(
      "/api/habits/import",
      "POST",
      malformed,
      cookie,
    );
    expect(invalid.status).toBe(400);
    expect(
      database?.prepare("SELECT count(*) AS count FROM habits").get(),
    ).toEqual({ count: 0 });

    database?.exec(`
      CREATE TRIGGER fail_guest_completion
      BEFORE INSERT ON completions
      BEGIN
        SELECT RAISE(ABORT, 'simulated import failure');
      END
    `);
    const payload = createPayload();
    const failed = await apiRequest(
      "/api/habits/import",
      "POST",
      payload,
      cookie,
    );
    expect(failed.status).toBe(500);
    expect(await failed.json()).toMatchObject({
      message: "Something went wrong while tending your garden. Please try again.",
    });
    expect(
      database?.prepare("SELECT count(*) AS count FROM habits").get(),
    ).toEqual({ count: 0 });
    expect(
      database
        ?.prepare("SELECT guest_imported_at FROM users")
        .pluck()
        .get(),
    ).toBeNull();
  });

  it("allows a concurrent retry to import exactly once and accepts import-sized JSON", async () => {
    await startTestServer();
    const cookie = await createVerifiedAccount();
    const payload = { ...createPayload(), note: "x".repeat(20_000) };
    const responses = await Promise.all([
      apiRequest("/api/habits/import", "POST", payload, cookie),
      apiRequest("/api/habits/import", "POST", payload, cookie),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const results = await Promise.all(
      responses.map(async (response) =>
        (await response.json()) as { imported: boolean },
      ),
    );
    expect(results.filter((result) => result.imported)).toHaveLength(1);
    expect(
      database?.prepare("SELECT count(*) AS count FROM habits").get(),
    ).toEqual({ count: 1 });
  });
});
