import { existsSync } from "node:fs";
import { resolve } from "node:path";
import express from "express";
import helmet from "helmet";
import { config } from "./config.js";
import type { SqliteDatabase } from "./database.js";
import { createAuthRouter, type AuthDependencies } from "./auth.js";
import { createHabitsRouter } from "./habitsApi.js";
import { securityConfig } from "./securityConfig.js";

export function createApp(
  database: SqliteDatabase,
  authDependencies: AuthDependencies = {},
  frontendDirectory: string | null = config.isProduction
    ? resolve(process.cwd(), "dist")
    : null,
) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(helmet());
  app.use((request, response, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      next();
      return;
    }

    const origin = request.get("origin");
    let requestOrigin: string | null = null;
    try {
      requestOrigin = origin
        ? new URL(origin).origin
        : new URL(`${request.protocol}://${request.get("host")}`).origin;
    } catch {
      requestOrigin = null;
    }

    if (requestOrigin !== config.appBaseUrl) {
      response.status(403).json({
        message: "This request could not be verified. Please reload and try again.",
      });
      return;
    }
    next();
  });
  const regularBodyParser = express.json({
    limit: securityConfig.requestBody.regularLimit,
    strict: true,
  });
  const importBodyParser = express.json({
    limit: securityConfig.requestBody.importLimit,
    strict: true,
  });
  app.use((request, response, next) => {
    const parser =
      request.path === "/api/habits/import"
        ? importBodyParser
        : regularBodyParser;
    parser(request, response, next);
  });

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  app.use("/api/auth", createAuthRouter(database, authDependencies));
  app.use("/api/habits", createHabitsRouter(database));
  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      next: express.NextFunction,
    ) => {
      if (response.headersSent) {
        next(error);
        return;
      }

      if (process.env.NODE_ENV !== "test") {
        if (config.isProduction) {
          console.error("API request failed.");
        } else {
          console.error(error);
        }
      }

      const errorStatus =
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
          ? error.status
          : 500;
      const message =
        errorStatus === 413
          ? "This request is too large. Please reduce its size and try again."
          : errorStatus === 400
            ? "This request body could not be read. Please check the information and try again."
            : "Something went wrong while tending your garden. Please try again.";
      response.status(errorStatus).json({ message });
    },
  );

  if (
    frontendDirectory &&
    existsSync(resolve(frontendDirectory, "index.html"))
  ) {
    const indexFile = resolve(frontendDirectory, "index.html");
    app.use(express.static(frontendDirectory, { index: false }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_request, response, next) => {
      response.sendFile(indexFile, (error) => {
        if (error) next(error);
      });
    });
  }

  return app;
}
