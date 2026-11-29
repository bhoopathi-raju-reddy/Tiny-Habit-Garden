import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { Request, Response } from "express";
import type { SqliteDatabase } from "./database.js";
import {
  consumePasswordResetToken,
  consumeVerificationToken,
  createEmailToken,
} from "./emailTokens.js";
import { sendAuthLink, type AuthLinkMailer } from "./mailer.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import {
  getAuthRateLimits,
  InMemoryRateLimiter,
  rateLimitResponse,
  type AuthRateLimits,
  type RateLimitRule,
} from "./rateLimits.js";
import {
  clearSessionCookie,
  createRequireAuth,
  createSession,
  getSessionCookie,
  revokeSession,
  setSessionCookie,
} from "./sessions.js";

const genericLoginMessage = "Email or password is incorrect.";
const signupResponseMessage =
  "If an account can be created for this email, we'll send a verification link.";
const genericEmailRequestMessage =
  "If an account exists for this email, we'll send a link with next steps.";

export type AuthDependencies = {
  mailer?: AuthLinkMailer;
  rateLimiter?: InMemoryRateLimiter;
  rateLimits?: AuthRateLimits;
};

type AccountRecord = {
  id: string;
  email: string;
  email_verified_at: string | null;
  guest_imported_at: string | null;
  password_hash: string;
};

type Credentials = {
  email: string;
  emailNormalized: string;
  password: string;
};

function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return null;
  }
  return email;
}

function parseCredentials(body: unknown): Credentials | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }

  const record = body as Record<string, unknown>;
  const email = parseEmail(record.email);
  if (typeof record.password !== "string") return null;

  const passwordLength = Array.from(record.password).length;
  if (
    passwordLength < 10 ||
    passwordLength > 128 ||
    !email
  ) {
    return null;
  }

  return { email, emailNormalized: email, password: record.password };
}

function sendCredentialError(response: Response): void {
  response.status(401).json({ message: genericLoginMessage });
}

function createAuthRouter(
  database: SqliteDatabase,
  dependencies: AuthDependencies = {},
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(database);
  const mailer = dependencies.mailer ?? sendAuthLink;
  const rateLimiter = dependencies.rateLimiter ?? new InMemoryRateLimiter();
  const rateLimits = dependencies.rateLimits ?? getAuthRateLimits();

  function getEmailFromBody(body: unknown): string | null {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return null;
    }
    return parseEmail((body as Record<string, unknown>).email);
  }

  function acquire(
    response: Response,
    rules: RateLimitRule[],
  ): (() => void) | null {
    const release = rateLimiter.acquire(rules);
    if (!release) rateLimitResponse(response);
    return release;
  }

  function ipRule(prefix: string, ip: string, rule: { limit: number; windowMs: number }) {
    return { key: `${prefix}:ip:${ip}`, ...rule };
  }

  function emailRule(
    prefix: string,
    email: string,
    rule: { limit: number; windowMs: number },
  ) {
    return { key: `${prefix}:email:${email}`, ...rule };
  }

  function getClientIp(request: Request): string {
    return request.ip || request.socket.remoteAddress || "unknown";
  }

  router.post("/signup", async (request, response) => {
    const email = getEmailFromBody(request.body);
    const rules: RateLimitRule[] = [
      ipRule("signup", getClientIp(request), rateLimits.signupIp),
    ];
    if (email) {
      rules.push(emailRule("signup", email, rateLimits.signupEmail));
    }
    if (!acquire(response, rules)) return;

    const credentials = parseCredentials(request.body);
    if (!credentials) {
      response.status(400).json({
        message: "Enter a valid email and a password between 10 and 128 characters.",
      });
      return;
    }

    const passwordHash = await hashPassword(credentials.password);
    const result = database
      .prepare(
        `INSERT INTO users
          (id, email, email_normalized, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(email_normalized) DO NOTHING`,
      )
      .run(
        randomUUID(),
        credentials.email,
        credentials.emailNormalized,
        passwordHash,
        new Date().toISOString(),
      );

    if (result.changes === 1) {
      const userId = database
        .prepare("SELECT id FROM users WHERE email_normalized = ?")
        .pluck()
        .get(credentials.emailNormalized) as string;
      const token = createEmailToken(database, userId, "verify");
      await mailer(credentials.email, "verify", token);
    }

    response.status(202).json({ message: signupResponseMessage });
  });

  router.post("/login", async (request, response) => {
    const body =
      typeof request.body === "object" && request.body !== null
        ? (request.body as Record<string, unknown>)
        : {};
    const email = parseEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    const release = acquire(response, [
      {
        key: `login:pair:${getClientIp(request)}:${email ?? "invalid"}`,
        ...rateLimits.loginPair,
      },
      ipRule("login", getClientIp(request), rateLimits.loginIp),
    ]);
    if (!release) return;

    const account = email
      ? (database
          .prepare(
            `SELECT id, email, email_verified_at, guest_imported_at, password_hash
             FROM users WHERE email_normalized = ?`,
          )
          .get(email) as AccountRecord | undefined)
      : undefined;

    const validPassword = await verifyPassword(
      password,
      account?.password_hash ?? null,
    );
    if (!account || !validPassword) {
      sendCredentialError(response);
      return;
    }

    if (!account.email_verified_at) {
      response.status(403).json({
        message: "Please verify your email before signing in.",
        canResendVerification: true,
      });
      return;
    }

    revokeSession(database, getSessionCookie(request));
    const loginAt = Date.now();
    let firstVerifiedSignIn = false;
    const sessionId = database
      .transaction(() => {
        const firstLogin = database
          .prepare(
            `UPDATE users SET first_verified_login_at = ?
             WHERE id = ? AND first_verified_login_at IS NULL`,
          )
          .run(new Date(loginAt).toISOString(), account.id).changes === 1;
        firstVerifiedSignIn = firstLogin;
        return createSession(database, account.id, loginAt, firstLogin);
      })
      .immediate();
    release();
    setSessionCookie(response, sessionId);
    response.json({
      user: {
        id: account.id,
        email: account.email,
        emailVerified: true,
        guestImportedAt: account.guest_imported_at,
        firstVerifiedSignIn,
      },
    });
  });

  router.post("/logout", (request, response) => {
    revokeSession(database, getSessionCookie(request));
    clearSessionCookie(response);
    response.status(204).end();
  });

  router.post("/verification/resend", async (request, response) => {
    const body =
      typeof request.body === "object" && request.body !== null
        ? (request.body as Record<string, unknown>)
        : {};
    const email = parseEmail(body.email);
    const rules: RateLimitRule[] = [
      ipRule("resend", getClientIp(request), rateLimits.resendIp),
    ];
    if (email) {
      rules.push(emailRule("resend", email, rateLimits.resendEmail));
    }
    if (!acquire(response, rules)) return;

    const account = email
      ? (database
          .prepare(
            `SELECT id, email_verified_at FROM users
             WHERE email_normalized = ?`,
          )
          .get(email) as
          | { id: string; email_verified_at: string | null }
          | undefined)
      : undefined;

    if (account && !account.email_verified_at && email) {
      const token = createEmailToken(database, account.id, "verify");
      await mailer(email, "verify", token);
    }
    response.status(202).json({ message: genericEmailRequestMessage });
  });

  router.post("/password/forgot", async (request, response) => {
    const body =
      typeof request.body === "object" && request.body !== null
        ? (request.body as Record<string, unknown>)
        : {};
    const email = parseEmail(body.email);
    const rules: RateLimitRule[] = [
      ipRule("forgot", getClientIp(request), rateLimits.forgotIp),
    ];
    if (email) {
      rules.push(emailRule("forgot", email, rateLimits.forgotEmail));
    }
    if (!acquire(response, rules)) return;

    const account = email
      ? (database
          .prepare(
            `SELECT id FROM users WHERE email_normalized = ?
             AND email_verified_at IS NOT NULL`,
          )
          .get(email) as { id: string } | undefined)
      : undefined;

    if (account && email) {
      const token = createEmailToken(database, account.id, "reset");
      await mailer(email, "reset", token);
    }
    response.status(202).json({ message: genericEmailRequestMessage });
  });

  router.post("/password/reset", async (request, response) => {
    const body =
      typeof request.body === "object" && request.body !== null
        ? (request.body as Record<string, unknown>)
        : {};
    const token = typeof body.token === "string" ? body.token : "";
    const password = typeof body.password === "string" ? body.password : "";
    const passwordLength = Array.from(password).length;
    if (passwordLength < 10 || passwordLength > 128) {
      response.status(400).json({
        message: "Choose a password between 10 and 128 characters.",
      });
      return;
    }

    const passwordHash = await hashPassword(password);
    const reset = consumePasswordResetToken(database, token, passwordHash);
    if (!reset) {
      response.status(400).json({
        message: "This link is invalid or expired. Request a new one to continue.",
      });
      return;
    }
    response.json({
      message: "Your password has been updated. You can now sign in.",
    });
  });

  router.post("/verification/confirm", (request, response) => {
    const token =
      typeof request.body?.token === "string" ? request.body.token : "";
    if (!consumeVerificationToken(database, token)) {
      response.status(400).json({
        message: "This link is invalid or expired. Request a new one to continue.",
      });
      return;
    }
    response.json({ message: "Your email is verified. You can now sign in." });
  });

  router.get("/me", requireAuth, (_request, response) => {
    const sessionHash = response.locals.sessionHash;
    if (!sessionHash) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    const account = database
      .prepare(
        `SELECT u.id, u.email, u.email_verified_at, u.guest_imported_at,
                s.is_first_verified_login
         FROM users u
         JOIN sessions s ON s.user_id = u.id
         WHERE u.id = ? AND s.id_hash = ?`,
      )
      .get(response.locals.userId, sessionHash) as
      | (Omit<AccountRecord, "password_hash"> & {
          is_first_verified_login: number;
        })
      | undefined;

    if (!account) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    response.json({
      user: {
        id: account.id,
        email: account.email,
        emailVerified: Boolean(account.email_verified_at),
        guestImportedAt: account.guest_imported_at,
        firstVerifiedSignIn:
          account.is_first_verified_login === 1 &&
          account.guest_imported_at === null,
      },
    });
  });

  return router;
}

export { createAuthRouter, parseEmail, parseCredentials };
