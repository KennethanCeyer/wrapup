import test from "node:test";
import assert from "node:assert/strict";
import { setupDom, teardownDom, renderSSR, mountComponent, fireClick, React } from "./test-env.mjs";

import {
  renderInline,
  generatePattern,
  hashPatternSeed,
  PATTERN_COUNT,
  formatPlainSuperscriptText,
  renderSuperscriptText,
  normalizePath,
  parseRouteHash,
  isRouteActive,
  scrollToElementById,
  DEFAULT_THEME_STORAGE_KEY,
  resolveInitialTheme,
  applyTheme,
  toggleThemeValue,
  cleanSearchText,
  makeSearchSnippet,
  buildDocsSearchIndex,
  scoreSearchEntry,
  runSearchQuery,
  highlightLine,
  highlightCode,
  WRAPUP_ATTRIBUTION_URL,
  WRAPUP_ATTRIBUTION_TEXT,
  ATTRIBUTION_SNIPPETS,
  getAttributionSnippet,
} from "../dist/index.js";

test("inlineMarkdown renders code, bold, internal/external links, and null safely", async () => {
  assert.equal(renderInline(""), null);
  assert.equal(renderInline(null), null);

  setupDom();
  let navigated = "";
  const node = React.createElement(
    "div",
    null,
    renderInline("Run `up build` with **zero** GC or visit [Docs](/docs/start) and [Home](https://wrapup.uplang.dev). Unclosed `code **bold [link](", (p) => {
      navigated = p;
    })
  );

  const html = renderSSR(node);
  assert.match(html, /<code class="wu-inline-code inline-code">up build<\/code>/);
  assert.match(html, /<strong>zero<\/strong>/);
  assert.match(html, /href="\/docs\/start"/);
  assert.match(html, /target="_blank"/);

  const view = await mountComponent(node);
  const internalLink = view.container.querySelector('a[href="/docs/start"]');
  await fireClick(internalLink);
  assert.equal(navigated, "/docs/start");
  await view.unmount();

  // Without navigate callback internal link still renders cleanly
  const view2 = await mountComponent(React.createElement("div", null, renderInline("[Docs](/docs)")));
  await fireClick(view2.container.querySelector("a"));
  await view2.unmount();
  teardownDom();
});

test("pattern generator is deterministic across seeds and themes", () => {
  assert.equal(PATTERN_COUNT, 20);
  const lightA = generatePattern("light", "alpha");
  const lightA2 = generatePattern("light", "alpha");
  const darkA = generatePattern("dark", "alpha");
  assert.equal(lightA, lightA2);
  assert.notEqual(lightA, darkA);
  assert.ok(hashPatternSeed("") >= 0);
  assert.ok(lightA.includes("var(--pattern-rgb)"));
  assert.ok(darkA.includes("0.15") || darkA.includes("0.20") || darkA.includes("0.25"));
});

test("superscript helpers format plain text and render JSX sup nodes", () => {
  assert.equal(formatPlainSuperscriptText(""), "");
  assert.equal(formatPlainSuperscriptText("Hello (^1) world ^(beta)"), "Hello (1) world (beta)");

  assert.equal(renderSuperscriptText(""), null);
  assert.equal(renderSuperscriptText("plain text"), "plain text");

  const html = renderSSR(React.createElement("p", null, renderSuperscriptText("Alpha (^1) and ^(2) tail")));
  assert.match(html, /<sup class="wu-inline-sup inline-sup">1<\/sup>/);
  assert.match(html, /<sup class="wu-inline-sup inline-sup">2<\/sup>/);
  assert.match(html, /tail/);
});

test("router helpers normalize paths, parse hashes, match routes, and scroll", () => {
  assert.equal(normalizePath(""), "/");
  assert.equal(normalizePath("/"), "/");
  assert.equal(normalizePath("docs/intro/?a=1#sec"), "/docs/intro");
  assert.equal(normalizePath("/docs/"), "/docs");
  assert.equal(normalizePath("?only=query"), "/");

  assert.equal(parseRouteHash("/docs#intro"), "intro");
  assert.equal(parseRouteHash("/docs", "#explicit"), "explicit");
  assert.equal(parseRouteHash("/docs", "raw"), "raw");
  assert.equal(parseRouteHash("/docs"), "");

  assert.equal(isRouteActive("/docs", "/docs"), true);
  assert.equal(isRouteActive("/docs/start", "/docs", { matchPrefix: true }), true);
  assert.equal(isRouteActive("/docs/start", "/", { matchPrefix: true }), false);
  assert.equal(isRouteActive("/install", "/downloads", { aliases: ["/install"] }), true);
  assert.equal(isRouteActive("/about", "/downloads", { aliases: ["/install"] }), false);

  setupDom();
  let scrolledTo = null;
  window.scrollTo = (arg) => {
    scrolledTo = arg;
  };
  assert.equal(scrollToElementById("missing"), false);
  const el = document.createElement("div");
  el.id = "target-sec";
  el.getBoundingClientRect = () => ({ top: 240 });
  document.body.appendChild(el);
  assert.equal(scrollToElementById("target-sec", 80), true);
  assert.equal(scrolledTo.top, 160);
  assert.equal(scrollToElementById("target-sec"), true);
  teardownDom();
});

test("theme helpers resolve attribute, localStorage, matchMedia, apply, and toggle", () => {
  assert.equal(DEFAULT_THEME_STORAGE_KEY, "wrapup-theme");
  assert.equal(toggleThemeValue("dark"), "light");
  assert.equal(toggleThemeValue("light"), "dark");

  setupDom({
    matchMedia: () => ({ matches: true }),
  });
  assert.equal(resolveInitialTheme("test-theme"), "dark");

  applyTheme("light", "test-theme");
  assert.equal(document.documentElement.getAttribute("data-theme"), "light");
  assert.equal(window.localStorage.getItem("test-theme"), "light");
  assert.equal(resolveInitialTheme("test-theme"), "light");

  document.documentElement.removeAttribute("data-theme");
  assert.equal(resolveInitialTheme("test-theme"), "light");

  window.localStorage.removeItem("test-theme");
  window.matchMedia = () => ({ matches: false });
  assert.equal(resolveInitialTheme("test-theme"), "light");

  applyTheme("dark");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  teardownDom();
});

test("search utilities build index, score matches, make snippets, and run queries", () => {
  assert.equal(cleanSearchText(""), "");
  assert.equal(cleanSearchText("`code` **bold**   text "), "code bold text");

  const longText = "a".repeat(60) + "targetKeyword" + "b".repeat(80);
  assert.equal(makeSearchSnippet("short", "short"), "short");
  assert.ok(makeSearchSnippet(longText, "").endsWith("..."));
  assert.ok(makeSearchSnippet(longText, "missing").endsWith("..."));
  const focused = makeSearchSnippet(longText, "targetkeyword");
  assert.ok(focused.includes("targetKeyword"));
  assert.ok(focused.startsWith("..."));

  const items = buildDocsSearchIndex({
    pages: [
      { id: "p-home", title: "Storyboard", excerpt: "Interactive component showcase", keywords: "preview", path: "/storyboard" },
    ],
    chapters: [
      {
        slug: "getting-started",
        group: "Core",
        title: "Getting Started",
        subtitle: "Install wrapup",
        description: "Install and configure wrapup.",
        sections: [
          {
            id: "install",
            heading: "Installation",
            body: "Run npm install wrapup.",
            paragraphs: ["Extra detail paragraph."],
            bullets: ["Supports uptrans web bundle"],
            steps: [{ title: "Step 1", text: "Import styles.css" }],
            table: { headers: ["Prop", "Type"], rows: [["theme", "light | dark"]] },
            note: "Requires React 18 or 19.",
          },
        ],
      },
    ],
    presets: [
      { id: "basic", label: "Basic Header", code: "<SiteHeader />", path: "/storyboard" },
    ],
  });

  assert.equal(items.length, 4);
  const emptyResults = runSearchQuery(items, "");
  assert.equal(emptyResults.length, 2);
  const limitedEmpty = runSearchQuery(items, "", 1);
  assert.equal(limitedEmpty.length, 1);

  const exact = runSearchQuery(items, "Storyboard");
  assert.equal(exact[0].id, "p-home");

  const sectionMatch = runSearchQuery(items, "uptrans styles.css");
  assert.ok(sectionMatch.some((x) => x.id === "sec-getting-started-install"));

  assert.equal(scoreSearchEntry(items[0], "zzz", ["zzz"]), 0);
  assert.ok(scoreSearchEntry(items[1], "getting", ["getting"]) > 80);
  assert.ok(scoreSearchEntry(items[1], "started", ["started"]) > 50);
  assert.equal(runSearchQuery([], "test").length, 0);
});

test("syntax highlighter handles up, upx, bash, json, toml, js, text, comments, strings, decorators, numbers, props, tags, and operators", () => {
  const bashComment = renderSSR(React.createElement("pre", null, highlightLine("# comment", "bash", 0)));
  assert.match(bashComment, /tok-cmt/);

  const bashCmd = renderSSR(React.createElement("pre", null, highlightLine("$ sudo FOO=bar npm install --save \"wrapup\" $HOME ${USER} | grep -i 'ok' && ./run # tail", "sh", 0)));
  assert.match(bashCmd, /tok-fn">sudo<\/span>/);
  assert.match(bashCmd, /tok-fn">npm<\/span>/);
  assert.match(bashCmd, /tok-ann">--save<\/span>/);
  assert.match(bashCmd, /tok-prop">FOO<\/span>/);
  assert.match(bashCmd, /tok-prop">\$HOME<\/span>/);
  assert.match(bashCmd, /tok-prop">\$\{USER\}<\/span>/);
  assert.match(bashCmd, /tok-str">&quot;wrapup&quot;<\/span>/);
  assert.match(bashCmd, /tok-op">\|<\/span>/);
  assert.match(bashCmd, /tok-cmt"># tail<\/span>/);

  const bashEsc = renderSSR(React.createElement("pre", null, highlightLine("echo \"a \\\"b\\\"\" > out.txt", "bash", 0)));
  assert.match(bashEsc, /tok-str/);
  assert.match(bashEsc, /tok-op">&gt;<\/span>/);

  const tomlHtml = renderSSR(React.createElement("pre", null, highlightCode("# cfg\n[package]\nname = \"up\" # inline\nport = 8080\nenabled = true\nmode = auto", "toml")));
  assert.match(tomlHtml, /tok-cmt/);
  assert.match(tomlHtml, /tok-type">\[package\]<\/span>/);
  assert.match(tomlHtml, /tok-prop">name<\/span>/);
  assert.match(tomlHtml, /tok-str">&quot;up&quot;<\/span>/);
  assert.match(tomlHtml, /tok-num">8080<\/span>/);
  assert.match(tomlHtml, /tok-num">true<\/span>/);

  const jsonHtml = renderSSR(React.createElement("pre", null, highlightCode('{"name": "up", "ok": true, "n": 42}', "json")));
  assert.match(jsonHtml, /tok-prop">&quot;name&quot;<\/span>/);
  assert.match(jsonHtml, /tok-str">&quot;up&quot;<\/span>/);
  assert.match(jsonHtml, /tok-num">true<\/span>/);
  assert.match(jsonHtml, /tok-num">42<\/span>/);

  const plain = renderSSR(React.createElement("pre", null, highlightLine("raw text", "plain", 0)));
  assert.match(plain, /raw text/);

  const upCode = `@route("/api")\nfunc main() -> int {\n    # comment\n    const ok = true\n    const x = 42\n    return print(obj.value, "hi \\"there\\"")\n}`;
  const upHtml = renderSSR(React.createElement("pre", null, highlightCode(upCode, "up")));
  assert.match(upHtml, /tok-ann/);
  assert.match(upHtml, /tok-kw/);
  assert.match(upHtml, /tok-type/);
  assert.match(upHtml, /tok-cmt/);
  assert.match(upHtml, /tok-num/);
  assert.match(upHtml, /tok-fn/);
  assert.match(upHtml, /tok-prop/);
  assert.match(upHtml, /tok-op/);
  assert.match(upHtml, /tok-str/);

  const upxHtml = renderSSR(React.createElement("pre", null, highlightCode("// jsx\nreturn <CodeBlock lang=\"up\">ok</CodeBlock>", "upx")));
  assert.match(upxHtml, /tok-cmt/);
  assert.match(upxHtml, /tok-tag">CodeBlock<\/span>/);

  const jsHtml = renderSSR(React.createElement("pre", null, highlightCode("// js comment\nconst a = 'ok' // tail", "js")));
  assert.match(jsHtml, /tok-cmt/);
  assert.match(jsHtml, /tok-str/);

  // up: // is floor division operator (NOT a comment), .str() is tok-fn, triple-quoted strings & /* */ block comments span lines cleanly
  const upDivHtml = renderSSR(React.createElement("pre", null, highlightCode("groups = total // 4\ns = sb.str()\nname = file.up", "up")));
  assert.doesNotMatch(upDivHtml, /tok-cmt/);
  assert.match(upDivHtml, /tok-op">\/\/<\/span>/);
  assert.match(upDivHtml, /tok-fn">str<\/span>/);
  assert.match(upDivHtml, /tok-prop">up<\/span>/);

  const upMultiHtml = renderSSR(React.createElement("pre", null, highlightCode(
    '/* inline */\n/* multi\nline comment */\ns = """\nfunc tick() -> int { return 1 }\n""", "ai.up"\nt = """one"""\nb = ```\nhello\n```',
    "up"
  )));
  assert.match(upMultiHtml, /tok-cmt">\/\* inline \*\/<\/span>/);
  assert.match(upMultiHtml, /tok-cmt">line comment \*\/<\/span>/);
  assert.match(upMultiHtml, /tok-str">&quot;&quot;&quot;<\/span><span>, <\/span><span class="tok-str">&quot;ai\.up&quot;<\/span>/);
  assert.match(upMultiHtml, /tok-str">&quot;&quot;&quot;one&quot;&quot;&quot;<\/span>/);
  assert.match(upMultiHtml, /tok-str">```<\/span>/);
});

test("design tokens import UpLight CSS custom properties and map semantic syntax tokens cleanly", async () => {
  const fs = await import("node:fs");
  const { UPLIGHT_DARK, UPLIGHT_LIGHT } = await import("@kennethanceyer/uplight");
  const css = fs.readFileSync(new URL("../dist/tokens.css", import.meta.url), "utf8");
  for (const mapping of [
    "--tok-kw: var(--ul-syn-keyword);",
    "--tok-fn: var(--ul-syn-func);",
    "--tok-type: var(--ul-syn-type);",
    "--tok-str: var(--ul-syn-string);",
    "--tok-num: var(--ul-syn-number);",
    "--tok-ann: var(--ul-syn-decorator);",
    "--tok-prop: var(--ul-syn-property);",
  ]) {
    assert.ok(css.includes(mapping), `tokens.css must map ${mapping}`);
  }
  for (const val of [
    `--ul-syn-keyword: ${UPLIGHT_LIGHT.syntax.keyword};`,
    `--ul-syn-func: ${UPLIGHT_LIGHT.syntax.func};`,
    `--ul-syn-keyword: ${UPLIGHT_DARK.syntax.keyword};`,
    `--ul-syn-func: ${UPLIGHT_DARK.syntax.func};`,
  ]) {
    assert.ok(css.includes(val), `tokens.css must bundle UpLight token ${val}`);
  }
});

test("attribution snippets expose official Powered by @wrapup formats", () => {
  assert.equal(WRAPUP_ATTRIBUTION_URL, "https://wrapup.uplang.dev");
  assert.equal(WRAPUP_ATTRIBUTION_TEXT, "Powered by @wrapup");
  assert.ok(ATTRIBUTION_SNIPPETS.length >= 8);
  assert.equal(getAttributionSnippet("html-inline").id, "html-inline");
  assert.equal(getAttributionSnippet("nonexistent").id, ATTRIBUTION_SNIPPETS[0].id);
  for (const s of ATTRIBUTION_SNIPPETS) {
    assert.ok(s.code.includes("wrapup"), `snippet ${s.id} mentions wrapup`);
  }
});
