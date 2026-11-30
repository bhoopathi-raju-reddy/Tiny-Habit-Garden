import { loadEnv } from "vite";
import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  return {
    base: env.VITE_BASE || "/",
    plugins: [react()],
    server: {
      proxy: {
        "/api": "http://localhost:3001",
      },
    },
    test: {
      exclude: [...configDefaults.exclude, "server/dist/**"],
    },
  };
});
