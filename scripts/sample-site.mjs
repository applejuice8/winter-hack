// Serves tests/site, an invented news site whose policy does not match its behavior.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

export async function serveSample(port) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (path === "/no-content") return res.writeHead(204).end();
    const file = new URL(`../tests/site${path === "/" ? "/index.html" : path}`, import.meta.url);
    const body = await readFile(file).catch(() => null);
    res.writeHead(body ? 200 : 404, { "content-type": "text/html; charset=utf-8" }).end(body ?? "Not found");
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { server, port: server.address().port };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await serveSample(4173);
  console.log(`Sample site: http://localhost:${port}`);
}
