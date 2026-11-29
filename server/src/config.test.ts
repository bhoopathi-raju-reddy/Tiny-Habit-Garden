import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function runProductionConfig(
  overrides: Record<string, string>,
): ReturnType<typeof spawnSync> {
  return spawnSync(
    process.execPath,
    ["--import", "tsx", "-e", "import './server/src/config.ts'"],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "production",
        SESSION_SECRET: "",
        APP_BASE_URL: "",
        SMTP_HOST: "",
        SMTP_PORT: "",
        SMTP_USER: "",
        SMTP_PASS: "",
        SMTP_FROM: "",
        ...overrides,
      },
    },
  );
}

describe("production configuration", () => {
  it("fails fast when required secrets or SMTP settings are missing", () => {
    const missingSecret = runProductionConfig({});
    expect(missingSecret.status).not.toBe(0);
    expect(missingSecret.stderr).toContain(
      "Missing required production environment variable: SESSION_SECRET",
    );

    const missingAppUrl = runProductionConfig({
      SESSION_SECRET: "a-production-secret-with-at-least-32-characters",
    });
    expect(missingAppUrl.status).not.toBe(0);
    expect(missingAppUrl.stderr).toContain(
      "Missing required production environment variable: APP_BASE_URL",
    );

    const missingSmtp = runProductionConfig({
      SESSION_SECRET: "a-production-secret-with-at-least-32-characters",
      APP_BASE_URL: "https://garden.example.com",
    });
    expect(missingSmtp.status).not.toBe(0);
    expect(missingSmtp.stderr).toContain(
      "Missing required production environment variable: SMTP_HOST",
    );
  });

  it("requires HTTPS for the configured production application origin", () => {
    const insecureUrl = runProductionConfig({
      SESSION_SECRET: "a-production-secret-with-at-least-32-characters",
      APP_BASE_URL: "http://garden.example.com",
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "mailer",
      SMTP_PASS: "test-password",
      SMTP_FROM: "garden@example.com",
    });
    expect(insecureUrl.status).not.toBe(0);
    expect(insecureUrl.stderr).toContain(
      "APP_BASE_URL must use HTTPS in production.",
    );
  });
});
