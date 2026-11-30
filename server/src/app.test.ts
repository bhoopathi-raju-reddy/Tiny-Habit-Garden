import { createServer, type Server } from "node:http";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase, type SqliteDatabase } from "./database.js";

let server: Server | undefined;
let database: SqliteDatabase | undefined;
let buildDirectory: string | undefined;

afterEach(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => (error ? reject(error) : resolve()));
    });
  }
  database?.close();
  if (buildDirectory) {
    rmSync(buildDirectory, { recursive: true, force: true });
  }
  server = undefined;
  database = undefined;
  buildDirectory = undefined;
});

describe("production web fallback", () => {
  it("serves static files and client routes without catching API paths", async () => {
    buildDirectory = mkdtempSync(join(tmpdir(), "tiny-habit-garden-build-"));
    mkdirSync(join(buildDirectory, "assets"));
    writeFileSync(
      join(buildDirectory, "index.html"),
      "<!doctype html><title>garden app</title>",
    );
    writeFileSync(join(buildDirectory, "assets", "app.js"), "window.ready=true");
    database = openDatabase(":memory:");
    server = createServer(createApp(database, {}, buildDirectory));
    await new Promise<void>((resolve) => {
      server?.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Test server did not start.");
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const route = await fetch(`${baseUrl}/garden`);
    expect(route.status).toBe(200);
    expect(await route.text()).toContain("<title>garden app</title>");

    const asset = await fetch(`${baseUrl}/assets/app.js`);
    expect(asset.status).toBe(200);
    expect(await asset.text()).toContain("window.ready=true");

    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: "ok" });

    const unknownApi = await fetch(`${baseUrl}/api/not-a-route`);
    expect(unknownApi.status).toBe(404);
    expect(await unknownApi.text()).not.toContain("<title>garden app</title>");
  });
});
