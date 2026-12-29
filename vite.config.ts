import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [cloudflare()],
  environments: {
    client: { build: { rollupOptions: { input: { index: "index.html", update: "update.html" } } } },
  },
});
