import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "booktruck",
    compatibilityDate: "2026-12-17",
    entrypoint,
    // "/" goes through the Worker so link previews can name the current stop.
    assets: { runWorkerFirst: ["/", "/index.html", "/api/*"] },
    observability: { enabled: true, logs: { enabled: true } },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "booktruck" }),
      OWNER_KEY: bindings.secret(),
      LIMIT: bindings.rateLimit({ namespace: "4101", simple: { limit: 10, period: 60 } }),
    },
  },
});
