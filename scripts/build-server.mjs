// Bundles server/handler.ts into server/.vercel/output, ready for `vercel deploy --prebuilt`.
import { mkdir, writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { build } from "vite";

const out = "server/.vercel/output";
const func = `${out}/functions/api/ai.func`;
await build({
  configFile: false, logLevel: "warn", publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: "server/handler.ts", outDir: func, emptyOutDir: true, target: "node22",
    rollupOptions: { external: [...builtinModules, /^node:/], output: { entryFileNames: "index.mjs", format: "es" } },
  },
});
await mkdir(func, { recursive: true });
await writeFile(`${func}/.vc-config.json`, JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", maxDuration: 60 }));
await writeFile(`${out}/config.json`, JSON.stringify({ version: 3 }));
console.log("Built the server.");
