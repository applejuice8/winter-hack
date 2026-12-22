import { crx } from "@crxjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import manifest from "./manifest.config.ts";

export default defineConfig(({ mode }) => ({
  // The extension plugin is only for builds. Unit tests run plain modules.
  plugins: mode === "test" ? [] : [react(), crx({ manifest })],
  // The tracker list is bundled, so one large file is expected.
  build: { target: "chrome120", chunkSizeWarningLimit: 1000 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));
