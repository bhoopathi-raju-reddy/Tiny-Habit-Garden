import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase, type SqliteDatabase } from "./database.js";
import { runMigrations } from "./migrations.js";
import type { AuthRateLimits } from "./rateLimits.js";
import { fileURLToPath } from "node:url";

const migrationDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
const appOrigin = "http://localhost:5173";
const generousRule = { limit: 100, windowMs: 60_000 };
let database: SqliteDatabase | undefined;
let server: Server | undefined;
let baseUrl = "";

function makeRateLimits(
  overrides: Partial<AuthRateLimits> = {},
): AuthRateLimits {
  return {
    loginPair: { ...generousRule },
    loginIp: { ...generousRule },
    signupIp: { ...generousRule },
    signupEmail: { ...generousRule },
    resendIp: { ...generousRule },
    resendEmail: { ...generousRule },
    forgotIp: { ...generousRule },
    forgotEmail: { ...generousRule },
    ...overrides,
  };
}

async function startTestServer(rateLimits = makeRateLimits()): Promise<void> {
  database = openDatabase(":memory:");
  runMigrations(database, migrationDirectory);
  server = createServer(
    createApp(database, {
      mailer: async () => undefined,
      rateLimits,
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

async function post(path: string, body: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: appOrigin,
    },
    body: JSON.stringify(body),
  });
}

async function createVerifiedAccount(): Promise<void> {
  await post("/api/auth/signup", {
    email: "garden@example.com",
    password: "A gentle garden 42",
  });
  database
    ?.prepare("UPDATE users SET email_verified_at = ? WHERE email_normalized = ?")
    .run(new Date().toISOString(), "garden@example.com");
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

describe("authentication rate limits", () => {
  it("returns a friendly 429 after the configured signup IP limit", async () => {
    await startTestServer(
      makeRateLimits({ signupIp: { limit: 1, windowMs: 60_000 } }),
    );
    const first = await post("/api/auth/signup", {
      email: "one@example.com",
      password: "A gentle garden 42",
    });
    const second = await post("/api/auth/signup", {
      email: "two@example.com",
      password: "A gentle garden 42",
    });

    expect(first.status).toBe(202);
    expect(second.status).toBe(429);
    expect(await second.json()).toEqual({
      message: "Please try again in a few minutes.",
    });
  });

  it("also enforces signup limits by normalized email", async () => {
    await startTestServer(
      makeRateLimits({ signupEmail: { limit: 1, windowMs: 60_000 } }),
    );
    const request = {
      email: "same@example.com",
      password: "A gentle garden 42",
    };
    expect((await post("/api/auth/signup", request)).status).toBe(202);
    expect((await post("/api/auth/signup", request)).status).toBe(429);
  });

  it("limits failed login attempts", async () => {
    await startTestServer(
      makeRateLimits({ loginPair: { limit: 1, windowMs: 60_000 } }),
    );
    const failedLogin = {
      email: "unknown@example.com",
      password: "A gentle garden 42",
    };
    expect((await post("/api/auth/login", failedLogin)).status).toBe(401);
    expect((await post("/api/auth/login", failedLogin)).status).toBe(429);
  });

  it("does not count successful login attempts", async () => {
    await startTestServer(
      makeRateLimits({ loginPair: { limit: 1, windowMs: 60_000 } }),
    );
    await createVerifiedAccount();
    const validLogin = {
      email: "garden@example.com",
      password: "A gentle garden 42",
    };
    expect((await post("/api/auth/login", validLogin)).status).toBe(200);
    expect((await post("/api/auth/login", validLogin)).status).toBe(200);
  });

  it("uses the same responses for known and unknown emails", async () => {
    await startTestServer();
    await post("/api/auth/signup", {
      email: "known@example.com",
      password: "A gentle garden 42",
    });
    const existingSignup = await post("/api/auth/signup", {
      email: "known@example.com",
      password: "A gentle garden 42",
    });
    const newSignup = await post("/api/auth/signup", {
      email: "unknown@example.com",
      password: "A gentle garden 42",
    });
    expect(existingSignup.status).toBe(newSignup.status);
    expect(await existingSignup.json()).toEqual(await newSignup.json());

    const resendExisting = await post("/api/auth/verification/resend", {
      email: "known@example.com",
    });
    const resendUnknown = await post("/api/auth/verification/resend", {
      email: "absent@example.com",
    });
    expect(resendExisting.status).toBe(resendUnknown.status);
    expect(await resendExisting.json()).toEqual(await resendUnknown.json());

    database
      ?.prepare("UPDATE users SET email_verified_at = ? WHERE email_normalized = ?")
      .run(new Date().toISOString(), "known@example.com");
    const forgotExisting = await post("/api/auth/password/forgot", {
      email: "known@example.com",
    });
    const forgotUnknown = await post("/api/auth/password/forgot", {
      email: "absent@example.com",
    });
    expect(forgotExisting.status).toBe(forgotUnknown.status);
    expect(await forgotExisting.json()).toEqual(await forgotUnknown.json());

    const wrongPassword = await post("/api/auth/login", {
      email: "known@example.com",
      password: "A gentle garden 43",
    });
    const unknownLogin = await post("/api/auth/login", {
      email: "absent@example.com",
      password: "A gentle garden 42",
    });
    expect(wrongPassword.status).toBe(401);
    expect(unknownLogin.status).toBe(401);
    expect(await wrongPassword.json()).toEqual(await unknownLogin.json());
  });
});
