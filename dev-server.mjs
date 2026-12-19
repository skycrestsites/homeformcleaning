// Local preview with a working quote form: node dev-server.mjs  (or npm run dev)
// Serves dist/ like Vercel does (clean URLs, 404 page) and runs api/quote.js at
// POST /api/quote, reading RESEND_API_KEY and QUOTE_TO_EMAIL from .env.local.
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const DIR = dirname(fileURLToPath(import.meta.url));
const DIST = join(DIR, "dist");
const PORT = Number(process.env.PORT) || 8080;

// Minimal .env.local loader (KEY=value lines)
const envFile = join(DIR, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const quote = createRequire(import.meta.url)("./api/quote.js");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
};

http
  .createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path === "/api/quote") return quote(req, res);

    let file = normalize(join(DIST, path));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    else if (!existsSync(file) && existsSync(file + ".html")) file += ".html";
    let status = 200;
    if (!existsSync(file)) { file = join(DIST, "404.html"); status = 404; }
    res.writeHead(status, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  })
  .listen(PORT, () => {
    console.log(`Preview: http://localhost:${PORT}`);
    console.log(
      process.env.RESEND_API_KEY
        ? `Quote form sends to: ${process.env.QUOTE_TO_EMAIL || "brayden@homeformcleaning.com"}`
        : "Quote form not configured: add RESEND_API_KEY to .env.local"
    );
  });
