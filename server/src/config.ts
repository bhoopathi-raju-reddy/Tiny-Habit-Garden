import "dotenv/config";

function requiredProductionValue(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required production environment variable: ${name}`);
  }
  return value;
}

function getTrustProxy(): boolean | number | string {
  const value = process.env.TRUST_PROXY?.trim() ?? "false";
  if (value === "true") return true;
  if (value === "false" || value === "") return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}

const isProduction = process.env.NODE_ENV === "production";

const sessionSecret = isProduction
  ? requiredProductionValue("SESSION_SECRET")
  : process.env.SESSION_SECRET || "development-only-session-secret";

if (isProduction && sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
}

const appBaseUrl = isProduction
  ? requiredProductionValue("APP_BASE_URL")
  : process.env.APP_BASE_URL || "http://localhost:5173";

let parsedAppBaseUrl: URL;
try {
  parsedAppBaseUrl = new URL(appBaseUrl);
} catch {
  throw new Error("APP_BASE_URL must be an absolute URL.");
}

if (isProduction) {
  if (parsedAppBaseUrl.protocol !== "https:") {
    throw new Error("APP_BASE_URL must use HTTPS in production.");
  }
  requiredProductionValue("SMTP_HOST");
  requiredProductionValue("SMTP_USER");
  requiredProductionValue("SMTP_PASS");
  requiredProductionValue("SMTP_FROM");
  const smtpPort = Number(process.env.SMTP_PORT);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid port in production.");
  }
}

export const config = {
  appBaseUrl: parsedAppBaseUrl.origin,
  databasePath:
    process.env.DATABASE_PATH || "./data/tiny-habit-garden.sqlite",
  isProduction,
  port: Number(process.env.PORT || 3001),
  sessionSecret,
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM,
  },
  trustProxy: getTrustProxy(),
};
