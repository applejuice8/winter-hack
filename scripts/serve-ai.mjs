// Runs the built server on this computer: `doppler run -- npm run server`.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

export async function serveAi(port) {
  const { default: handler } = await import("../server/.vercel/output/functions/api/ai.func/index.mjs");
  const server = createServer((req, res) => void handler(req, res));
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { server, url: `http://127.0.0.1:${server.address().port}/api/ai` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Shared AI server: ${(await serveAi(8787)).url}`);
