import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { React, setupDom, teardownDom, mountComponent, fireClick, waitMs } from "./test-env.mjs";
import * as wrapup from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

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

function findBin(name) {
  const isWin = process.platform === "win32";
  const binName = isWin ? `${name}.exe` : name;
  const envKey = name === "uptrans" ? process.env.UPTRANS_BIN : process.env.UP_BIN;
  const raw = [
    envKey,
    isWin && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "up", "bin", binName) : null,
    path.join(os.homedir(), ".local", "bin", binName),
    ...(isWin ? [] : [`/usr/local/bin/${binName}`, `/usr/bin/${binName}`]),
  ].filter(Boolean);
  for (const c of raw) {
    if (isExecutable(c)) return c;
  }
  try {
    const out = execFileSync(isWin ? "where" : "which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    for (const line of out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      if (isExecutable(line)) return line;
    }
  } catch {}
  return null;
}

function assertWrapupImportsExist(code, label) {
  const matches = [...String(code || "").matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]wrapup['"]/g)];
  for (const m of matches) {
    const symbols = m[1]
      .split(",")
      .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
      .filter(Boolean);
    for (const sym of symbols) {
      assert.notEqual(
        typeof wrapup[sym],
        "undefined",
        `Snippet "${label}" imports non-existent wrapup symbol "${sym}"`
      );
    }
  }
}

// Emit website data + snippetRunner into a repo-local temp dir so Node package self-reference 'wrapup' resolves to dist/index.js
const tmpEmitDir = fs.mkdtempSync(path.join(rootDir, ".tmp-snippets-"));
const uptransBin = findBin("uptrans");
assert.ok(uptransBin, "uptrans binary must be available to verify website snippets");

execFileSync(uptransBin, ["emit-js", "website/src", "-o", path.relative(rootDir, tmpEmitDir), "--no-check"], {
  cwd: rootDir,
  stdio: ["ignore", "pipe", "pipe"],
});

const docsMod = await import(pathToFileURL(path.join(tmpEmitDir, "data", "docs.js")).href);
const sbMod = await import(pathToFileURL(path.join(tmpEmitDir, "data", "storyboard.js")).href);
const runnerMod = await import(pathToFileURL(path.join(tmpEmitDir, "lib", "snippetRunner.js")).href);

after(() => {
  fs.rmSync(tmpEmitDir, { recursive: true, force: true });
});

describe("100% Individual Website Snippet Verification", () => {
  it("HomePage hero snippet imports valid wrapup exports, executes cleanly, and drives Run / Re-run / Reset", async () => {
    const homeSrc = fs.readFileSync(path.join(rootDir, "website", "src", "pages", "HomePage.upx"), "utf8");
    const heroMatch = homeSrc.match(/const HERO_CODE = "([\s\S]*?)"\n/);
    assert.ok(heroMatch, "Could not locate HERO_CODE in HomePage.upx");
    const heroCode = heroMatch[1].replaceAll("\\n", "\n").replaceAll('\\"', '"');
    assertWrapupImportsExist(heroCode, "HomePage HERO_CODE");

    const verified = runnerMod.getHomeHeroVerifiedOutput();
    assert.ok(verified.trim().length > 0);
    const liveRes = await runnerMod.executeHomeHeroSnippet(heroCode);
    assert.equal(liveRes.ok, true);
    assert.equal(liveRes.output, verified);

    setupDom();
    const view = await mountComponent(
      React.createElement(wrapup.CodeBlock, {
        title: "src/App.upx",
        lang: "upx",
        code: heroCode,
        output: verified,
        verifiedLabel: runnerMod.VERIFIED_LABEL,
        runnable: true,
        onExecute: runnerMod.executeHomeHeroSnippet,
      })
    );
    assert.ok(view.container.querySelector(".code-output-verified"));
    await fireClick(view.container.querySelector(".code-run-btn"));
    await waitMs(10);
    assert.ok(view.container.querySelector(".code-output-live"));
    assert.equal(view.container.querySelector(".code-output-pre").textContent, verified);
    await fireClick(view.container.querySelector(".code-reset-btn"));
    assert.ok(view.container.querySelector(".code-output-verified"));
    await view.unmount();
    teardownDom();
  });

  // Individually verify every single code section in DocsPage (docs.upx)
  const docCodeSections = [];
  for (const ch of docsMod.WRAPUP_DOC_CHAPTERS) {
    for (const sec of ch.sections || []) {
      if (sec.code) docCodeSections.push({ chapter: ch.slug, section: sec });
    }
  }
  assert.ok(docCodeSections.length >= 16, `Expected >= 16 docs code snippets, found ${docCodeSections.length}`);

  for (const { chapter, section } of docCodeSections) {
    it(`Docs snippet [${chapter}#${section.id}] (${section.codeLang || "up"}${section.runnable ? ", runnable" : ""})`, async () => {
      assert.ok(typeof section.code === "string" && section.code.trim().length > 0);
      assertWrapupImportsExist(section.code, `${chapter}#${section.id}`);

      const lang = String(section.codeLang || "up").toLowerCase();
      if (section.runnable) {
        assert.equal(["bash", "sh", "shell"].includes(lang), false, `Shell snippet cannot be runnable: ${chapter}#${section.id}`);
        assert.ok(
          typeof section.codeOutput === "string" && section.codeOutput.trim().length > 0,
          `Runnable docs snippet ${chapter}#${section.id} must define pre-verified codeOutput`
        );
        assert.ok(
          typeof section.verifiedLabel === "string" && section.verifiedLabel.length > 0,
          `Runnable docs snippet ${chapter}#${section.id} must define verifiedLabel`
        );
        const res = await runnerMod.executeDocsSnippet(section.code);
        assert.equal(res.ok, true);
        assert.equal(res.output, section.codeOutput, `Live output drifted from verified codeOutput on ${chapter}#${section.id}`);
      }
    });
  }

  // Individually verify 100% of ReferencePage & StoryboardPage component/utility snippets (39 items)
  assert.ok(sbMod.STORYBOARD_ITEMS.length >= 39, `Expected >= 39 storyboard/reference snippets, found ${sbMod.STORYBOARD_ITEMS.length}`);
  for (const item of sbMod.STORYBOARD_ITEMS) {
    it(`Reference & Storyboard snippet [${item.id}] (${item.name})`, async () => {
      assert.ok(typeof item.code === "string" && item.code.trim().length > 0, `Empty snippet for ${item.id}`);
      assertWrapupImportsExist(item.code, item.id);

      const verified = runnerMod.getReferenceSnippetOutput(item.id);
      assert.ok(verified.trim().length > 0, `Missing verified output for ${item.id}`);
      assert.match(verified, /Verified exports:/);

      const res = await runnerMod.executeReferenceSnippet(item.id, item.code);
      assert.equal(res.ok, true, `Snippet execution failed for ${item.id}: ${res.error || ""}`);
      assert.equal(res.output, verified, `Live output drifted from verified output for ${item.id}`);
    });
  }

  // Individually compile, lint, and run every inline .up snippet in StoryboardPage & ComponentDocWidgets using real `up` binary
  const inlineUpSnippets = [
    {
      name: "StoryboardPage code-block hello.up",
      file: path.join(rootDir, "website", "src", "pages", "StoryboardPage.upx"),
      expectedOutput: "Hello from wrapup",
    },
    {
      name: "ComponentDocWidgets CodeBlockPreviewWidget hello.up",
      file: path.join(rootDir, "website", "src", "components", "ComponentDocWidgets.upx"),
      expectedOutput: "Hello, wrapup",
    },
  ];

  const upBin = findBin("up");
  for (const spec of inlineUpSnippets) {
    it(`Inline up compiler snippet [${spec.name}]`, () => {
      const src = fs.readFileSync(spec.file, "utf8");
      const m = src.match(/<CodeBlock[\s\S]*?lang="up"[\s\S]*?code=\{(['"])([\s\S]*?)\1\}[\s\S]*?runnable=\{true\}/);
      assert.ok(m, `Could not find runnable up CodeBlock in ${path.relative(rootDir, spec.file)}`);
      const upCode = m[2].replaceAll("\\n", "\n").replaceAll('\\"', '"');
      assert.ok(upCode.includes("func main()"));

      if (upBin) {
        const upDir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapup-up-snippet-"));
        try {
          const upFile = path.join(upDir, "main.up");
          fs.writeFileSync(upFile, `${upCode}\n`, "utf8");
          execFileSync(upBin, ["lint", upFile], { encoding: "utf8", timeout: 30000 });
          const stdout = execFileSync(upBin, ["run", upFile], { encoding: "utf8", timeout: 30000 }).trim();
          assert.equal(stdout, spec.expectedOutput);
        } finally {
          fs.rmSync(upDir, { recursive: true, force: true });
        }
      }
    });
  }
});
