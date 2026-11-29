import { securityConfig } from "./securityConfig.js";

export type RateLimitRule = {
  key: string;
  limit: number;
  windowMs: number;
};

type Bucket = {
  count: number;
  expiresAt: number;
};

export type AuthRateLimits = {
  loginPair: { limit: number; windowMs: number };
  loginIp: { limit: number; windowMs: number };
  signupIp: { limit: number; windowMs: number };
  signupEmail: { limit: number; windowMs: number };
  resendIp: { limit: number; windowMs: number };
  resendEmail: { limit: number; windowMs: number };
  forgotIp: { limit: number; windowMs: number };
  forgotEmail: { limit: number; windowMs: number };
};

export function getAuthRateLimits(
  isTest = process.env.NODE_ENV === "test",
): AuthRateLimits {
  if (!isTest) {
    const {
      loginPair,
      loginIp,
      signupIp,
      signupEmail,
      resendIp,
      resendEmail,
      forgotIp,
      forgotEmail,
    } = securityConfig.rateLimits;
    return {
      loginPair,
      loginIp,
      signupIp,
      signupEmail,
      resendIp,
      resendEmail,
      forgotIp,
      forgotEmail,
    };
  }

  const testRule = {
    limit: securityConfig.rateLimits.testLimit,
    windowMs: securityConfig.rateLimits.testWindowMs,
  };
  return {
    loginPair: testRule,
    loginIp: testRule,
    signupIp: testRule,
    signupEmail: testRule,
    resendIp: testRule,
    resendEmail: testRule,
    forgotIp: testRule,
    forgotEmail: testRule,
  };
}

export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly maximumBuckets = securityConfig.rateLimits.maximumBuckets,
    private readonly clock: () => number = Date.now,
  ) {}

  acquire(rules: RateLimitRule[]): (() => void) | null {
    const now = this.clock();
    this.removeExpired(now);

    for (const rule of rules) {
      const bucket = this.buckets.get(rule.key);
      if (bucket && bucket.expiresAt > now && bucket.count >= rule.limit) {
        return null;
      }
    }

    const missingBuckets = rules.filter(
      (rule) => !this.buckets.has(rule.key),
    ).length;
    if (this.buckets.size + missingBuckets > this.maximumBuckets) return null;

    const reservations = rules.map((rule) => {
      const existing = this.buckets.get(rule.key);
      const bucket =
        existing && existing.expiresAt > now
          ? existing
          : { count: 0, expiresAt: now + rule.windowMs };
      bucket.count += 1;
      this.buckets.set(rule.key, bucket);
      return { key: rule.key, bucket };
    });

    let released = false;
    return () => {
      if (released) return;
      released = true;
      for (const reservation of reservations) {
        const current = this.buckets.get(reservation.key);
        if (current !== reservation.bucket) continue;
        current.count -= 1;
        if (current.count <= 0) this.buckets.delete(reservation.key);
      }
    };
  }

  private removeExpired(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.expiresAt <= now) this.buckets.delete(key);
    }
  }
}

export function rateLimitResponse(
  response: {
    status(code: number): { json(body: unknown): unknown };
  },
): void {
  response.status(429).json({
    message: "Please try again in a few minutes.",
  });
}
