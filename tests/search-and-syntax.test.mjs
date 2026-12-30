import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderSSR, React } from "./test-env.mjs";

import {
  tokenizeSearchText,
  editDistanceWithin1,
  buildDocsSearchIndex,
  scoreSearchEntry,
  runSearchQuery,
  makeSearchSnippet,
  highlightSearchSnippet,
  renderSearchHighlight,
  UPLIGHT_SYNTAX_TOKENS,
  getSyntaxTokenClass,
  tokenizeLine,
  highlightCode,
} from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

describe("Search Engine Benchmark (Korean/English BM25, Typo Tolerance, Highlight XSS)", () => {
  it("tokenizeSearchText extracts English words and Korean character bigrams", () => {
    const ko = tokenizeSearchText("디자인시스템 컴포넌트");
    assert.ok(ko.includes("디자인시스템"));
    assert.ok(ko.includes("디자"));
    assert.ok(ko.includes("자인"));
    assert.ok(ko.includes("컴포"));
    assert.ok(ko.includes("넌트"));
    assert.deepEqual(tokenizeSearchText(""), []);
  });

  it("tokenizeSearchText handles mixed Korean, English, and numeric tokens", () => {
    const mixed = tokenizeSearchText("Dark Mode 다크모드 v0.2");
    assert.ok(mixed.includes("dark"));
    assert.ok(mixed.includes("mode"));
    assert.ok(mixed.includes("다크"));
    assert.ok(mixed.includes("모드"));
  });

  it("editDistanceWithin1 matches exact, deletion, insertion, substitution, and adjacent transposition", () => {
    assert.equal(editDistanceWithin1("button", "button"), true);
    assert.equal(editDistanceWithin1("buton", "button"), true);
    assert.equal(editDistanceWithin1("buttton", "button"), true);
    assert.equal(editDistanceWithin1("buttan", "button"), true);
    assert.equal(editDistanceWithin1("btuton", "button"), true);
    assert.equal(editDistanceWithin1("compnent", "component"), true);
  });

  it("editDistanceWithin1 rejects distance >= 2 and strings shorter than 3 chars", () => {
    assert.equal(editDistanceWithin1("btn", "button"), false);
    assert.equal(editDistanceWithin1("abcdef", "abxyef"), false);
    assert.equal(editDistanceWithin1("ab", "ac"), false);
    assert.equal(editDistanceWithin1("abc", "abxyz"), false);
  });

  it("BM25 ranks Title > Heading/Crumb > Body-only matches", () => {
    const corpus = [
      { id: "body-only", kind: "section", title: "Overview", crumb: "General", excerpt: "Mentions dialog once.", searchText: "overview general mentions dialog once", path: "/docs/overview" },
      { id: "crumb-match", kind: "section", title: "Keyboard", crumb: "Dialog Guide", excerpt: "Press Escape.", searchText: "keyboard dialog guide press escape", path: "/docs/dialog" },
      { id: "title-match", kind: "chapter", title: "Dialog", crumb: "Docs / Overlays", excerpt: "Accessible modal.", searchText: "dialog docs overlays accessible modal", path: "/docs/dialog" },
    ];
    const res = runSearchQuery(corpus, "dialog", 10);
    assert.deepEqual(res.map((r) => r.id), ["title-match", "crumb-match", "body-only"]);
  });

  it("matches Korean compound bigram queries and mixed Korean/English queries", () => {
    const index = buildDocsSearchIndex({
      chapters: [
        {
          slug: "design",
          group: "디자인 시스템",
          title: "타이포그래피와 컬러",
          description: "다크모드와 라이트모드 토큰 가이드",
          sections: [
            { id: "tokens", heading: "디자인 토큰", body: "모노크롬 컴포넌트 간격과 폰트 스케일" },
          ],
        },
        {
          slug: "overlay",
          group: "컴포넌트",
          title: "모달 다이얼로그",
          description: "포커스 트랩과 키보드 접근성",
          sections: [
            { id: "focus", heading: "포커스 관리", body: "Escape 키로 닫기 및 포커스 복원" },
          ],
        },
      ],
    });

    assert.equal(runSearchQuery(index, "다크모드", 5)[0].path, "/docs/design");
    assert.ok(runSearchQuery(index, "모노크롬", 5).some((r) => r.hash === "tokens"));
    assert.equal(runSearchQuery(index, "Escape 포커스", 5)[0].hash, "focus");
    assert.ok(runSearchQuery(index, "디자인시스템", 5).length >= 1);
  });

  it("matches typo queries (edit distance <= 1) and camelCase substring identifiers", () => {
    const corpus = [
      { id: "comp", kind: "chapter", title: "Components", crumb: "Docs", excerpt: "UI components", searchText: "components ui components", path: "/docs/components" },
      { id: "acc", kind: "chapter", title: "Accordion", crumb: "Docs", excerpt: "Expandable list", searchText: "accordion expandable list", path: "/docs/accordion" },
      { id: "doc", kind: "chapter", title: "Documentation", crumb: "Docs", excerpt: "Portal layout", searchText: "documentation portal layout", path: "/docs/docs" },
      { id: "sub", kind: "section", title: "SiteHeaderActions", crumb: "HeaderSlot", excerpt: "Renders searchTriggerButton", searchText: "siteheaderactions headerslot renders searchtriggerbutton", path: "/docs/header" },
    ];

    assert.equal(runSearchQuery(corpus, "compnents", 5)[0].id, "comp");
    assert.equal(runSearchQuery(corpus, "acordion", 5)[0].id, "acc");
    assert.equal(runSearchQuery(corpus, "documntation", 5)[0].id, "doc");
    assert.equal(runSearchQuery(corpus, "headeractions", 5)[0].id, "sub");
    assert.equal(runSearchQuery(corpus, "triggerbutton", 5)[0].id, "sub");
    assert.equal(scoreSearchEntry(corpus[0], "", []), 0);
  });

  it("makeSearchSnippet centers around multi-token query matches on long text", () => {
    const longText = "A".repeat(80) + " accessible focus trap modal " + "B".repeat(80);
    const snippet = makeSearchSnippet(longText, "nonexistent focus");
    assert.match(snippet, /focus trap/);
    assert.ok(snippet.startsWith("..."));
    assert.ok(snippet.endsWith("..."));
  });

  it("highlightSearchSnippet and renderSearchHighlight merge overlaps and escape XSS payloads", () => {
    assert.deepEqual(highlightSearchSnippet("", "a"), []);
    assert.deepEqual(highlightSearchSnippet("Hello", ""), [{ text: "Hello", match: false }]);
    assert.equal(highlightSearchSnippet("Search modal for Search docs", "search docs").filter((s) => s.match).length, 3);

    const xss = '<script>alert("xss")</script> dialog';
    const html = renderSSR(React.createElement("div", null, renderSearchHighlight(xss, "dialog script")));
    assert.equal(html.includes("<script>"), false);
    assert.match(html, /<span>&lt;<\/span><mark class="wu-search-mark">script<\/mark>/);
    assert.match(html, /<mark class="wu-search-mark">dialog<\/mark>/);
  });
});

describe("UpLight Syntax Token Schema Alignment", () => {
  it("UPLIGHT_SYNTAX_TOKENS covers all 11 UpLight semantic roles across tokens.css, uplight.css, and typography.css", () => {
    const tokensCss = fs.readFileSync(path.join(rootDir, "src", "styles", "tokens.css"), "utf8");
    const typoCss = fs.readFileSync(path.join(rootDir, "src", "styles", "typography.css"), "utf8");
    const uplightCss = fs.readFileSync(
      path.join(rootDir, "node_modules", "@kennethanceyer", "uplight", "themes", "css", "uplight.css"),
      "utf8"
    );

    const expectedRoles = [
      "comment", "keyword", "type", "string", "number",
      "func", "decorator", "property", "tag", "operator", "variable",
    ];
    assert.deepEqual(Object.keys(UPLIGHT_SYNTAX_TOKENS).sort(), expectedRoles.sort());

    for (const role of expectedRoles) {
      const def = UPLIGHT_SYNTAX_TOKENS[role];
      assert.equal(getSyntaxTokenClass(role), def.className);
      assert.ok(uplightCss.includes(`${def.cssVar}:`), `uplight.css missing ${def.cssVar}`);
      assert.ok(tokensCss.includes(`${def.tokenVar}: var(${def.cssVar})`), `tokens.css missing ${def.tokenVar} -> ${def.cssVar}`);
      assert.ok(typoCss.includes(`.${def.className}`), `typography.css missing .${def.className}`);
    }
    assert.equal(getSyntaxTokenClass("unknown-role"), "");
  });

  it("tokenizeLine emits UpLight roles cleanly for UP, UPX, JSON, TOML, Bash, and multiline blocks", () => {
    const upToks = tokenizeLine("const count: int = 42 + myVar", "up");
    assert.ok(upToks.some((t) => t.role === "keyword" && t.text === "const"));
    assert.ok(upToks.some((t) => t.role === "variable" && t.text === "count"));
    assert.ok(upToks.some((t) => t.role === "type" && t.text === "int"));
    assert.ok(upToks.some((t) => t.role === "number" && t.text === "42"));

    assert.ok(tokenizeLine("<Dialog open={true} />", "upx").some((t) => t.role === "tag" && t.text === "Dialog"));
    assert.ok(tokenizeLine('  "version": "0.2.15"', "json").some((t) => t.role === "property"));
    assert.ok(tokenizeLine('name = "wrapup" # pkg', "toml").some((t) => t.role === "property"));
    assert.ok(tokenizeLine('npm install --save "wrapup" $HOME', "bash").some((t) => t.role === "decorator"));

    const rendered = renderSSR(React.createElement("code", null, highlightCode("/* multi\nline */\nlet x = 1", "js")));
    assert.match(rendered, /class="tok-cmt"/);
    assert.match(rendered, /class="tok-var"/);
  });

  it("highlights up v0.5.16 keywords/types, octal/binary/hex/scientific numbers, method calls on ints, ranges, and emits zero-any dist/index.d.ts", () => {
    const kws = tokenizeLine("priv abstract freeze assert drop distinct join left cross groupby having skip record scope atomic do readonly satisfies", "up");
    for (const kw of ["priv", "abstract", "freeze", "assert", "drop", "distinct", "join", "left", "cross", "groupby", "having", "skip", "record", "scope", "atomic", "do", "readonly", "satisfies"]) {
      assert.ok(kws.some((t) => t.role === "keyword" && t.text === kw), `missing keyword token for ${kw}`);
    }
    const tys = tokenizeLine("x: uint64, y: ByteBuf, z: Frozen<DateTime>, c: Chan<Json>, s: Simd<float32, 4>, m: Mock, p: FlowPool, d: DOMTokenList, g: UpQueryGroup, w: WebSocket, i: HTMLInputElement", "up");
    for (const ty of ["uint64", "ByteBuf", "Frozen", "DateTime", "Chan", "Json", "Simd", "Mock", "FlowPool", "DOMTokenList", "UpQueryGroup", "WebSocket", "HTMLInputElement"]) {
      assert.ok(tys.some((t) => t.role === "type" && t.text === ty), `missing type token for ${ty}`);
    }
    const numToks = tokenizeLine("const a = 0o755 + 0b1010_0101 + 0xFF_00 + 1e-5 + 2.5E+3", "up");
    for (const num of ["0o755", "0b1010_0101", "0xFF_00", "1e-5", "2.5E+3"]) {
      assert.ok(numToks.some((t) => t.role === "number" && t.text === num), `missing number token for ${num}`);
    }
    const methodOnInt = tokenizeLine("x = 10.abs()", "up");
    assert.ok(methodOnInt.some((t) => t.role === "number" && t.text === "10"), "10.abs() must keep 10 as number");
    assert.ok(methodOnInt.some((t) => t.role === "func" && t.text === "abs"), "10.abs() must tokenize abs as func, not absorb .ab into number");
    const rangeToks = tokenizeLine("for i in 0..10 { xs = [0..=5, ...rest] }", "up");
    assert.ok(rangeToks.some((t) => t.role === "operator" && t.text === ".."), "0..10 must highlight .. as operator");
    assert.ok(rangeToks.some((t) => t.role === "operator" && t.text === "..="), "0..=5 must highlight ..= as operator");
    assert.ok(rangeToks.some((t) => t.role === "operator" && t.text === "..."), "...rest must highlight ... as operator");
    const atOp = tokenizeLine("c = a @ b", "up");
    assert.ok(atOp.some((t) => t.role === "operator" && t.text === "@"), "binary @ must be operator");
    const atCompact = tokenizeLine("c = a@b", "up");
    assert.ok(atCompact.some((t) => t.role === "operator" && t.text === "@"), "compact a@b must tokenize @ as operator");
    const atSpaced = tokenizeLine("c = a @b", "up");
    assert.ok(atSpaced.some((t) => t.role === "operator" && t.text === "@"), "spaced a @b must tokenize @ as operator");
    const atRetDec = tokenizeLine("return @embed(\"a.txt\")", "up");
    assert.ok(atRetDec.some((t) => t.role === "decorator" && t.text === "@embed"), "return @embed must tokenize @embed as decorator");
    const atDec = tokenizeLine("@embed(\"a.txt\")", "up");
    assert.ok(atDec.some((t) => t.role === "decorator" && t.text === "@embed"), "@embed must be decorator");
    const dtsPath = path.join(rootDir, "dist", "index.d.ts");
    if (fs.existsSync(dtsPath)) {
      const dts = fs.readFileSync(dtsPath, "utf8");
      assert.ok(!dts.includes("Record<string, any>"), "dist/index.d.ts must not contain Record<string, any>");
    }
  });
});
