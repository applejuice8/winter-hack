// Plain Vite, run once per kind of entry. Content scripts cannot use ES module
// imports, so each one is bundled alone as an IIFE. CRXJS is not used.
import { build } from "vite";
import react from "@vitejs/plugin-react";

const watch = process.argv.includes("--watch") ? {} : null;
const outDir = process.env.OUT_DIR || "dist";
const base = { configFile: false, logLevel: "warn" };

await build({
  ...base,
  plugins: [react()],
  base: "./",
  build: {
    outDir, emptyOutDir: true, watch, modulePreload: false, chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: { popup: "popup.html", options: "options.html", background: "src/background/index.ts" },
      output: { entryFileNames: "[name].js", chunkFileNames: "chunks/[name].js", assetFileNames: "assets/[name][extname]" },
    },
  },
});

for (const name of ["main-world", "isolated"]) {
  await build({
    ...base,
    publicDir: false,
    build: {
      outDir, emptyOutDir: false, watch,
      lib: { entry: `src/content/${name}.ts`, formats: ["iife"], name: "PermissionLens", fileName: () => `${name}.js` },
    },
  });
}
console.log(`Built ${outDir}/. Load it from chrome://extensions with Developer mode on.`);
