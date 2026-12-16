import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(rootDir, "dist");
const port = Number(process.env.PORT || 4175);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const clean = urlPath.replace(/^\/+/, "");
  const candidates = urlPath === "/"
    ? [path.join(distDir, "index.html")]
    : [
        path.resolve(distDir, clean),
        path.resolve(distDir, clean, "index.html"),
        path.join(distDir, "index.html"),
      ];

  for (const c of candidates) {
    if (!c.startsWith(distDir + path.sep) && c !== distDir) continue;
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      const ext = path.extname(c).toLowerCase();
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": MIME[ext] || "application/octet-stream",
      });
      fs.createReadStream(c).pipe(res);
      return;
    }
  }
  res.writeHead(404, SECURITY_HEADERS);
  res.end("Not Found");
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[wrapup-web] serving http://127.0.0.1:${port}`);
});
