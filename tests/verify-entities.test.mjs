import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  verifyNoLiteralEntities,
  findDoubleEscapedHtmlEntities,
  findLeakedJsEntities,
  formatEntityViolations,
  COMMON_HTML_ENTITIES,
  TYPOGRAPHY_HTML_ENTITIES,
} from "../dist/verify.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("findDoubleEscapedHtmlEntities catches double-escaped entities in HTML and ignores inline script/style", () => {
  assert.ok(COMMON_HTML_ENTITIES.includes("amp"));
  assert.ok(TYPOGRAPHY_HTML_ENTITIES.includes("rarr"));

  const cleanHtml = `<!doctype html><html><head><title>A &amp; B</title><style>/* &amp;rarr; */</style><script>const x = "&amp;lt;";</script></head><body><p>A &rarr; B &amp; C</p></body></html>`;
  assert.equal(findDoubleEscapedHtmlEntities(cleanHtml).length, 0);
  assert.equal(findDoubleEscapedHtmlEntities("").length, 0);

  const dirtyHtml = [
    "<!doctype html>",
    "<html>",
    "<head>",
    "<title>Build &amp;amp; Test</title>",
    '<meta name="description" content="Fast &amp;mdash; Flat" />',
    '<script type="application/ld+json">{"name":"A &amp;rarr; B"}</script>',
    "</head>",
    "<body>",
    "<p>&amp;lt;Component /&amp;gt; and &amp;#39;quote&amp;#x27;</p>",
    "</body>",
    "</html>",
  ].join("\n");

  const found = findDoubleEscapedHtmlEntities(dirtyHtml, { file: "index.html" });
  const entities = found.map((v) => v.entity);
  assert.deepEqual(entities, [
    "&amp;amp;",
    "&amp;mdash;",
    "&amp;rarr;",
    "&amp;lt;",
    "&amp;gt;",
    "&amp;#39;",
    "&amp;#x27;",
  ]);
  assert.equal(found[0].line, 4);
  assert.equal(found[0].file, "index.html");
  assert.equal(found[0].kind, "html-double-escaped");

  // ignorePatterns supports both string and RegExp
  const filtered = findDoubleEscapedHtmlEntities(dirtyHtml, {
    ignorePatterns: ["&amp;amp;", /&amp;#x?[\da-f]+;/i],
  });
  assert.equal(filtered.some((v) => v.entity === "&amp;amp;"), false);
  assert.equal(filtered.some((v) => v.entity === "&amp;#39;"), false);
  assert.equal(filtered.some((v) => v.entity === "&amp;rarr;"), true);
});

test("findLeakedJsEntities detects JSX/DOM text-node entities and prose leaks while allowing escapers and SVG", () => {
  // Clean JS: HTML escape helper, regexes, comments, SVG data URIs, normal Unicode
  const cleanJs = `
    // Comment with &rarr; and &amp;amp; should be ignored
    /* Block comment with &mdash; should be ignored */
    const re = /&amp;|&lt;|&gt;|&rarr;/g;
    function escapeHtml(text) {
      let out = "";
      for (const ch of text) {
        if (ch === "&") out += "&amp;";
        else if (ch === "<") out += "&lt;";
        else if (ch === ">") out += "&gt;";
        else if (ch === '"') out += "&quot;";
        else if (ch === "'") out += "&#39;";
        else out += ch;
      }
      return out;
    }
    const svg = "data:image/svg+xml,<svg><text>A &amp; B</text></svg>";
    const htmlTpl = "<div><span>A &amp; B</span></div>";
    const doc = "<!DOCTYPE html><p>A &amp; B</p>";
    const ui = _jsx("p", { children: "Fast → Clean — Zero shadows" });
    const url = "https://example.com/?a=1&b=2&c=3";
    const math = 10 / 2 / 5;
    const escaped = "line1\\nline2\\t\\r\\\\ok";
  `;
  assert.equal(findLeakedJsEntities(cleanJs).length, 0);
  assert.equal(findLeakedJsEntities("const plain = 123;").length, 0);

  // Dirty JS: direct JSX children, createElement, textContent, createTextNode, data objects, template literals, double-escaped
  const dirtyJs = `
    const a = _jsx("span", { children: "&amp;" });
    const b = _jsxs("div", { children: ["Next ", "&rarr;"] });
    const c = React.createElement("p", null, "Build &amp; Test");
    el.textContent = "&lt;div&gt;";
    document.createTextNode("&mdash;");
    const data = { title: "Fast &mdash; Flat", label: "Docs &rarr; Guide", tag: "&lt;Button /&gt;" };
    const dbl = "Double &amp;lt; escaped";
    const tpl = \`Hello \${name} &nbsp; world\`;
  `;
  const violations = findLeakedJsEntities(dirtyJs, { file: "assets/app.js" });
  const kinds = new Set(violations.map((v) => v.kind));
  const ents = violations.map((v) => v.entity);

  assert.ok(kinds.has("js-text-node-entity"));
  assert.ok(kinds.has("js-leaked-entity"));
  assert.ok(kinds.has("js-double-escaped"));
  assert.ok(ents.includes("&amp;"));
  assert.ok(ents.includes("&rarr;"));
  assert.ok(ents.includes("&lt;"));
  assert.ok(ents.includes("&gt;"));
  assert.ok(ents.includes("&mdash;"));
  assert.ok(ents.includes("&amp;lt;"));
  assert.ok(ents.includes("&nbsp;"));

  // ignorePatterns suppresses targeted matches
  const ignored = findLeakedJsEntities(dirtyJs, {
    ignorePatterns: ["&amp;", "&rarr;", "&mdash;", "&lt;", "&gt;", "&nbsp;"],
  });
  assert.equal(ignored.length, 0);

  const formatted = formatEntityViolations(violations);
  assert.match(formatted, /assets\/app\.js:/);
  assert.equal(formatEntityViolations([]), "");
});

test("verifyNoLiteralEntities scans directories, throws on leaks, and supports CLI execution", () => {
  assert.throws(() => verifyNoLiteralEntities("/nonexistent/wrapup-entity-check"), /does not exist/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wrapup-verify-test-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "assets"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "index.html"),
      "<!doctype html><html><body><p>Clean &amp; Unicode → OK</p></body></html>",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "assets", "bundle.js"),
      'export const x = _jsx("p", { children: "Clean → OK" });\n',
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "assets", "bundle.js.map"),
      '{"sourcesContent":["&amp;amp; ignored sourcemap"]}',
      "utf8"
    );

    const okRes = verifyNoLiteralEntities(tmpDir);
    assert.equal(okRes.ok, true);
    assert.equal(okRes.htmlFiles, 1);
    assert.equal(okRes.jsFiles, 1);
    assert.equal(okRes.scannedFiles, 2);
    assert.equal(okRes.violations.length, 0);

    // CLI passes on clean directory
    const cliScript = path.join(rootDir, "scripts", "verify-entities.mjs");
    const cliOk = execFileSync(process.execPath, [cliScript, tmpDir], { encoding: "utf8" });
    assert.match(cliOk, /OK: scanned 1 HTML and 1 JS file/);

    // Introduce leaks in HTML and JS
    fs.writeFileSync(
      path.join(tmpDir, "index.html"),
      "<!doctype html><html><body><p>Broken &amp;rarr; arrow</p></body></html>",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "assets", "bundle.js"),
      'export const y = _jsx("span", { children: "Next &rarr;" });\n',
      "utf8"
    );

    const nonThrow = verifyNoLiteralEntities(tmpDir, { throwOnError: false });
    assert.equal(nonThrow.ok, false);
    assert.equal(nonThrow.violations.length, 2);

    // Selective flags
    const htmlOnly = verifyNoLiteralEntities(tmpDir, { throwOnError: false, checkJs: false });
    assert.equal(htmlOnly.violations.length, 1);
    assert.equal(htmlOnly.violations[0].kind, "html-double-escaped");

    const jsOnly = verifyNoLiteralEntities(tmpDir, { throwOnError: false, checkHtml: false });
    assert.equal(jsOnly.violations.length, 1);
    assert.equal(jsOnly.violations[0].kind, "js-text-node-entity");

    // Default throwOnError: true throws descriptive Error
    assert.throws(
      () => verifyNoLiteralEntities(tmpDir),
      /Literal or double-escaped HTML entities detected/
    );

    // CLI exits non-zero on leaks
    assert.throws(() => {
      execFileSync(process.execPath, [cliScript, tmpDir], { encoding: "utf8", stdio: "pipe" });
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
