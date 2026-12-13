/// <reference types="vitest/config" />
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const WORK_MODULE = "virtual:work-projects";

/**
 * Private "Work projects" content lives OUTSIDE this repo (default ../private-notes/work), so git
 * never sees it. It is only bundled on your own machine: always in the dev server, and in a
 * production build only if you opt in with WORK_PROJECTS=on. Everywhere else (Vercel, CI) the
 * module is just `null`. WORK_PROJECTS=off hides it locally too.
 */
function workProjects(): Plugin {
  let dir = "";
  let enabled = false;
  return {
    name: "work-projects",
    config(_, { command, mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      dir = resolve(process.cwd(), env.WORK_PROJECTS_DIR || "../private-notes/work");
      const flag = (env.WORK_PROJECTS || "").toLowerCase();
      const wanted = flag === "on" || (command === "serve" && flag !== "off");
      enabled = wanted && existsSync(resolve(dir, "index.ts"));
      return {
        resolve: { alias: { "@app": resolve(process.cwd(), "src") } },
        server: enabled ? { fs: { allow: [process.cwd(), dir] } } : undefined,
      };
    },
    resolveId(id) {
      return id === WORK_MODULE ? `\0${WORK_MODULE}` : undefined;
    },
    load(id) {
      if (id !== `\0${WORK_MODULE}`) return undefined;
      return enabled
        ? `export { work as default } from ${JSON.stringify(resolve(dir, "index.ts"))};`
        : "export default null;";
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), workProjects()],
  // PGlite ships its own WASM and data files; pre-bundling would break their paths.
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  worker: { format: "es" },
  build: {
    rollupOptions: {
      output: {
        // Keep libraries in their own long-cached files, separate from app code.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          // Postgres (WASM) loads only when the Databases tab first runs SQL.
          if (id.includes("@electric-sql/pglite")) return undefined;
          return id.includes("motion") ? "motion" : "vendor";
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
