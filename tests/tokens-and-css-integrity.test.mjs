import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const EXPECTED_LAYERS = [
  "tokens.css",
  "reset.css",
  "layout.css",
  "typography.css",
  "navigation.css",
  "docs.css",
  "overlays.css",
  "data-display.css",
  "motion.css",
];

describe("Modular CSS & Design Token Integrity", () => {
  it("modularizes src/styles into 9 layer files, removes monolithic wrapup.css, and emits dist/styles/*.css", () => {
    assert.equal(fs.existsSync(path.join(rootDir, "src", "styles", "wrapup.css")), false, "Monolithic src/styles/wrapup.css should be removed");

    for (const layer of EXPECTED_LAYERS) {
      const srcPath = path.join(rootDir, "src", "styles", layer);
      const distPath = path.join(rootDir, "dist", "styles", layer);
      assert.ok(fs.existsSync(srcPath), `Missing src/styles/${layer}`);
      assert.ok(fs.existsSync(distPath), `Missing dist/styles/${layer}`);
      const content = fs.readFileSync(distPath, "utf8");
      const opens = (content.match(/\{/g) || []).length;
      const closes = (content.match(/\}/g) || []).length;
      assert.equal(opens, closes, `Unbalanced braces in dist/styles/${layer}`);
      assert.equal(/@import\b/i.test(content), false, `Disallowed @import in dist/styles/${layer}`);
    }

    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    assert.equal(pkg.exports["./styles.css"], "./dist/styles.css");
    assert.equal(pkg.exports["./tokens.css"], "./dist/tokens.css");
    assert.equal(pkg.exports["./styles/*"], "./dist/styles/*.css");
  });

  it("has zero undefined CSS custom property references across dist/styles.css and all layer modules", () => {
    const tokensCss = fs.readFileSync(path.join(rootDir, "dist", "tokens.css"), "utf8");
    const stylesCss = fs.readFileSync(path.join(rootDir, "dist", "styles.css"), "utf8");

    // Collect every declared custom property `--foo:` across tokens + styles
    const declared = new Set();
    for (const css of [tokensCss, stylesCss]) {
      for (const m of css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
        declared.add(m[1]);
      }
    }

    // Check every var(--foo) without fallback across styles.css
    const undefinedVars = new Set();
    for (const m of stylesCss.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(,|\))/g)) {
      const varName = m[1];
      const hasFallback = m[2] === ",";
      if (!hasFallback && !declared.has(varName)) {
        undefinedVars.add(varName);
      }
    }
    assert.deepEqual([...undefinedVars], [], `Undefined CSS custom properties referenced without fallback: ${[...undefinedVars].join(", ")}`);
  });

  it("enforces zero drop-shadow policy and minmax(0, 1fr) grid discipline across every CSS layer", () => {
    for (const layer of EXPECTED_LAYERS) {
      const css = fs.readFileSync(path.join(rootDir, "src", "styles", layer), "utf8");
      for (const m of css.matchAll(/box-shadow\s*:\s*([^;]+);/gi)) {
        assert.equal(m[1].trim(), "none", `Disallowed box-shadow in src/styles/${layer}: ${m[0]}`);
      }
      assert.equal(
        /grid-template-columns:\s*1fr\s*;/.test(css),
        false,
        `Bare 1fr grid-template-columns found in src/styles/${layer}`
      );
    }
  });

  it("defines complete Light and Dark theme token parity in tokens.css", () => {
    const tokensCss = fs.readFileSync(path.join(rootDir, "src", "styles", "tokens.css"), "utf8");
    const lightBlock = tokensCss.match(/html\[data-theme="light"\][\s\S]*?\{([\s\S]*?)\n\}/);
    const darkBlock = tokensCss.match(/html\[data-theme="dark"\][\s\S]*?\{([\s\S]*?)\n\}/);
    assert.ok(lightBlock && darkBlock, "Both light and dark explicit theme blocks must exist");

    const lightVars = [...lightBlock[1].matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((m) => m[1]).sort();
    const darkVars = [...darkBlock[1].matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map((m) => m[1]).sort();
    assert.deepEqual(lightVars, darkVars, "Light and Dark theme blocks must define identical token sets");
  });
});
