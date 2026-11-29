import { createHash, randomBytes } from "node:crypto";
import type { SqliteDatabase } from "./database.js";
import { securityConfig } from "./securityConfig.js";

export type EmailTokenType = "verify" | "reset";

type TokenRecord = {
  user_id: string;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isTokenShapeValid(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function createEmailToken(
  database: SqliteDatabase,
  userId: string,
  type: EmailTokenType,
  now = new Date(),
): string {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const createdAt = now.toISOString();
  const lifetime =
    type === "verify"
      ? securityConfig.emailToken.verificationLifetimeMs
      : securityConfig.emailToken.resetLifetimeMs;

  database.transaction(() => {
    database
      .prepare(
        `UPDATE email_tokens SET used_at = ?
         WHERE user_id = ? AND type = ? AND used_at IS NULL`,
      )
      .run(createdAt, userId, type);
    database
      .prepare(
        `INSERT INTO email_tokens
          (token_hash, type, user_id, expires_at, used_at, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`,
      )
      .run(
        tokenHash,
        type,
        userId,
        new Date(now.getTime() + lifetime).toISOString(),
        createdAt,
      );
  }).immediate();

  return token;
}

export function consumeVerificationToken(
  database: SqliteDatabase,
  token: string,
  now = new Date(),
): boolean {
  if (!isTokenShapeValid(token)) return false;
  const tokenHash = hashToken(token);
  const nowIso = now.toISOString();

  return database.transaction(() => {
    const record = database
      .prepare(
        `SELECT user_id FROM email_tokens
         WHERE token_hash = ? AND type = 'verify'
           AND used_at IS NULL AND expires_at > ?`,
      )
      .get(tokenHash, nowIso) as TokenRecord | undefined;
    if (!record) return false;

    const marked = database
      .prepare(
        `UPDATE email_tokens SET used_at = ?
         WHERE token_hash = ? AND type = 'verify'
           AND used_at IS NULL AND expires_at > ?`,
      )
      .run(nowIso, tokenHash, nowIso);
    if (marked.changes !== 1) return false;

    const verified = database
      .prepare(
        `UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?)
         WHERE id = ?`,
      )
      .run(nowIso, record.user_id);
    return verified.changes === 1;
  }).immediate();
}

export function consumePasswordResetToken(
  database: SqliteDatabase,
  token: string,
  passwordHash: string,
  now = new Date(),
): boolean {
  if (!isTokenShapeValid(token)) return false;
  const tokenHash = hashToken(token);
  const nowIso = now.toISOString();

  return database.transaction(() => {
    const record = database
      .prepare(
        `SELECT user_id FROM email_tokens
         WHERE token_hash = ? AND type = 'reset'
           AND used_at IS NULL AND expires_at > ?`,
      )
      .get(tokenHash, nowIso) as TokenRecord | undefined;
    if (!record) return false;

    const marked = database
      .prepare(
        `UPDATE email_tokens SET used_at = ?
         WHERE token_hash = ? AND type = 'reset'
           AND used_at IS NULL AND expires_at > ?`,
      )
      .run(nowIso, tokenHash, nowIso);
    if (marked.changes !== 1) return false;

    const updated = database
      .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .run(passwordHash, record.user_id);
    if (updated.changes !== 1) {
      throw new Error("Reset token user no longer exists.");
    }

    database.prepare("DELETE FROM sessions WHERE user_id = ?").run(record.user_id);
    return true;
  }).immediate();
}

export function getTokenHash(token: string): string {
  return hashToken(token);
}
