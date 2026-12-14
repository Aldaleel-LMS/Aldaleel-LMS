// Tiny static server for `out/` (mimics GitHub Pages: directory index, 404.html).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const flag = process.argv.indexOf("-p");
const port = Number((flag >= 0 && process.argv[flag + 1]) || process.env.PORT || 3000);
const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon" };

async function file(path) {
  try {
    const s = await stat(path);
    if (s.isDirectory()) return file(join(path, "index.html"));
    return { path, body: await readFile(path) };
  } catch { return null; }
}

createServer(async (req, res) => {
  let url = decodeURIComponent((req.url ?? "/").split("?")[0]);
  if (base && url.startsWith(base)) url = url.slice(base.length) || "/";
  else if (base) url = "/__outside__";
  const safe = normalize(url).replace(/^(\.\.[/\\])+/, "");
  let f = await file(join("out", safe));
  let status = 200;
  if (!f && !extname(safe)) { f = await file(join("out", safe, "index.html")); }
  if (!f) { f = await file(join("out", "404.html")); status = 404; }
  if (!f) { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(status, { "Content-Type": types[extname(f.path)] ?? "application/octet-stream" });
  res.end(f.body);
}).listen(port, () => console.log(`static server on :${port}`));
