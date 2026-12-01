import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { GARDEN_RULES } from "../../src/logic/constants.js";
import {
  addLocalDays,
  getDefaultSpecies,
} from "../../src/logic/gardenLogic.js";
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
    goalNote: "Read a few pages after breakfast.",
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
  it("creates one isolated savings rose per user and rejects concurrent duplicates", async () => {
    await startTestServer();
    const userACookie = await createAccount("rose-a@example.com");
    const userBCookie = await createAccount("rose-b@example.com");
    const savings = {
      name: "Save for a book",
      kind: "savings",
      dailyAmount: 25,
    };

    expect(
      (
        await apiRequest(
          "/api/habits",
          "POST",
          { ...savings, dailyAmount: 1.5 },
          userACookie,
        )
      ).status,
    ).toBe(400);

    const concurrent = await Promise.all([
      apiRequest("/api/habits", "POST", savings, userACookie),
      apiRequest("/api/habits", "POST", savings, userACookie),
    ]);
    expect(concurrent.map((response) => response.status).sort()).toEqual([
      201,
      400,
    ]);
    const createdResponse = concurrent.find(
      (response) => response.status === 201,
    );
    if (!createdResponse) throw new Error("Expected one savings rose.");
    const created = (await createdResponse.json()) as {
      habit: {
        id: string;
        kind: string;
        dailyAmount: number;
        difficulty: string;
        durationType: string;
        endDate: string | null;
      };
    };
    expect(created.habit).toMatchObject({
      kind: "savings",
      dailyAmount: 25,
      difficulty: "easy",
      durationType: "ongoing",
      endDate: null,
    });

    const userBHabits = await apiRequest(
      "/api/habits",
      "GET",
      undefined,
      userBCookie,
    );
    expect(await userBHabits.json()).toEqual({ habits: [] });
    expect(
      (
        await apiRequest(
          `/api/habits/${created.habit.id}/completions/${getTodayString()}`,
          "PUT",
          undefined,
          userBCookie,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await apiRequest("/api/habits", "POST", savings, userBCookie)
      ).status,
    ).toBe(201);
  });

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
          `/api/habits/${habitId}/completions/${today}`,
          "DELETE",
          undefined,
          userACookie,
        )
      ).status,
    ).toBe(204);
    const undoneView = (await (
      await apiRequest(`/api/habits/${habitId}`, "GET", undefined, userACookie)
    ).json()) as { habit: { completions: string[]; growthTotal: number } };
    expect(undoneView.habit.completions).toEqual([]);
    expect(undoneView.habit.growthTotal).toBe(0);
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

  it("validates habit names and completion dates and enforces the Easy cap", async () => {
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
      `INSERT INTO habits (id, user_id, name, created_at, start_date)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (
      let index = 0;
      index < GARDEN_RULES.limits.activeHabitCaps.easy - 1;
      index += 1
    ) {
      insertHabit?.run(
        randomUUID(),
        ownerId,
        `Habit ${index}`,
        new Date().toISOString(),
        getTodayString(),
      );
    }
    expect(
      (await apiRequest("/api/habits", "POST", { name: "One too many" }, cookie))
        .status,
    ).toBe(400);
  });

  it("enforces tier caps atomically while allowing other tiers", async () => {
    await startTestServer();
    const cookie = await createAccount("tier-limits@example.com");
    const ownerId = database
      ?.prepare("SELECT id FROM users WHERE email_normalized = ?")
      .pluck()
      .get("tier-limits@example.com") as string;
    const insertHabit = database?.prepare(
      `INSERT INTO habits (id, user_id, name, created_at, start_date, difficulty)
       VALUES (?, ?, ?, ?, ?, 'easy')`,
    );
    for (
      let index = 0;
      index < GARDEN_RULES.limits.activeHabitCaps.easy - 1;
      index += 1
    ) {
      insertHabit?.run(
        randomUUID(),
        ownerId,
        `Easy ${index}`,
        new Date(Date.now() + index).toISOString(),
        getTodayString(),
      );
    }

    const concurrentAdds = await Promise.all([
      apiRequest("/api/habits", "POST", { name: "Last easy one" }, cookie),
      apiRequest("/api/habits", "POST", { name: "One easy too many" }, cookie),
    ]);
    expect(concurrentAdds.map((response) => response.status).sort()).toEqual([
      201,
      400,
    ]);
    const fullMessage = await concurrentAdds
      .find((response) => response.status === 400)
      ?.json();
    expect(fullMessage).toMatchObject({
      message: "Your easy rows are full. Finish or archive a plant to make room.",
    });

    expect(
      (
        await apiRequest(
          "/api/habits",
          "POST",
          {
            name: "Medium habit",
            difficulty: "medium",
            durationType: "ongoing",
            plantSpecies: "rose-bush",
          },
          cookie,
        )
      ).status,
    ).toBe(201);
    expect(
      (
        await apiRequest(
          "/api/habits",
          "POST",
          createHardHabitPayload(),
          cookie,
        )
      ).status,
    ).toBe(201);
  });

  it("reuses freed slots without moving surviving plants and supports reversible archive", async () => {
    await startTestServer();
    const cookie = await createAccount("slots@example.com");
    const created: Array<{ habit: { id: string; slotIndex: number } }> = [];
    for (const name of ["First", "Second", "Third"]) {
      const response = await apiRequest(
        "/api/habits",
        "POST",
        { name },
        cookie,
      );
      expect(response.status).toBe(201);
      created.push((await response.json()) as {
        habit: { id: string; slotIndex: number };
      });
    }
    expect(created.map((item) => item.habit.slotIndex)).toEqual([0, 1, 2]);

    database
      ?.prepare("UPDATE habits SET status = 'completed', slot_index = NULL WHERE id = ?")
      .run(created[0].habit.id);
    const archived = await apiRequest(
      `/api/habits/${created[0].habit.id}/archive`,
      "POST",
      {},
      cookie,
    );
    expect(archived.status).toBe(200);
    expect(
      (await archived.json() as { habit: { archivedAt: string | null } }).habit
        .archivedAt,
    ).toBeTruthy();

    const restored = await apiRequest(
      `/api/habits/${created[0].habit.id}/restore`,
      "POST",
      {},
      cookie,
    );
    expect(restored.status).toBe(200);
    expect(
      (await restored.json() as { habit: { archivedAt: string | null } }).habit
        .archivedAt,
    ).toBeNull();

    const next = await apiRequest(
      "/api/habits",
      "POST",
      { name: "Fourth" },
      cookie,
    );
    expect(
      (await next.json() as { habit: { slotIndex: number } }).habit.slotIndex,
    ).toBe(0);
    const survivingSlots = database
      ?.prepare("SELECT id, slot_index FROM habits WHERE id IN (?, ?) ORDER BY slot_index")
      .all(created[1].habit.id, created[2].habit.id);
    expect(survivingSlots).toEqual([
      { id: created[1].habit.id, slot_index: 1 },
      { id: created[2].habit.id, slot_index: 2 },
    ]);
  });

  it("creates Easy and Medium ongoing and time-limited habits without goal fields", async () => {
    await startTestServer();
    const cookie = await createAccount("durations@example.com");
    const today = getTodayString();
    const cases = [
      {
        name: "Easy ongoing",
        difficulty: "easy",
        durationType: "ongoing",
        endDate: null,
        plantSpecies: getDefaultSpecies("easy"),
      },
      {
        name: "Easy time-limited",
        difficulty: "easy",
        durationType: "time_limited",
        endDate: today,
        plantSpecies: getDefaultSpecies("easy"),
      },
      {
        name: "Medium ongoing",
        difficulty: "medium",
        durationType: "ongoing",
        endDate: null,
        plantSpecies: getDefaultSpecies("medium"),
      },
      {
        name: "Medium time-limited",
        difficulty: "medium",
        durationType: "time_limited",
        endDate: addLocalDays(
          today,
          GARDEN_RULES.duration.minimumTimedDays.medium - 1,
        ),
        plantSpecies: getDefaultSpecies("medium"),
      },
    ];

    for (const habit of cases) {
      const response = await apiRequest(
        "/api/habits",
        "POST",
        {
          ...habit,
          startDate: today,
        },
        cookie,
      );
      expect(response.status, habit.name).toBe(201);
      expect(await response.json()).toMatchObject({
        habit: {
          difficulty: habit.difficulty,
          durationType: habit.durationType,
          goalText: null,
          goalNote: null,
        },
      });
    }
  });

  it("validates hard goal and note limits and stores the separate goal note", async () => {
    await startTestServer();
    const cookie = await createAccount("goal-note@example.com");
    const tooLongGoal = await apiRequest(
      "/api/habits",
      "POST",
      { ...createHardHabitPayload(), goalText: "g".repeat(81) },
      cookie,
    );
    expect(tooLongGoal.status).toBe(400);

    const tooLongNote = await apiRequest(
      "/api/habits",
      "POST",
      { ...createHardHabitPayload(), goalNote: "n".repeat(281) },
      cookie,
    );
    expect(tooLongNote.status).toBe(400);

    const created = await apiRequest(
      "/api/habits",
      "POST",
      createHardHabitPayload(),
      cookie,
    );
    expect(created.status).toBe(201);
    const body = (await created.json()) as {
      habit: { id: string; goalText: string; goalNote: string };
    };
    expect(body.habit).toMatchObject({
      goalText: "Build a steady reading practice",
      goalNote: "Read a few pages after breakfast.",
    });
    expect(
      database
        ?.prepare("SELECT goal_note FROM habits WHERE id = ?")
        .pluck()
        .get(body.habit.id),
    ).toBe("Read a few pages after breakfast.");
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
