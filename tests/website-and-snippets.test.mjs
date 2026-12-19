import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { React, setupDom, mountComponent, fireClick } from "./test-env.mjs";
import { CodeBlock } from "../dist/index.js";
import { verifyNoLiteralEntities } from "../dist/verify.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function isUpRuntimeBinary(filePath) {
  if (!fs.existsSync(filePath)) return false;
  try {
    const out = execFileSync(filePath, ["--help"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 5000,
    });
    if (/Ultimate Packer for eXecutables/i.test(out)) return false;
    return /\brun\b/i.test(out);
  } catch {
    return false;
  }
}

function findBinary(name) {
  const isWin = process.platform === "win32";
  const binName = isWin ? `${name}.exe` : name;
  const candidates = [
    path.join(os.homedir(), ".local", "bin", binName),
    ...(isWin ? [process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "up", "bin", binName) : null] : [`/usr/local/bin/${binName}`, `/usr/bin/${binName}`]),
  ].filter(Boolean);
  for (const c of candidates) {
    if (isUpRuntimeBinary(c)) return c;
  }
  try {
    const out = execFileSync(isWin ? "where" : "which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    for (const line of out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      if (isUpRuntimeBinary(line)) return line;
    }
  } catch {}
  return null;
}

test("CSS assets contain zero unresolved @import directives", () => {
  const cssTargets = [
    ...walkFiles(path.join(rootDir, "src", "styles")),
    ...walkFiles(path.join(rootDir, "dist")),
    ...walkFiles(path.join(rootDir, "website", "src", "styles")),
    ...walkFiles(path.join(rootDir, "website", "dist", "assets")),
  ].filter((f) => f.endsWith(".css"));

  assert.ok(cssTargets.length >= 4, "expected package and website CSS files to exist");
  for (const cssFile of cssTargets) {
    const content = fs.readFileSync(cssFile, "utf8");
    assert.equal(
      /@import\b/i.test(content),
      false,
      `Unresolved @import directive found in ${path.relative(rootDir, cssFile)}`
    );
  }

  const tokensCss = fs.readFileSync(path.join(rootDir, "src", "styles", "tokens.css"), "utf8");
  for (const tok of [
    "--font-sans",
    "--font-mono",
    "--text-2xs",
    "--text-xs",
    "--text-sm",
    "--text-code",
    "--text-base",
    "--text-input",
    "--text-lg",
    "--text-xl",
    "--text-2xl",
    "--text-3xl",
    "--text-display",
    "--leading-display",
    "--leading-prose",
    "--tracking-display",
    "--tracking-wider",
  ]) {
    assert.ok(tokensCss.includes(`${tok}:`), `Missing typography token ${tok} in src/styles/tokens.css`);
  }
});

test("Runnable CodeBlock snippets execute cleanly and no shell snippets are marked runnable", async () => {
  const websiteSrcFiles = walkFiles(path.join(rootDir, "website", "src")).filter((f) => f.endsWith(".upx"));
  const runnableBlocks = [];

  for (const file of websiteSrcFiles) {
    const src = fs.readFileSync(file, "utf8");
    // Ensure no bash/sh/shell doc section has runnable: true
    assert.equal(
      /codeLang:\s*["'](?:bash|sh|shell)["'][\s\S]{0,160}runnable:\s*true/i.test(src),
      false,
      `Shell snippet must not be marked runnable in ${path.relative(rootDir, file)}`
    );

    // Find every <CodeBlock ... runnable={true} ... /> in website/src
    const matches = src.matchAll(/<CodeBlock\b[\s\S]*?\/>/g);
    for (const m of matches) {
      const block = m[0];
      if (!/runnable=\{true\}/.test(block)) continue;
      const langMatch = block.match(/lang=["']([^"']+)["']/);
      const lang = langMatch ? langMatch[1] : "up";
      assert.ok(
        !["bash", "sh", "shell"].includes(lang.toLowerCase()),
        `Shell CodeBlock must not be runnable in ${path.relative(rootDir, file)}`
      );
      const codeMatch = block.match(/code=\{(['"])([\s\S]*?)\1\}/);
      if (!codeMatch) continue;
      const code = codeMatch[2].replaceAll("\\n", "\n").replaceAll('\\"', '"');
      runnableBlocks.push({ file: path.relative(rootDir, file), lang, code });
    }
  }

  assert.ok(runnableBlocks.length >= 1, "expected at least one runnable CodeBlock in website/src");

  const upBin = findBinary("up");
  const upxBin = findBinary("upx");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapup-snippet-test-"));

  try {
    for (let i = 0; i < runnableBlocks.length; i += 1) {
      const blk = runnableBlocks[i];
      if (blk.lang === "up" || blk.lang === "upx") {
        const tmpFile = path.join(tmpDir, `snippet_${i}.${blk.lang}`);
        fs.writeFileSync(tmpFile, `${blk.code}\n`, "utf8");
        if (upBin) {
          if (blk.lang === "up") {
            execFileSync(upBin, ["lint", tmpFile], { encoding: "utf8", timeout: 30000 });
          }
          const out = execFileSync(upBin, ["run", tmpFile], { encoding: "utf8", timeout: 30000 });
          assert.ok(out.trim().length > 0, `up run produced empty output for ${blk.file}`);
        }
        if (upxBin) {
          const out = execFileSync(upxBin, ["run", tmpFile], { encoding: "utf8", timeout: 30000 });
          assert.ok(out.trim().length > 0, `upx run produced empty output for ${blk.file}`);
        }
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verify CodeBlock executes the canonical Storyboard snippet cleanly in DOM
  setupDom();
  const blk = runnableBlocks[0];
  const { container, unmount } = await mountComponent(
    React.createElement(CodeBlock, {
      title: "hello.up",
      lang: blk.lang,
      code: blk.code,
      runnable: true,
      onExecute: async () => ({ ok: true, output: "Hello from wrapup\n", engine: "upx VM", elapsedMs: 1 }),
    })
  );
  const runBtn = container.querySelector("button.code-run-btn");
  assert.ok(runBtn, "Run button should render");
  await fireClick(runBtn);
  const outPre = container.querySelector(".code-output-pre");
  assert.ok(outPre, "Output pane should render after clicking Run");
  assert.match(outPre.textContent, /Hello from wrapup/);
  assert.equal(container.querySelector(".pg-error"), null);
  await unmount();
});

test("Built website dist assets and sitemap routes are complete (when website/dist exists)", () => {
  const websiteDist = path.join(rootDir, "website", "dist");
  if (!fs.existsSync(websiteDist)) return;

  const sitemapPath = path.join(websiteDist, "sitemap.xml");
  assert.ok(fs.existsSync(sitemapPath), "website/dist/sitemap.xml must exist");
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  const locs = [...sitemap.matchAll(/<loc>https:\/\/wrapup\.uplang\.dev([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
  assert.ok(locs.length >= 42, `expected >= 42 pre-rendered routes in sitemap.xml, found ${locs.length}`);
  assert.ok(locs.includes("/icons"), "sitemap must include /icons");
  assert.ok(locs.includes("/docs/icons"), "sitemap must include /docs/icons");
  assert.ok(locs.includes("/docs/project-structure"), "sitemap must include /docs/project-structure");
  assert.ok(locs.includes("/docs/theming"), "sitemap must include /docs/theming");
  assert.ok(locs.includes("/docs/design-principles"), "sitemap must include /docs/design-principles");
  assert.ok(locs.includes("/docs/typography"), "sitemap must include /docs/typography");
  assert.ok(locs.includes("/docs/color-palette"), "sitemap must include /docs/color-palette");
  assert.ok(locs.includes("/docs/design-tokens"), "sitemap must include /docs/design-tokens");

  const iconsHtml = fs.readFileSync(path.join(websiteDist, "icons", "index.html"), "utf8");
  assert.match(iconsHtml, /Icon Catalog/);
  assert.match(iconsHtml, /ic-grid/);
  assert.match(iconsHtml, /ic-oss-callout/);
  assert.match(iconsHtml, /https:\/\/remixicon\.com/);
  assert.match(iconsHtml, /https:\/\/github\.com\/Remix-Design\/RemixIcon/);

  const projectStructureHtml = fs.readFileSync(path.join(websiteDist, "docs", "project-structure", "index.html"), "utf8");
  assert.match(projectStructureHtml, /Project Structure/);
  assert.match(projectStructureHtml, /ds-tree-grid/);

  const themingHtml = fs.readFileSync(path.join(websiteDist, "docs", "theming", "index.html"), "utf8");
  assert.match(themingHtml, /Theming/);
  assert.match(themingHtml, /ds-theme-grid/);

  const iconsDocHtml = fs.readFileSync(path.join(websiteDist, "docs", "icons", "index.html"), "utf8");
  assert.match(iconsDocHtml, /Optical Size Scale/);
  assert.match(iconsDocHtml, /ds-icon-scale-list/);
  assert.match(iconsDocHtml, /https:\/\/remixicon\.com/);
  assert.match(iconsDocHtml, /https:\/\/github\.com\/Remix-Design\/RemixIcon/);

  const homeHtml = fs.readFileSync(path.join(websiteDist, "index.html"), "utf8");
  assert.match(homeHtml, /wu-hero-stage/);
  assert.match(homeHtml, /wu-bento-grid/);
  assert.equal(/id="typography"/.test(homeHtml), false, "Design System typography guide should live in /docs, not HomePage");
  assert.equal(/id="color-palette"/.test(homeHtml), false, "Design System color palette guide should live in /docs, not HomePage");

  const principlesHtml = fs.readFileSync(path.join(websiteDist, "docs", "design-principles", "index.html"), "utf8");
  assert.match(principlesHtml, /Design System/);
  assert.match(principlesHtml, /ds-elev-stage/);

  const typographyHtml = fs.readFileSync(path.join(websiteDist, "docs", "typography", "index.html"), "utf8");
  assert.match(typographyHtml, /Font Families/);
  assert.match(typographyHtml, /Type Scale/);
  assert.match(typographyHtml, /ds-scale-list/);

  const paletteHtml = fs.readFileSync(path.join(websiteDist, "docs", "color-palette", "index.html"), "utf8");
  assert.match(paletteHtml, /Monochrome System Tokens/);
  assert.match(paletteHtml, /UpLight Syntax Palette/);
  assert.match(paletteHtml, /wu-palette-grid/);

  const tokensHtml = fs.readFileSync(path.join(websiteDist, "docs", "design-tokens", "index.html"), "utf8");
  assert.match(tokensHtml, /ds-ruler-list/);
  assert.match(tokensHtml, /ds-radii-grid/);
  assert.match(tokensHtml, /ds-wire-shell/);

  // Verify Docs Standard v2 expanded single-concept chapters (27 chapters)
  const docRoutes = locs.filter((r) => r.startsWith("/docs/"));
  assert.ok(docRoutes.length >= 27, `expected >= 27 focused doc chapters, found ${docRoutes.length}`);
  for (const requiredSlug of [
    "/docs/getting-started",
    "/docs/project-structure",
    "/docs/css-and-layers",
    "/docs/theming",
    "/docs/testing-and-coverage",
    "/docs/migration-guide",
    "/docs/accessibility",
    "/docs/docs-layout",
    "/docs/code-block",
    "/docs/benchmark-chart",
    "/docs/code-group",
    "/docs/callouts-and-editorial",
    "/docs/api-param-table",
    "/docs/file-tree",
    "/docs/overlays-and-feedback",
    "/docs/routing-and-tabs",
  ]) {
    assert.ok(locs.includes(requiredSlug), `sitemap must include ${requiredSlug}`);
  }
  assert.ok(locs.includes("/storyboard/benchmark-chart"), "sitemap must include /storyboard/benchmark-chart");

  const benchDocHtml = fs.readFileSync(path.join(websiteDist, "docs", "benchmark-chart", "index.html"), "utf8");
  assert.match(benchDocHtml, /wu-benchmark-chart/);
  assert.match(benchDocHtml, /code-output-verified/);
  assert.match(benchDocHtml, /code-run-btn/);

  const refHtml = fs.readFileSync(path.join(websiteDist, "reference", "index.html"), "utf8");
  assert.match(refHtml, /code-output-verified/);
  assert.match(refHtml, /code-run-btn/);
  assert.match(refHtml, /BenchmarkChart/);

  assert.match(homeHtml, /wu-benchmark-chart/);
  for (const docRoute of docRoutes) {
    const docHtml = fs.readFileSync(path.join(websiteDist, docRoute.replace(/^\/+/, ""), "index.html"), "utf8");
    assert.match(docHtml, /docs-related-grid/, `Missing Related Docs grid on ${docRoute}`);
  }
  const docsLayoutHtml = fs.readFileSync(path.join(websiteDist, "docs", "docs-layout", "index.html"), "utf8");
  assert.match(docsLayoutHtml, /docs-result/);
  assert.match(docsLayoutHtml, /data-tone="mental-model"/);
  assert.match(docsLayoutHtml, /code-run-btn/);

  const codeGroupHtml = fs.readFileSync(path.join(websiteDist, "docs", "code-group", "index.html"), "utf8");
  assert.match(codeGroupHtml, /wu-code-group/);

  for (const route of locs) {
    const htmlPath =
      route === "/"
        ? path.join(websiteDist, "index.html")
        : path.join(websiteDist, route.replace(/^\/+/, ""), "index.html");
    assert.ok(fs.existsSync(htmlPath), `Missing pre-rendered HTML for route ${route}`);
    const html = fs.readFileSync(htmlPath, "utf8");
    const assetRefs = [
      ...html.matchAll(/<link\b[^>]*\brel="(?:stylesheet|icon|apple-touch-icon|modulepreload)"[^>]*\bhref="(\/[^"?#]+)"/gi),
      ...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"?#]+)"/gi),
    ];
    for (const m of assetRefs) {
      const target = path.join(websiteDist, m[1].replace(/^\/+/, ""));
      assert.ok(fs.existsSync(target), `Missing local asset ${m[1]} referenced by ${route}`);
    }
  }

  const websiteEntityCheck = verifyNoLiteralEntities(websiteDist);
  assert.equal(websiteEntityCheck.ok, true);
  assert.ok(websiteEntityCheck.htmlFiles >= 42);
  assert.ok(websiteEntityCheck.jsFiles >= 1);
});

test("Built wrapup package dist/ contains zero leaked HTML entities", () => {
  const pkgCheck = verifyNoLiteralEntities(path.join(rootDir, "dist"), {
    checkHtml: false,
    ignorePatterns: ["verify.js"],
  });
  // Exclude dist/verify.js itself (which contains entity name definitions)
  const nonVerifyViolations = pkgCheck.violations.filter((v) => v.file !== "verify.js");
  assert.equal(nonVerifyViolations.length, 0, JSON.stringify(nonVerifyViolations));
});

test("Documentation and website copy contain zero leaked internal tooling commentary", () => {
  const docFiles = [
    path.join(rootDir, "README.md"),
    path.join(rootDir, "ATTRIBUTION.md"),
    path.join(rootDir, "docs", "COMPONENTS.md"),
    path.join(rootDir, "docs", "DOCS_PANEL_SPEC.md"),
    path.join(rootDir, "website", "src", "data", "docs.upx"),
    path.join(rootDir, "website", "src", "components", "ComponentDocWidgets.upx"),
    path.join(rootDir, "website", "src", "data", "icons.upx"),
    path.join(rootDir, "website", "src", "data", "storyboard.upx"),
    path.join(rootDir, "website", "src", "pages", "IconsPage.upx"),
  ];
  const forbidden = [/audit_ui\.mjs/i, /design-style static audit/i, /\bTODO:/, /\bFIXME:/, /[\uAC00-\uD7AF\u3130-\u318F\u1100-\u11FF]/];

  for (const file of docFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden internal reference ${pattern} found in ${path.relative(rootDir, file)}`
      );
    }
  }
});
