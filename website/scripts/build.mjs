import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { verifyNoLiteralEntities } from "wrapup/verify";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(rootDir, "dist");
const ssrDir = path.join(rootDir, ".ssr");
const cacheDir = path.join(rootDir, ".cache");
const SITE_URL = "https://wrapup.uplang.dev";
const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;
const UPTRANS_DOWNLOAD_URLS = [
  process.env.UPTRANS_DOWNLOAD_URL,
  process.env.UPX_DOWNLOAD_URL,
  "https://github.com/KennethanCeyer/uptrans/releases/download/v0.2.2/uptrans-linux-x86_64",
  "https://github.com/KennethanCeyer/uptrans/releases/latest/download/uptrans-linux-x86_64",
].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

function isExecutable(filePath) {
  try {
    if (!fs.statSync(filePath).isFile()) return false;
    const mode = process.platform === "win32" ? fs.constants.F_OK : fs.constants.X_OK;
    fs.accessSync(filePath, mode);
    return true;
  } catch {
    return false;
  }
}

function supportsWebBundle(filePath) {
  if (!isExecutable(filePath)) return false;
  try {
    const out = execFileSync(filePath, ["--help"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 5000,
    });
    return out.includes("web bundle") && out.includes("emit-js");
  } catch {
    return false;
  }
}

async function resolveBundlerBinary() {
  const isWin = process.platform === "win32";
  const binName = isWin ? "uptrans.exe" : "uptrans";
  const rawCandidates = [
    process.env.UPTRANS_BIN,
    process.env.UPX_BIN,
    isWin && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "up", "bin", "uptrans.exe") : null,
    path.join(os.homedir(), ".local", "bin", binName),
    path.join(cacheDir, binName),
    ...(isWin ? [] : ["/usr/local/bin/uptrans", "/usr/bin/uptrans"]),
  ].filter(Boolean);

  const candidates = [];
  for (const c of rawCandidates) {
    candidates.push(c);
    if (isWin && !c.toLowerCase().endsWith(".exe")) {
      candidates.push(`${c}.exe`);
    }
  }

  for (const c of candidates) {
    if (supportsWebBundle(c)) return c;
  }

  try {
    const lookupCmd = isWin ? "where" : "which";
    const foundLines = execFileSync(lookupCmd, ["uptrans"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const found of foundLines) {
      if (supportsWebBundle(found)) return found;
    }
  } catch {}

  if (process.platform === "linux" || process.env.UPTRANS_DOWNLOAD_URL || process.env.UPX_DOWNLOAD_URL) {
    fs.mkdirSync(cacheDir, { recursive: true });
    const target = path.join(cacheDir, binName);
    for (const url of UPTRANS_DOWNLOAD_URLS) {
      try {
        const resp = await fetch(url, { redirect: "follow" });
        if (!resp.ok) continue;
        const buf = Buffer.from(await resp.arrayBuffer());
        fs.writeFileSync(target, buf, { mode: 0o755 });
        if (!isWin) fs.chmodSync(target, 0o755);
        if (supportsWebBundle(target)) return target;
      } catch {}
    }
  }
  throw new Error("uptrans binary not found. Set UPTRANS_BIN or install uptrans on PATH.");
}

function escapeAttr(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function injectSeo(templateHtml, route, ssrHtml, meta) {
  const canonical = `${SITE_URL}${route === "/" ? "/" : route}`;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": route === "/" ? "SoftwareApplication" : "TechArticle",
    name: meta.title,
    headline: meta.title,
    description: meta.description,
    url: canonical,
    image: OG_IMAGE_URL,
    applicationCategory: "DeveloperApplication",
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    codeRepository: "https://github.com/KennethanCeyer/wrapup",
  });

  let html = templateHtml;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(meta.title)}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeAttr(meta.description)}" />`);
  html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${escapeAttr(canonical)}" />`);
  html = html.replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escapeAttr(meta.title)}" />`);
  html = html.replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escapeAttr(meta.description)}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${escapeAttr(canonical)}" />`);
  html = html.replace(/<meta property="og:image" content="[^"]*"\s*\/>/, `<meta property="og:image" content="${escapeAttr(OG_IMAGE_URL)}" />`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*"\s*\/>/, `<meta name="twitter:image" content="${escapeAttr(OG_IMAGE_URL)}" />`);
  html = html.replace("<!--SEO_EXTRA-->", `<script type="application/ld+json">${jsonLd}</script>`);
  html = html.replace("<!--SSR_OUTLET-->", ssrHtml);
  return html;
}

async function main() {
  const bundlerBin = await resolveBundlerBinary();
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.rmSync(ssrDir, { recursive: true, force: true });

  console.log(`[wrapup-web] bundling client app with ${bundlerBin}`);
  execFileSync(
    bundlerBin,
    [
      "web",
      "bundle",
      "src/main.upx",
      "-o",
      "dist",
      "--minify",
      "--sourcemap",
      "--html",
      "index.html",
      "--public-dir",
      "public",
      "--no-check",
    ],
    { cwd: rootDir, stdio: "inherit" }
  );

  console.log(`[wrapup-web] emitting SSR modules`);
  execFileSync(bundlerBin, ["emit-js", "src", "-o", ".ssr", "--no-check"], {
    cwd: rootDir,
    stdio: "inherit",
  });

  const ssrMod = await import(pathToFileURL(path.join(ssrDir, "ssr.js")).href);
  const routes = ssrMod.getPrerenderRoutes();
  const baseHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");

  for (const r of routes) {
    const rendered = ssrMod.renderRoute(r.path);
    const fullHtml = injectSeo(baseHtml, r.path, rendered, r);
    const outFile =
      r.path === "/"
        ? path.join(distDir, "index.html")
        : path.join(distDir, r.path.replace(/^\/+/, ""), "index.html");
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, fullHtml, "utf8");
  }

  const today = new Date().toISOString().slice(0, 10);
  const sitemapUrls = routes
    .map((r) => {
      const loc = `${SITE_URL}${r.path === "/" ? "/" : r.path}`;
      const prio = r.path === "/" ? "1.0" : r.path.startsWith("/storyboard") ? "0.9" : "0.8";
      return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${prio}</priority>\n  </url>`;
    })
    .join("\n");
  fs.writeFileSync(
    path.join(distDir, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`,
    "utf8"
  );

  minifyBuiltCss(distDir);
  verifyBuiltAssets(distDir, routes);
  const entityCheck = verifyNoLiteralEntities(distDir);
  console.log(
    `[wrapup-web] pre-rendered ${routes.length} SSR routes + sitemap.xml into dist/ (assets + ${entityCheck.scannedFiles} files entity-verified)`
  );
}

function minifyCssString(source) {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let pendingSpace = false;
  let i = 0;
  const len = source.length;
  while (i < len) {
    const ch = source[i];
    if (!inSingle && !inDouble && ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    if (inSingle || inDouble) {
      if (ch === "\\") {
        out += ch + (source[i + 1] || "");
        i += 2;
        continue;
      }
      if (ch === "'" && inSingle) inSingle = false;
      else if (ch === '"' && inDouble) inDouble = false;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"') {
      if (pendingSpace && out.length > 0 && !"{};,:(".includes(out[out.length - 1])) {
        out += " ";
      }
      pendingSpace = false;
      if (ch === "'") inSingle = true;
      else inDouble = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f") {
      pendingSpace = true;
      i += 1;
      continue;
    }
    if (ch === "{" || ch === "}" || ch === ";" || ch === ",") {
      if (ch === "}" && out.endsWith(";")) {
        out = out.slice(0, -1);
      }
      pendingSpace = false;
      out += ch;
      i += 1;
      continue;
    }
    if (pendingSpace && out.length > 0 && !"{};,:".includes(out[out.length - 1])) {
      out += " ";
    }
    pendingSpace = false;
    out += ch;
    i += 1;
  }
  return out.trim();
}

function minifyBuiltCss(outDir) {
  for (const file of walkFiles(outDir)) {
    if (!file.endsWith(".css")) continue;
    const raw = fs.readFileSync(file, "utf8");
    const min = minifyCssString(raw);
    if (min.length < raw.length) {
      fs.writeFileSync(file, min, "utf8");
    }
  }
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function verifyBuiltAssets(outDir, routes) {
  const files = walkFiles(outDir);
  for (const file of files) {
    if (file.endsWith(".css")) {
      const css = fs.readFileSync(file, "utf8");
      if (/@import\b/i.test(css)) {
        throw new Error(`Unresolved @import directive found in built CSS: ${path.relative(outDir, file)}`);
      }
    }
    if (file.endsWith(".html")) {
      const html = fs.readFileSync(file, "utf8");
      const assetRefs = [
        ...html.matchAll(/<link\b[^>]*\brel="(?:stylesheet|icon|apple-touch-icon|modulepreload)"[^>]*\bhref="(\/[^"?#]+)"/gi),
        ...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"?#]+)"/gi),
      ];
      for (const m of assetRefs) {
        const refPath = path.join(outDir, m[1].replace(/^\/+/, ""));
        if (!fs.existsSync(refPath)) {
          throw new Error(`Missing local asset ${m[1]} referenced by ${path.relative(outDir, file)}`);
        }
      }
    }
  }
  for (const r of routes) {
    const routeHtml =
      r.path === "/"
        ? path.join(outDir, "index.html")
        : path.join(outDir, r.path.replace(/^\/+/, ""), "index.html");
    if (!fs.existsSync(routeHtml)) {
      throw new Error(`Missing pre-rendered route HTML for ${r.path}`);
    }
  }
}

main().catch((err) => {
  console.error("[wrapup-web] fatal:", err);
  process.exit(1);
});
