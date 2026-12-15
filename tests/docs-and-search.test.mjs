import test from "node:test";
import assert from "node:assert/strict";
import {
  setupDom,
  teardownDom,
  mountComponent,
  fireClick,
  fireInput,
  fireKeyDown,
  fireEvent,
  waitMs,
  React,
} from "./test-env.mjs";

import {
  DocsLayout,
  SearchModal,
  SearchInput,
  HeaderSearch,
  TableOfContents,
  buildDocsSearchIndex,
} from "../dist/index.js";

const DOCS = [
  {
    slug: "start",
    group: "Basics",
    title: "Getting Started",
    subtitle: "Quick setup",
    description: "Install `wrapup` in minutes.",
    sections: [
      {
        id: "install",
        heading: "Install Package",
        callout: { tone: "info", title: "Note", body: "Works with `uptrans`.", href: "/docs/tokens", linkLabel: "See Tokens" },
        body: "Run `npm install wrapup`.",
        paragraphs: ["Second paragraph with **bold** text."],
        steps: [{ title: "Import styles", text: "Add `import 'wrapup/styles.css'`." }],
        bullets: ["Flat monochrome palette", "Zero drop shadows"],
        widget: "demo-box",
        demo: { light: "/light.png", dark: "/dark.png", alt: "Demo", caption: "Theme preview" },
        codeTitle: "main.upx",
        codeLang: "upx",
        code: "import 'wrapup/styles.css'",
        runnable: true,
        note: "Requires React 18+.",
        table: { headers: ["Prop", "Default"], rows: [["theme", "light"]] },
      },
      {
        id: "verify",
        heading: "Verify Build",
        body: "Run tests and audit.",
      },
    ],
  },
  {
    slug: "tokens",
    group: "System",
    title: "Design Tokens",
    subtitle: "CSS custom properties",
    description: "Semantic monochrome palette.",
    sections: [{ id: "palette", heading: "Palette", body: "Light and Dark tokens." }],
  },
];

test("DocsLayout renders 3-column shell, mobile drawer, filter search, scroll-spy, widgets, pager, and empty fallback", async () => {
  setupDom();
  const emptyView = await mountComponent(React.createElement(DocsLayout, { chapters: [] }));
  assert.equal(emptyView.container.innerHTML, "");
  await emptyView.unmount();

  let navigated = "";
  let playgroundCode = "";

  const view = await mountComponent(React.createElement(DocsLayout, {
    chapters: DOCS,
    activeSlug: "start",
    navigate: (p) => { navigated = p; },
    theme: "dark",
    onExecuteCode: async () => ({ ok: true, output: "ok", elapsedMs: 3, engine: "upx" }),
    onOpenPlayground: (code) => { playgroundCode = code; },
    renderWidget: (name) => React.createElement("div", { className: "custom-widget" }, name),
    sidebarFooter: React.createElement("div", { className: "sb-foot" }, "Extra"),
    editUrl: "https://github.com/KennethanCeyer/wrapup",
    issueUrl: "https://github.com/KennethanCeyer/wrapup/issues",
  }));

  assert.ok(view.container.querySelector(".custom-widget"));
  assert.ok(view.container.querySelector(".sb-foot"));
  assert.ok(view.container.querySelector('img[src="/dark.png"]'));
  assert.ok(view.container.querySelector(".docs-contrib-bar"));

  // Mobile drawer toggle & chapter selection
  const mobileBtn = view.container.querySelector(".docs-mobile-toggle");
  await fireClick(mobileBtn);
  assert.ok(view.container.querySelector(".docs-mobile-drawer"));
  const mobNavBtns = view.container.querySelectorAll(".docs-mobile-drawer .docs-nav-btn");
  await fireClick(mobNavBtns[1]);
  assert.equal(navigated, "/docs/tokens");
  assert.equal(view.container.querySelector(".docs-mobile-drawer"), null);

  // Sidebar search filter
  const searchInput = view.container.querySelector(".docs-search-input");
  await fireInput(searchInput, "Palette");
  const visibleBtns = view.container.querySelectorAll(".docs-sidebar .docs-nav-btn");
  assert.equal(visibleBtns.length, 1);
  assert.equal(visibleBtns[0].textContent, "Design Tokens");
  await fireInput(searchInput, "");

  // Trigger scroll-spy
  const h2Verify = view.container.querySelector("#verify");
  h2Verify.getBoundingClientRect = () => ({ top: 80 });
  await fireEvent(window, "scroll");
  const activeToc = view.container.querySelector(".docs-toc-link.is-active");
  assert.equal(activeToc.textContent, "Verify Build");

  // Pager next button & CodeBlock playground action
  await fireClick(view.container.querySelector(".docs-pager-btn"));
  assert.equal(navigated, "/docs/tokens");

  const runBtn = view.container.querySelector(".code-run-btn");
  await fireClick(runBtn);
  assert.ok(view.container.querySelector(".code-output"));
  const pgBtn = view.container.querySelector(".code-actions button:nth-child(2)");
  await fireClick(pgBtn);
  assert.ok(playgroundCode.includes("wrapup/styles.css"));

  await view.unmount();
  teardownDom();
});

test("SearchModal handles open, query, keyboard navigation, clear, empty state, backdrop, and custom select", async () => {
  setupDom();
  const items = buildDocsSearchIndex({
    pages: [{ id: "p1", title: "Home", excerpt: "Landing", path: "/" }],
    chapters: DOCS,
    presets: [{ id: "pr1", label: "Preset One", code: "print(1)", path: "/playground" }],
  });

  const closedView = await mountComponent(React.createElement(SearchModal, { open: false, items }));
  assert.equal(closedView.container.innerHTML, "");
  await closedView.unmount();

  let closedCount = 0;
  let navTarget = null;
  let selectedCustom = null;

  const view = await mountComponent(React.createElement(SearchModal, {
    open: true,
    items,
    onClose: () => { closedCount += 1; },
    navigate: (p, h) => { navTarget = { p, h }; },
    onSelectItem: (item) => {
      if (item.kind === "preset") {
        selectedCustom = item;
        return true;
      }
      return false;
    },
    emptyHint: "Try another term.",
  }));

  await waitMs(40);
  const input = view.container.querySelector(".search-input");
  const modal = view.container.querySelector(".search-modal");

  // Navigate with ArrowDown / ArrowUp / Enter
  await fireKeyDown(modal, "ArrowDown");
  await fireKeyDown(modal, "ArrowUp");
  await fireKeyDown(modal, "Enter");
  assert.equal(closedCount, 1);
  assert.ok(navTarget);

  // Filter to preset and select via click
  await fireInput(input, "Preset One");
  const firstOpt = view.container.querySelector(".search-item");
  await fireEvent(firstOpt, "mouseover");
  await fireClick(firstOpt);
  assert.equal(selectedCustom.id, "preset-pr1");

  // Empty state and Clear button
  await fireInput(input, "zzzz_no_match");
  assert.ok(view.container.querySelector(".search-empty"));
  assert.ok(view.container.textContent.includes("Try another term."));
  await fireClick(view.container.querySelector(".search-clear-btn"));
  assert.equal(input.value, "");

  // Escape (modal + window) & backdrop click
  await fireKeyDown(modal, "Escape");
  assert.ok(closedCount >= 3);
  await fireKeyDown(window, "Escape");
  assert.ok(closedCount >= 4);
  await fireClick(view.container.querySelector(".search-backdrop"));
  assert.ok(closedCount >= 5);

  await view.unmount();
  teardownDom();
});

test("SearchInput and HeaderSearch handle typing, clearing, toggling, blurring, and submit", async () => {
  setupDom();
  let val = "";
  const v1 = await mountComponent(React.createElement(SearchInput, {
    value: val,
    onChange: (next) => { val = next; },
    className: "si-extra",
  }));
  assert.ok(v1.container.querySelector(".search-input-icon"));
  await fireInput(v1.container.querySelector("input"), "wrapup");
  assert.equal(val, "wrapup");
  await v1.rerender(React.createElement(SearchInput, {
    value: "wrapup",
    onChange: (next) => { val = next; },
  }));
  await fireClick(v1.container.querySelector(".search-input-clear"));
  assert.equal(val, "");
  await v1.unmount();

  let submitted = "";
  const v2 = await mountComponent(React.createElement(HeaderSearch, {
    placeholder: "Find posts",
    onSubmitQuery: (q) => { submitted = q; },
    className: "hs-extra",
  }));
  const btn = v2.container.querySelector(".header-search-btn");
  const inp = v2.container.querySelector(".header-search-input");
  await fireClick(btn);
  await waitMs(80);
  assert.ok(v2.container.querySelector(".header-search.is-open"));
  // Toggle closed when empty (mousedown must not blur-reopen)
  await fireEvent(btn, "mousedown");
  await fireClick(btn);
  assert.equal(v2.container.querySelector(".header-search.is-open"), null);
  // Open, type, submit via button & form
  await fireClick(btn);
  await fireInput(inp, "monochrome");
  await fireClick(btn);
  assert.equal(submitted, "monochrome");
  await fireEvent(v2.container.querySelector("form"), "submit");
  assert.equal(submitted, "monochrome");
  // Clear and blur closes it
  await fireInput(inp, "");
  await fireEvent(inp, "focusout");
  assert.equal(v2.container.querySelector(".header-search.is-open"), null);
  await v2.unmount();
  teardownDom();
});

test("TableOfContents calculates proportional layout, tracks scroll progress, collapses >12 headings, and jumps on click", async () => {
  setupDom();
  const empty = await mountComponent(React.createElement(TableOfContents, { headings: [] }));
  assert.equal(empty.container.innerHTML, "");
  await empty.unmount();

  // Create target headings in DOM
  const h1 = document.createElement("h2");
  h1.id = "sec-1";
  h1.getBoundingClientRect = () => ({ top: 100 });
  const h2 = document.createElement("h3");
  h2.id = "sec-2";
  h2.getBoundingClientRect = () => ({ top: 400 });
  const endEl = document.createElement("div");
  endEl.id = "article-end";
  endEl.getBoundingClientRect = () => ({ top: 900 });
  document.body.appendChild(h1);
  document.body.appendChild(h2);
  document.body.appendChild(endEl);

  let scrolled = null;
  window.scrollTo = (arg) => { scrolled = arg; };

  const view = await mountComponent(React.createElement(TableOfContents, {
    headings: [
      { level: 2, text: "Section One", slug: "sec-1" },
      { level: 3, text: "Subsection", slug: "sec-2" },
    ],
    endElementId: "article-end",
    className: "toc-extra",
  }));

  assert.equal(view.container.querySelectorAll(".toc-link").length, 2);
  Object.defineProperty(window, "scrollY", { value: 300, configurable: true });
  await fireEvent(window, "scroll");
  await fireEvent(window, "resize");
  await waitMs(130);

  await fireClick(view.container.querySelectorAll(".toc-link")[1]);
  assert.ok(scrolled && typeof scrolled.top === "number");
  await view.unmount();

  // >12 headings collapses H3s and handles <2 DOM elements
  const many = Array.from({ length: 14 }, (_, i) => ({
    level: i % 2 === 0 ? 2 : 3,
    text: `H${i}`,
    slug: `missing-${i}`,
  }));
  const vMany = await mountComponent(React.createElement(TableOfContents, { headings: many }));
  assert.equal(vMany.container.querySelectorAll(".toc-link").length, 7);
  await vMany.unmount();

  // Span <= 0 fallback
  h2.getBoundingClientRect = () => ({ top: 100 });
  const vZeroSpan = await mountComponent(React.createElement(TableOfContents, {
    headings: [
      { level: 2, text: "A", slug: "sec-1" },
      { level: 2, text: "B", slug: "sec-2" },
    ],
  }));
  assert.equal(vZeroSpan.container.querySelectorAll(".toc-link").length, 2);
  await vZeroSpan.unmount();

  teardownDom();
});
