import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmailSender } from "./mailer.js";
import { openDatabase, type SqliteDatabase } from "./database.js";
import {
  consumePasswordResetToken,
  consumeVerificationToken,
  createEmailToken,
  getTokenHash,
} from "./emailTokens.js";
import { securityConfig } from "./securityConfig.js";
import { runMigrations } from "./migrations.js";
import { fileURLToPath } from "node:url";

const migrationDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
let database: SqliteDatabase | undefined;

function createTestDatabase(): SqliteDatabase {
  database = openDatabase(":memory:");
  runMigrations(database, migrationDirectory);
  database
    .prepare(
      `INSERT INTO users
        (id, email, email_normalized, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      "user-1",
      "garden@example.com",
      "garden@example.com",
      "stored-hash",
      "2026-01-01T00:00:00.000Z",
    );
  return database;
}

afterEach(() => {
  database?.close();
  database = undefined;
});

describe("single-use email tokens", () => {
  it("verifies with a valid token once and rejects wrong-type or tampered tokens", () => {
    const db = createTestDatabase();
    const now = new Date("2026-01-10T12:00:00.000Z");
    const token = createEmailToken(db, "user-1", "verify", now);
    const storedHash = db
      .prepare("SELECT token_hash FROM email_tokens")
      .pluck()
      .get();
    expect(storedHash).toBe(getTokenHash(token));
    expect(storedHash).not.toBe(token);

    expect(
      consumePasswordResetToken(db, token, "new-password-hash", now),
    ).toBe(false);
    expect(consumeVerificationToken(db, `${token}tampered`, now)).toBe(false);
    expect(
      consumeVerificationToken(
        db,
        token,
        new Date(now.getTime() + securityConfig.emailToken.verificationLifetimeMs),
      ),
    ).toBe(false);
    const resetToken = createEmailToken(db, "user-1", "reset", now);
    expect(
      consumePasswordResetToken(
        db,
        resetToken,
        "expired-password-hash",
        new Date(now.getTime() + securityConfig.emailToken.resetLifetimeMs),
      ),
    ).toBe(false);
    expect(consumeVerificationToken(db, token, now)).toBe(true);
    expect(consumeVerificationToken(db, token, now)).toBe(false);
    expect(
      db.prepare("SELECT email_verified_at FROM users WHERE id = ?").pluck().get("user-1"),
    ).toBe(now.toISOString());
  });

  it("invalidates old tokens and revokes sessions in the password-reset transaction", () => {
    const db = createTestDatabase();
    const createdAt = new Date("2026-01-10T12:00:00.000Z");
    const oldToken = createEmailToken(db, "user-1", "reset", createdAt);
    const newToken = createEmailToken(
      db,
      "user-1",
      "reset",
      new Date(createdAt.getTime() + 1000),
    );
    expect(
      consumePasswordResetToken(db, oldToken, "new-password-hash", createdAt),
    ).toBe(false);

    db.prepare(
      `INSERT INTO sessions
        (id_hash, user_id, created_at, last_seen_at, expires_at, idle_expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      "session-hash",
      "user-1",
      createdAt.toISOString(),
      createdAt.toISOString(),
      "2026-02-01T00:00:00.000Z",
      "2026-01-20T00:00:00.000Z",
    );

    expect(
      consumePasswordResetToken(
        db,
        newToken,
        "updated-password-hash",
        new Date(createdAt.getTime() + 2000),
      ),
    ).toBe(true);
    expect(
      db.prepare("SELECT count(*) AS count FROM sessions").get(),
    ).toEqual({ count: 0 });
    expect(
      db.prepare("SELECT password_hash FROM users WHERE id = ?").pluck().get("user-1"),
    ).toBe("updated-password-hash");
    expect(
      consumePasswordResetToken(db, newToken, "another-hash", createdAt),
    ).toBe(false);
  });

  it("never logs email links when SMTP is configured for production", async () => {
    const logger = vi.fn();
    const sendMail = vi.fn(async () => undefined);
    const send = createEmailSender(
      {
        isProduction: true,
        smtp: {
          host: "smtp.example.com",
          port: 587,
          secure: false,
          user: "mailer",
          pass: "not-a-real-secret",
          from: "garden@example.com",
        },
      },
      logger,
      () => ({ sendMail }),
    );

    await send("garden@example.com", "verify", "private-token");
    expect(sendMail).toHaveBeenCalledOnce();
    expect(logger).not.toHaveBeenCalled();
  });
});
