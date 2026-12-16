"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { initDatabase } = require("./lib/db");
const { handleApi, sendJson } = require("./lib/routes");

const ROOT_DIR = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf"
};

const BLOCKED_PREFIXES = ["/db/", "/lib/", "/tests/", "/.git/"];
const BLOCKED_EXACT = new Set(["/server.js", "/package.json", "/package-lock.json"]);

function serveStatic(req, res, urlObj) {
  let reqPath = "/";
  try {
    reqPath = decodeURIComponent(urlObj.pathname);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  if (reqPath === "/") {
    reqPath = "/pages/index.html";
  }

  if (BLOCKED_EXACT.has(reqPath) || BLOCKED_PREFIXES.some((p) => reqPath.startsWith(p))) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  const safeRelative = path.normalize(reqPath).replace(/^([/\\])+/, "");
  const fullPath = path.resolve(ROOT_DIR, safeRelative);
  if (!fullPath.startsWith(ROOT_DIR + path.sep) && fullPath !== ROOT_DIR) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end("<!doctype html><html><body><h1>404 Not Found</h1><p><a href=\"/pages/index.html\">Return to Odyssey Home</a></p></body></html>");
    }
    const ext = path.extname(fullPath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": mime,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

function createApp(options = {}) {
  const db = initDatabase(options.dbPath);

  const server = http.createServer(async (req, res) => {
    const host = req.headers.host || "localhost:3000";
    let urlObj;
    try {
      urlObj = new URL(req.url || "/", `http://${host}`);
    } catch {
      return sendJson(res, 400, { error: "Malformed URL." });
    }

    if (urlObj.pathname.startsWith("/api/")) {
      return handleApi(db, req, res, urlObj);
    }
    return serveStatic(req, res, urlObj);
  });

  return { server, db };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server } = createApp();
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Odyssey server running at http://127.0.0.1:${PORT}/pages/index.html`);
  });
}

module.exports = { createApp };
