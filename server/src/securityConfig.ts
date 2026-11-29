const minute = 60 * 1000;
const hour = 60 * minute;
const day = 24 * hour;

export const securityConfig = {
  password: {
    minimumLength: 10,
    maximumLength: 128,
    scrypt: {
      N: 32768,
      r: 8,
      p: 1,
      keyLength: 64,
      maxmem: 64 * 1024 * 1024,
    },
  },
  session: {
    cookieName: "tiny_habit_session",
    absoluteLifetimeMs: 30 * day,
    idleLifetimeMs: 7 * day,
    cleanupIntervalMs: 24 * hour,
  },
  emailToken: {
    verificationLifetimeMs: 24 * hour,
    resetLifetimeMs: 30 * minute,
  },
  rateLimits: {
    loginPair: { limit: 5, windowMs: 15 * minute },
    loginIp: { limit: 30, windowMs: 15 * minute },
    signupIp: { limit: 10, windowMs: hour },
    signupEmail: { limit: 3, windowMs: hour },
    resendIp: { limit: 10, windowMs: hour },
    resendEmail: { limit: 3, windowMs: hour },
    forgotIp: { limit: 10, windowMs: hour },
    forgotEmail: { limit: 3, windowMs: hour },
    testLimit: 10000,
    testWindowMs: hour,
    maximumBuckets: 10000,
  },
  requestBody: {
    regularLimit: "16kb",
    importLimit: "512kb",
  },
  habits: {
    maximumPerUser: 100,
    maximumCompletionsPerHabit: 3700,
    maximumImportedCompletions: 10000,
  },
} as const;
