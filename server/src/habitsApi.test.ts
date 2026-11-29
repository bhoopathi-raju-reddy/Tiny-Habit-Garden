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

function createHardHabitPayload(endDate = addLocalDays(
  getTodayString(),
  GARDEN_RULES.duration.minimumTimedDays.hard - 1,
)) {
  return {
    name: "Read a little each day",
    difficulty: "hard",
    durationType: "time_limited",
    startDate: getTodayString(),
    endDate,
    plantSpecies: "mango",
    goalText: "Build a steady reading practice",
  };
}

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

async function createAccount(email: string): Promise<string> {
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

describe("owner-scoped habit API", () => {
  it("hides another user's habits and rejects their edits, completions, and deletes", async () => {
    await startTestServer();
    const userACookie = await createAccount("a@example.com");
    const userBCookie = await createAccount("b@example.com");

    const created = await apiRequest(
      "/api/habits",
      "POST",
      { name: "  Stretch  " },
      userACookie,
    );
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as {
      habit: { id: string; name: string };
    };
    const habitId = createdBody.habit.id;
    expect(createdBody.habit.name).toBe("Stretch");

    expect(
      await (await apiRequest("/api/habits", "GET", undefined, userBCookie)).json(),
    ).toEqual({ habits: [] });
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}`,
          "GET",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}`,
          "PATCH",
          { name: "Other name" },
          userBCookie,
        )
      ).status,
    ).toBe(404);

    const today = getTodayString();
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/completions/${today}`,
          "PUT",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/completions/${today}`,
          "DELETE",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}`,
          "DELETE",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);

    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/completions/${today}`,
          "PUT",
          undefined,
          userACookie,
        )
      ).status,
    ).toBe(204);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/completions/${today}`,
          "PUT",
          undefined,
          userACookie,
        )
      ).status,
    ).toBe(204);

    const ownerView = (await (
      await apiRequest(`/api/habits/${habitId}`, "GET", undefined, userACookie)
    ).json()) as { habit: { completions: string[]; growthTotal: number } };
    expect(ownerView.habit.completions).toEqual([today]);
    expect(ownerView.habit.growthTotal).toBe(1);

    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/completions/${today}`,
          "DELETE",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}`,
          "DELETE",
          undefined,
          userACookie,
        )
      ).status,
    ).toBe(204);
  });

  it("requires authentication on every habit route", async () => {
    await startTestServer();
    const id = randomUUID();
    const today = new Date().toISOString().slice(0, 10);
    const protectedRequests: Array<[string, string, unknown?]> = [
      ["/api/habits", "GET"],
      ["/api/habits", "POST", { name: "Walk" }],
      [`/api/habits/${id}`, "GET"],
      [`/api/habits/${id}`, "PATCH", { name: "Walk" }],
      [`/api/habits/${id}`, "DELETE"],
      [`/api/habits/${id}/completions/${today}`, "PUT"],
      [`/api/habits/${id}/completions/${today}`, "DELETE"],
      [`/api/habits/${id}/outcome`, "POST", { outcome: "reached" }],
      [`/api/habits/${id}/replant`, "POST", { name: "New plant" }],
    ];

    for (const [path, method, body] of protectedRequests) {
      const response = await apiRequest(path, method, body);
      expect(response.status, `${method} ${path}`).toBe(401);
    }
  });

  it("validates habit names and completion dates and enforces the account cap", async () => {
    await startTestServer();
    const cookie = await createAccount("limits@example.com");

    expect(
      (
        await apiRequest("/api/habits", "POST", { name: "   " }, cookie)
      ).status,
    ).toBe(400);
    expect(
      (
        await apiRequest(
          "/api/habits",
          "POST",
          { name: "x".repeat(41) },
          cookie,
        )
      ).status,
    ).toBe(400);

    const habit = await apiRequest(
      "/api/habits",
      "POST",
      { name: "A habit" },
      cookie,
    );
    const body = (await habit.json()) as { habit: { id: string } };
    expect(
      (
        await apiRequest(
          `/api/habits/${body.habit.id}/completions/2024-02-31`,
          "PUT",
          undefined,
          cookie,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await apiRequest(
          `/api/habits/${body.habit.id}/completions/2024-01-15`,
          "PUT",
          undefined,
          cookie,
        )
      ).status,
    ).toBe(400);

    const ownerId = database
      ?.prepare("SELECT id FROM users WHERE email_normalized = ?")
      .pluck()
      .get("limits@example.com") as string;
    const insertHabit = database?.prepare(
      "INSERT INTO habits (id, user_id, name, created_at) VALUES (?, ?, ?, ?)",
    );
    for (let index = 0; index < 99; index += 1) {
      insertHabit?.run(
        randomUUID(),
        ownerId,
        `Habit ${index}`,
        new Date().toISOString(),
      );
    }
    expect(
      (await apiRequest("/api/habits", "POST", { name: "One too many" }, cookie))
        .status,
    ).toBe(400);
  });

  it("validates hard-goal minimums and keeps outcomes private and deadline-bound", async () => {
    await startTestServer();
    const userACookie = await createAccount("hard-a@example.com");
    const userBCookie = await createAccount("hard-b@example.com");
    const shortDeadline = addLocalDays(
      getTodayString(),
      GARDEN_RULES.duration.minimumTimedDays.hard - 2,
    );
    const tooShort = await apiRequest(
      "/api/habits",
      "POST",
      createHardHabitPayload(shortDeadline ?? undefined),
      userACookie,
    );
    expect(tooShort.status).toBe(400);

    const created = await apiRequest(
      "/api/habits",
      "POST",
      createHardHabitPayload(),
      userACookie,
    );
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as {
      habit: { id: string; goalOutcome: string; status: string };
    };
    const habitId = createdBody.habit.id;
    expect(createdBody.habit).toMatchObject({
      goalOutcome: "pending",
      status: "active",
    });

    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/outcome`,
          "POST",
          { outcome: "reached" },
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest(
          `/api/habits/${habitId}/replant`,
          "POST",
          { name: "A new plant" },
          userBCookie,
        )
      ).status,
    ).toBe(404);

    const ownerId = database
      ?.prepare("SELECT id FROM users WHERE email_normalized = ?")
      .pluck()
      .get("hard-a@example.com") as string;
    database
      ?.prepare("UPDATE habits SET end_date = ? WHERE id = ? AND user_id = ?")
      .run(getTodayString(), habitId, ownerId);
    const onDeadline = await apiRequest(
      `/api/habits/${habitId}/outcome`,
      "POST",
      { outcome: "reached" },
      userACookie,
    );
    expect(onDeadline.status).toBe(409);

    const yesterday = addLocalDays(getTodayString(), -1);
    database
      ?.prepare("UPDATE habits SET end_date = ? WHERE id = ? AND user_id = ?")
      .run(yesterday, habitId, ownerId);
    const afterDeadline = await apiRequest(
      `/api/habits/${habitId}/outcome`,
      "POST",
      { outcome: "reached", note: "I did it" },
      userACookie,
    );
    expect(afterDeadline.status).toBe(200);
    expect(await afterDeadline.json()).toMatchObject({
      habit: { status: "completed", goalOutcome: "reached", goalOutcomeNote: "I did it" },
    });
  });

  it("gives health precedence over hard-goal reflection and keeps withered outcomes immutable", async () => {
    await startTestServer();
    const cookie = await createAccount("withered@example.com");
    const created = await apiRequest(
      "/api/habits",
      "POST",
      createHardHabitPayload(),
      cookie,
    );
    const body = (await created.json()) as { habit: { id: string } };
    const userId = database
      ?.prepare("SELECT id FROM users WHERE email_normalized = ?")
      .pluck()
      .get("withered@example.com") as string;
    const startDate = addLocalDays(
      getTodayString(),
      -GARDEN_RULES.health.missedDayThresholds.hard.withered,
    );
    const yesterday = addLocalDays(getTodayString(), -1);
    database
      ?.prepare(
        `UPDATE habits SET start_date = ?, end_date = ?, goal_outcome = 'pending'
         WHERE id = ? AND user_id = ?`,
      )
      .run(startDate, yesterday, body.habit.id, userId);

    const garden = await apiRequest("/api/habits", "GET", undefined, cookie);
    expect(await garden.json()).toMatchObject({
      habits: [{ id: body.habit.id, status: "withered", goalOutcome: "not_reached" }],
    });
    const tamperedOutcome = await apiRequest(
      `/api/habits/${body.habit.id}/outcome`,
      "POST",
      { outcome: "reached" },
      cookie,
    );
    expect(tamperedOutcome.status).toBe(409);
    expect(
      database
        ?.prepare("SELECT status, goal_outcome FROM habits WHERE id = ?")
        .get(body.habit.id),
    ).toEqual({ status: "withered", goal_outcome: "not_reached" });
  });

  it("replants a withered habit without removing its history", async () => {
    await startTestServer();
    const cookie = await createAccount("replant@example.com");
    const created = await apiRequest(
      "/api/habits",
      "POST",
      { name: "Stretch" },
      cookie,
    );
    const body = (await created.json()) as { habit: { id: string } };
    database
      ?.prepare("UPDATE habits SET status = 'withered' WHERE id = ?")
      .run(body.habit.id);

    const replanted = await apiRequest(
      `/api/habits/${body.habit.id}/replant`,
      "POST",
      {
        name: "Stretch gently",
        difficulty: "easy",
        durationType: "ongoing",
        startDate: getTodayString(),
        endDate: null,
        plantSpecies: "tulsi",
        goalText: null,
      },
      cookie,
    );
    expect(replanted.status).toBe(201);
    const replantedBody = (await replanted.json()) as {
      habit: { id: string; name: string; status: string };
    };
    expect(replantedBody.habit.id).not.toBe(body.habit.id);
    expect(replantedBody.habit).toMatchObject({
      name: "Stretch gently",
      status: "active",
    });
    expect(
      database
        ?.prepare("SELECT status, name FROM habits WHERE id = ?")
        .get(body.habit.id),
    ).toEqual({ status: "withered", name: "Stretch" });
  });
});
