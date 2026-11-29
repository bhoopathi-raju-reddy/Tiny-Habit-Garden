import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase, type SqliteDatabase } from "./database.js";
import { getTokenHash, type EmailTokenType } from "./emailTokens.js";
import { runMigrations } from "./migrations.js";
import { fileURLToPath } from "node:url";

const migrationDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
const appOrigin = "http://localhost:5173";
let database: SqliteDatabase | undefined;
let server: Server | undefined;
let baseUrl = "";
let sentLinks: Array<{
  email: string;
  type: EmailTokenType;
  token: string;
}> = [];

async function startTestServer(): Promise<void> {
  database = openDatabase(":memory:");
  runMigrations(database, migrationDirectory);
  sentLinks = [];
  server = createServer(
    createApp(database, {
      mailer: async (email, type, token) => {
        sentLinks.push({ email, type, token });
      },
    }),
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

async function request(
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
  sentLinks = [];
});

describe("verification and password reset routes", () => {
  it("verifies once, resets the password, and revokes existing sessions", async () => {
    await startTestServer();
    const email = "email-flow@example.com";
    const originalPassword = "A gentle garden 42";
    const signup = await request("/api/auth/signup", "POST", {
      email,
      password: originalPassword,
    });
    expect(signup.status).toBe(202);
    expect(sentLinks).toHaveLength(1);
    const verificationToken = sentLinks[0].token;
    expect(sentLinks[0].type).toBe("verify");

    const storedHash = database
      ?.prepare("SELECT token_hash FROM email_tokens WHERE type = 'verify'")
      .pluck()
      .get();
    expect(storedHash).toBe(getTokenHash(verificationToken));
    expect(storedHash).not.toBe(verificationToken);

    const verified = await request(
      "/api/auth/verification/confirm",
      "POST",
      { token: verificationToken },
    );
    expect(verified.status).toBe(200);
    expect(
      (
        await request(
          "/api/auth/verification/confirm",
          "POST",
          { token: verificationToken },
        )
      ).status,
    ).toBe(400);

    const login = await request("/api/auth/login", "POST", {
      email,
      password: originalPassword,
    });
    const sessionCookie = login.headers.get("set-cookie")?.split(";")[0];
    expect(login.status).toBe(200);
    expect(await login.json()).toMatchObject({
      user: { firstVerifiedSignIn: true, emailVerified: true },
    });
    expect(sessionCookie).toContain("tiny_habit_session=");

    const forgot = await request("/api/auth/password/forgot", "POST", {
      email,
    });
    expect(forgot.status).toBe(202);
    const resetToken = sentLinks.find((link) => link.type === "reset")?.token;
    expect(resetToken).toBeTruthy();

    const newPassword = "A new gentle garden 57";
    const reset = await request("/api/auth/password/reset", "POST", {
      token: resetToken,
      password: newPassword,
    });
    expect(reset.status).toBe(200);
    expect(reset.headers.get("set-cookie")).toBeNull();
    expect(
      (
        await request("/api/auth/me", "GET", undefined, sessionCookie)
      ).status,
    ).toBe(401);
    expect(
      (
        await request("/api/auth/password/reset", "POST", {
          token: resetToken,
          password: "Another gentle garden 96",
        })
      ).status,
    ).toBe(400);

    expect(
      (
        await request("/api/auth/login", "POST", {
          email,
          password: originalPassword,
        })
      ).status,
    ).toBe(401);
    const newLogin = await request("/api/auth/login", "POST", {
      email,
      password: newPassword,
    });
    expect(newLogin.status).toBe(200);
    expect(await newLogin.json()).toMatchObject({
      user: { firstVerifiedSignIn: false },
    });
  });

  it("resending verification makes older email links unusable", async () => {
    await startTestServer();
    const email = "resend@example.com";
    await request("/api/auth/signup", "POST", {
      email,
      password: "A gentle garden 42",
    });
    const firstToken = sentLinks[0].token;
    await request("/api/auth/verification/resend", "POST", { email });
    const secondToken = sentLinks[1].token;

    expect(
      (
        await request("/api/auth/verification/confirm", "POST", {
          token: firstToken,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request("/api/auth/verification/confirm", "POST", {
          token: secondToken,
        })
      ).status,
    ).toBe(200);
  });
});
