import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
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

async function post(path: string, body: unknown, origin = appOrigin) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
    },
    body: JSON.stringify(body),
  });
}

async function createVerifiedAccount(): Promise<string> {
  await post("/api/auth/signup", {
    email: "garden@example.com",
    password: "A gentle garden 42",
  });
  database
    ?.prepare("UPDATE users SET email_verified_at = ? WHERE email_normalized = ?")
    .run(new Date().toISOString(), "garden@example.com");
  return "garden@example.com";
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

describe("authentication sessions", () => {
  it("hashes passwords and requires verification before creating a session", async () => {
    await startTestServer();
    const signup = await post("/api/auth/signup", {
      email: "Garden@Example.com",
      password: "A gentle garden 42",
    });
    expect(signup.status).toBe(202);

    const storedHash = database
      ?.prepare("SELECT password_hash FROM users WHERE email_normalized = ?")
      .pluck()
      .get("garden@example.com");
    expect(storedHash).toMatch(/^scrypt\$32768\$8\$1\$/);

    const unverifiedLogin = await post("/api/auth/login", {
      email: "garden@example.com",
      password: "A gentle garden 42",
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.headers.get("set-cookie")).toBeNull();
  });

  it("rotates the session cookie on login and rejects the previous session after logout", async () => {
    await startTestServer();
    await createVerifiedAccount();

    const firstLogin = await post("/api/auth/login", {
      email: "garden@example.com",
      password: "A gentle garden 42",
    });
    const firstCookie = firstLogin.headers.get("set-cookie")?.split(";")[0];
    expect(firstLogin.status).toBe(200);
    expect(firstCookie).toContain("tiny_habit_session=");
    expect(firstLogin.headers.get("set-cookie")).toContain("HttpOnly");
    expect(firstLogin.headers.get("set-cookie")).toContain("SameSite=Lax");

    const secondLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: appOrigin,
        cookie: firstCookie ?? "",
      },
      body: JSON.stringify({
        email: "garden@example.com",
        password: "A gentle garden 42",
      }),
    });
    const secondCookie = secondLogin.headers.get("set-cookie")?.split(";")[0];
    expect(secondCookie).not.toBe(firstCookie);

    const oldSession = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: firstCookie ?? "" },
    });
    expect(oldSession.status).toBe(401);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { origin: appOrigin, cookie: secondCookie ?? "" },
    });
    expect(logout.status).toBe(204);
    const loggedOut = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: secondCookie ?? "" },
    });
    expect(loggedOut.status).toBe(401);
  });

  it("rejects state-changing requests from an untrusted Origin and expired sessions", async () => {
    await startTestServer();
    const badOrigin = await post(
      "/api/auth/signup",
      {
        email: "blocked@example.com",
        password: "A gentle garden 42",
      },
      "https://not-our-site.example",
    );
    expect(badOrigin.status).toBe(403);
    expect(
      database
        ?.prepare("SELECT count(*) AS count FROM users")
        .get(),
    ).toEqual({ count: 0 });

    await createVerifiedAccount();
    const login = await post("/api/auth/login", {
      email: "garden@example.com",
      password: "A gentle garden 42",
    });
    const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
    database
      ?.prepare("UPDATE sessions SET expires_at = ?")
      .run("2000-01-01T00:00:00.000Z");
    const expired = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie },
    });
    expect(expired.status).toBe(401);

    const idleLogin = await post("/api/auth/login", {
      email: "garden@example.com",
      password: "A gentle garden 42",
    });
    const idleCookie = idleLogin.headers.get("set-cookie")?.split(";")[0] ?? "";
    database
      ?.prepare("UPDATE sessions SET idle_expires_at = ?")
      .run("2000-01-01T00:00:00.000Z");
    const expiredIdleSession = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: idleCookie },
    });
    expect(expiredIdleSession.status).toBe(401);
  });

  it("adds security headers and returns a friendly error for oversized JSON", async () => {
    await startTestServer();
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.headers.get("x-content-type-options")).toBe("nosniff");
    expect(health.headers.get("x-powered-by")).toBeNull();

    const oversized = await post("/api/auth/signup", {
      email: "large@example.com",
      password: "A gentle garden 42",
      extra: "x".repeat(17 * 1024),
    });
    expect(oversized.status).toBe(413);
    expect(await oversized.json()).toEqual({
      message: "This request is too large. Please reduce its size and try again.",
    });
  });
});
