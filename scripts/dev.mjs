#!/usr/bin/env node
/**
 * Local development server — no Vercel CLI or account needed.
 *
 * - Builds the site, then rebuilds whenever src/ or public/ changes.
 * - Serves dist/ with clean URLs (/about → about.html), like Vercel.
 * - Runs api/contact.js at /api/contact, using variables from .env.local if present.
 */
import { spawnSync } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
};

for (const file of [".env.local", ".env"]) {
  if (existsSync(path.join(ROOT, file))) {
    process.loadEnvFile(path.join(ROOT, file));
    console.log(`• Loaded environment from ${file}`);
    break;
  }
}

function build() {
  const result = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build.mjs")], { stdio: "inherit" });
  return result.status === 0;
}

let rebuildTimer;
function watchForChanges() {
  for (const dir of ["src", "public"]) {
    watch(path.join(ROOT, dir), { recursive: true }, () => {
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(build, 150);
    });
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Minimal shim of Vercel's request/response helpers used by api/contact.js. */
async function handleApi(req, res) {
  const modulePath = path.join(ROOT, "api", "contact.js");
  // Cache-bust so edits to the function apply without restarting.
  const { default: handler } = await import(`${pathToFileURL(modulePath).href}?t=${Date.now()}`);
  req.body = req.method === "POST" ? await readBody(req) : undefined;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(data));
  };
  await handler(req, res);
}

async function fileIfExists(filePath) {
  try {
    return (await stat(filePath)).isFile() ? filePath : null;
  } catch {
    return null;
  }
}

async function resolveStatic(pathname) {
  const target = path.normalize(path.join(DIST, pathname));
  if (!target.startsWith(DIST)) return null; // path traversal guard
  if (pathname === "/") return fileIfExists(path.join(DIST, "index.html"));
  return (await fileIfExists(target)) ?? (await fileIfExists(`${target}.html`));
}

async function sendFile(res, filePath, statusCode = 200) {
  res.writeHead(statusCode, {
    "Content-Type": TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });
  res.end(await readFile(filePath));
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (pathname === "/api/contact") return await handleApi(req, res);

    // Clean URLs: /about.html → /about, /index.html → /
    if (pathname.endsWith(".html")) {
      const clean = pathname.replace(/(index)?\.html$/, "") || "/";
      res.writeHead(308, { Location: clean });
      return res.end();
    }

    const file = await resolveStatic(decodeURIComponent(pathname));
    if (file) return await sendFile(res, file);
    return await sendFile(res, path.join(DIST, "404.html"), 404);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.end("Internal server error");
  }
});

if (!build()) process.exit(1);
watchForChanges();
server.listen(PORT, () => {
  console.log(`\n▶ G-Sure Power dev server running at http://localhost:${PORT}`);
  console.log("  Watching src/ and public/ for changes. Press Ctrl+C to stop.\n");
});
