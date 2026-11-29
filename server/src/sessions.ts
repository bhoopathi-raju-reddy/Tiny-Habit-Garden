import { createHmac, randomBytes } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import type { SqliteDatabase } from "./database.js";
import { config } from "./config.js";
import { securityConfig } from "./securityConfig.js";

type SessionRecord = {
  user_id: string;
  expires_at: string;
  idle_expires_at: string;
};

function hashSessionId(sessionId: string): string {
  return createHmac("sha256", config.sessionSecret)
    .update(sessionId)
    .digest("hex");
}

export function getSessionCookie(request: Request): string | null {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;

  for (const cookie of cookieHeader.split(";")) {
    const separator = cookie.indexOf("=");
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() !== securityConfig.session.cookieName) {
      continue;
    }

    try {
      return decodeURIComponent(cookie.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function setSessionCookie(response: Response, sessionId: string): void {
  const flags = [
    `${securityConfig.session.cookieName}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(securityConfig.session.absoluteLifetimeMs / 1000)}`,
  ];
  if (config.isProduction) flags.push("Secure");
  response.setHeader("Set-Cookie", flags.join("; "));
}

export function clearSessionCookie(response: Response): void {
  const flags = [
    `${securityConfig.session.cookieName}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (config.isProduction) flags.push("Secure");
  response.setHeader("Set-Cookie", flags.join("; "));
}

export function revokeSession(database: SqliteDatabase, sessionId: string | null): void {
  if (!sessionId) return;
  database
    .prepare("DELETE FROM sessions WHERE id_hash = ?")
    .run(hashSessionId(sessionId));
}

export function createSession(
  database: SqliteDatabase,
  userId: string,
  now: number,
  isFirstVerifiedLogin: boolean,
): string {
  const sessionId = randomBytes(32).toString("base64url");
  database
    .prepare(
      `INSERT INTO sessions
        (id_hash, user_id, created_at, last_seen_at, expires_at, idle_expires_at,
         is_first_verified_login)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      hashSessionId(sessionId),
      userId,
      new Date(now).toISOString(),
      new Date(now).toISOString(),
      new Date(now + securityConfig.session.absoluteLifetimeMs).toISOString(),
      new Date(
        now + Math.min(
          securityConfig.session.idleLifetimeMs,
          securityConfig.session.absoluteLifetimeMs,
        ),
      ).toISOString(),
      Number(isFirstVerifiedLogin),
    );
  return sessionId;
}

export function removeExpiredSessions(database: SqliteDatabase): number {
  const now = new Date().toISOString();
  return database
    .prepare("DELETE FROM sessions WHERE expires_at <= ? OR idle_expires_at <= ?")
    .run(now, now).changes;
}

export function createRequireAuth(
  database: SqliteDatabase,
): RequestHandler {
  return (request, response, next) => {
    const sessionId = getSessionCookie(request);
    if (!sessionId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    const idHash = hashSessionId(sessionId);
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const session = database
      .prepare(
        `SELECT user_id, expires_at, idle_expires_at
         FROM sessions WHERE id_hash = ?`,
      )
      .get(idHash) as SessionRecord | undefined;

    if (
      !session ||
      Date.parse(session.expires_at) <= now ||
      Date.parse(session.idle_expires_at) <= now
    ) {
      database.prepare("DELETE FROM sessions WHERE id_hash = ?").run(idHash);
      clearSessionCookie(response);
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    const idleExpiry = new Date(
      Math.min(
        Date.parse(session.expires_at),
        now + securityConfig.session.idleLifetimeMs,
      ),
    ).toISOString();
    database
      .prepare(
        `UPDATE sessions SET last_seen_at = ?, idle_expires_at = ?
         WHERE id_hash = ?`,
      )
      .run(nowIso, idleExpiry, idHash);

    response.locals.userId = session.user_id;
    response.locals.sessionHash = idHash;
    next();
  };
}
