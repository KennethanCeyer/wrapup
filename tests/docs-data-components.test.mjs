import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  setupDom,
  teardownDom,
  renderSSR,
  mountComponent,
  fireClick,
  fireInput,
  fireKeyDown,
  waitMs,
  React,
} from "./test-env.mjs";

import {
  CodeBlock,
  parseHighlightLines,
  CodeGroup,
  DataTable,
  Steps,
  FileTree,
  APIParamTable,
  Badge,
  StatusPill,
  Skeleton,
  DocsLayout,
  chapterToMarkdown,
} from "../dist/index.js";

describe("CodeBlock & Synchronized CodeGroup", () => {
  it("parseHighlightLines parses arrays, numbers, comma lists, and ranges", () => {
    assert.deepEqual(parseHighlightLines(null), {});
    assert.deepEqual(parseHighlightLines([2, 5, -1]), { 2: true, 5: true });
    assert.deepEqual(parseHighlightLines("1, , 3-5, 8"), { 1: true, 3: true, 4: true, 5: true, 8: true });
  });

  it("CodeBlock renders line numbers with custom startLine and highlighted lines", () => {
    const html = renderSSR(
      React.createElement(CodeBlock, {
        code: "let a = 1\nlet b = 2\nlet c = 3",
        lang: "up",
        showLineNumbers: true,
        highlightLines: "11",
        startLine: 10,
      })
    );
    assert.match(html, /class="code-pre has-lines"/);
    assert.match(html, /data-line="10"/);
    assert.match(html, /class="code-line is-highlighted" data-line="11"/);
    assert.match(html, /class="code-line-num tnum"/);
  });

  it("CodeGroup synchronizes tabs across multiple instances on the page", async () => {
    setupDom();
    window.localStorage.clear();
    const tabs = [
      { id: "upkg", label: "upkg", icon: "ri-box-3-line", lang: "bash", code: "upkg add wrapup" },
      { id: "npm", label: "npm", lang: "bash", code: "npm install wrapup", showLineNumbers: true, highlightLines: "1" },
      { id: "brew", label: "brew", lang: "bash", code: "brew install up" },
      { id: "locked", label: "locked", lang: "bash", code: "echo no", disabled: true },
    ];
    const changed = [];
    const view = await mountComponent(
      React.createElement(
        "div",
        null,
        React.createElement(CodeGroup, { tabs, syncKey: "pkg-mgr", testId: "cg-1", className: "cg-extra", onChange: (id) => changed.push(id) }),
        React.createElement(CodeGroup, { tabs, syncKey: "pkg-mgr", testId: "cg-2" })
      )
    );
    const cg1 = view.container.querySelector('[data-testid="cg-1"]');
    const cg2 = view.container.querySelector('[data-testid="cg-2"]');
    const npmTab1 = cg1.querySelectorAll('[role="tab"]')[1];

    await fireClick(npmTab1);
    assert.equal(npmTab1.getAttribute("aria-selected"), "true");
    assert.match(cg1.textContent, /npm install wrapup/);
    assert.match(cg2.textContent, /npm install wrapup/);
    assert.equal(window.localStorage.getItem("wrapup-code-group:pkg-mgr"), "npm");
    assert.deepEqual(changed, ["npm"]);

    // Keyboard navigation skips disabled tab
    await fireKeyDown(npmTab1, "ArrowRight");
    assert.match(cg1.textContent, /brew install up/);
    assert.match(cg2.textContent, /brew install up/);

    await view.unmount();
    teardownDom();
  });

  it("CodeGroup restores persisted localStorage tab, supports defaultTab, and reacts to cross-tab storage events", async () => {
    setupDom();
    window.localStorage.setItem("wrapup-code-group:pm2", "brew");
    const tabs = [
      { id: "upkg", label: "upkg", code: "upkg add wrapup" },
      { id: "brew", label: "brew", code: "brew install up" },
    ];
    const view = await mountComponent(React.createElement(CodeGroup, { tabs, syncKey: "pm2" }));
    assert.match(view.container.textContent, /brew install up/);

    // Simulate cross-tab storage event
    const evt = new window.Event("storage");
    Object.defineProperty(evt, "key", { value: "wrapup-code-group:pm2" });
    Object.defineProperty(evt, "newValue", { value: "upkg" });
    window.dispatchEvent(evt);
    await waitMs(10);
    assert.match(view.container.textContent, /upkg add wrapup/);
    await view.unmount();

    const defaultHtml = renderSSR(React.createElement(CodeGroup, { tabs, defaultTab: "brew" }));
    assert.match(defaultHtml.replace(/<[^>]+>/g, ""), /brew install up/);
    assert.equal(renderSSR(React.createElement(CodeGroup, { tabs: [] })), "");
    teardownDom();
  });
});

describe("DataTable, Steps, FileTree, APIParamTable, Badge & Skeleton", () => {
  it("DataTable sorts strings, numbers, and null values with aria-sort announcements", async () => {
    setupDom();
    const columns = [
      { key: "name", label: "Component", sortable: true },
      { key: "size", label: "Size", sortable: true, align: "right", mono: true },
    ];
    const rows = [
      { id: "1", name: "Tabs", size: 2500 },
      { id: "2", name: "Accordion", size: null },
      { id: "3", name: "Dialog", size: 3600 },
      { id: "4", name: "Zeta", size: null },
    ];
    const view = await mountComponent(
      React.createElement(DataTable, { columns, rows, initialSortKey: "name", initialSortDir: "desc", caption: "Inventory" })
    );
    assert.equal(view.container.querySelector("tbody tr td").textContent, "Zeta");
    const nameSort = view.container.querySelectorAll(".wu-sort-btn")[0];
    assert.equal(nameSort.closest("th").getAttribute("aria-sort"), "descending");
    await fireClick(nameSort);
    assert.equal(nameSort.closest("th").getAttribute("aria-sort"), "ascending");
    assert.equal(view.container.querySelector("tbody tr td").textContent, "Accordion");

    // Numeric sort with nulls
    await fireClick(view.container.querySelectorAll(".wu-sort-btn")[1]);
    assert.equal(view.container.querySelector("tbody tr td").textContent, "Tabs");
    await view.unmount();
    teardownDom();
  });

  it("DataTable filters rows, renders custom cells, empty state, clear button, and data-label attributes", async () => {
    setupDom();
    const columns = [
      { key: "name", label: "Name" },
      { key: "status", label: "Status", render: (v) => React.createElement(StatusPill, { tone: "completed", label: v }) },
    ];
    const rows = [
      { id: "1", name: "Dialog", status: "Ready" },
      { id: "2", name: "Drawer", status: "Beta" },
    ];
    const view = await mountComponent(
      React.createElement(DataTable, { columns, rows, searchable: true, cardFallback: false, className: "dt-x" })
    );
    assert.equal(view.container.querySelector("tbody td").getAttribute("data-label"), "Name");
    const input = view.container.querySelector(".wu-datatable-input");
    await fireInput(input, "Dialog");
    assert.equal(view.container.querySelectorAll("tbody tr").length, 1);
    assert.equal(view.container.querySelector(".wu-datatable-count").textContent, "1 / 2");

    await fireInput(input, "none");
    assert.ok(view.container.querySelector(".wu-datatable-empty"));
    await fireClick(view.container.querySelector(".wu-datatable-clear"));
    assert.equal(view.container.querySelectorAll("tbody tr").length, 2);
    await view.unmount();
    teardownDom();
  });

  it("Steps renders numbered steps, icons, badges, inline markdown, and returns empty for []", () => {
    assert.equal(renderSSR(React.createElement(Steps, { items: [] })), "");
    const html = renderSSR(
      React.createElement(Steps, {
        className: "st-x",
        items: [
          { title: "Install", badge: "v0.2", text: "Run `npm install wrapup`" },
          { title: "Import", icon: "ri-code-line", description: "Import **styles.css**" },
        ],
      })
    );
    assert.match(html, /wu-steps/);
    assert.match(html, /v0\.2/);
    assert.match(html, /ri-code-line/);
    assert.match(html, /<strong>styles\.css<\/strong>/);
  });

  it("FileTree supports WAI-ARIA tree keyboard navigation (Arrows, Home, End, Enter, Space) and click toggles", async () => {
    assert.equal(renderSSR(React.createElement(FileTree, { nodes: [] })), "");
    setupDom();
    const selected = [];
    const nodes = [
      {
        name: "src",
        type: "dir",
        children: [
          { name: "index.upx", highlighted: true, badge: "entry", note: "Main export" },
          { name: "styles", type: "dir", defaultOpen: false, children: [{ name: "tokens.css" }] },
        ],
      },
      { name: "package.json" },
    ];
    const view = await mountComponent(
      React.createElement(FileTree, {
        title: "Workspace",
        className: "ft-x",
        nodes,
        selectedId: "src/index.upx",
        onSelect: (n, id) => selected.push(id),
      })
    );
    let rows = view.container.querySelectorAll(".wu-file-tree-row");
    assert.equal(rows.length, 4);

    rows[0].focus();
    await fireKeyDown(rows[0], "ArrowDown");
    await fireKeyDown(rows[1], "ArrowDown");
    await fireKeyDown(rows[2], "ArrowRight"); // opens styles
    rows = view.container.querySelectorAll(".wu-file-tree-row");
    assert.equal(rows.length, 5);

    await fireKeyDown(rows[2], "ArrowRight"); // descends to tokens.css
    assert.equal(document.activeElement, rows[3]);
    await fireKeyDown(rows[3], "ArrowLeft"); // ascends to styles
    assert.equal(document.activeElement, rows[2]);
    await fireKeyDown(rows[2], "ArrowLeft"); // collapses styles
    rows = view.container.querySelectorAll(".wu-file-tree-row");
    assert.equal(rows.length, 4);

    await fireKeyDown(rows[2], "ArrowUp");
    assert.equal(document.activeElement, rows[1]);
    await fireKeyDown(rows[1], "End");
    assert.equal(document.activeElement, rows[3]);
    await fireKeyDown(rows[3], "Enter");
    assert.deepEqual(selected, ["package.json"]);
    await fireKeyDown(rows[3], "Home");
    assert.equal(document.activeElement, rows[0]);

    await fireClick(rows[0]);
    assert.equal(view.container.querySelectorAll(".wu-file-tree-row").length, 2);
    await view.unmount();
    teardownDom();
  });

  it("APIParamTable renders props, types, defaults, required & deprecated indicators", () => {
    assert.equal(renderSSR(React.createElement(APIParamTable, { params: [] })), "");
    const html = renderSSR(
      React.createElement(APIParamTable, {
        title: "Dialog Props",
        className: "api-x",
        params: [
          { name: "open", type: "boolean", required: true, description: "Controls visibility." },
          { name: "size", type: '"sm" | "md" | "lg"', defaultValue: '"md"', description: "Panel width." },
          { name: "legacy", deprecated: true, description: "Use `open` instead." },
        ],
      })
    );
    assert.match(html, /Dialog Props/);
    assert.match(html, /is-required/);
    assert.match(html, /is-deprecated/);
    assert.match(html, /&quot;md&quot;/);
  });

  it("Badge and StatusPill render solid, outline, default, mono, and dot+pulse variants", () => {
    const html = renderSSR(
      React.createElement(
        "div",
        null,
        React.createElement(Badge, { variant: "solid", tone: "online", icon: "ri-check-line", className: "b-x" }, "Ready"),
        React.createElement(Badge, { variant: "outline", mono: true, label: "v0.2.15" }),
        React.createElement(Badge, { tone: "invalid", label: "Fallback" }),
        React.createElement(StatusPill, { tone: "running", label: "Building", className: "sp-x" }),
        React.createElement(StatusPill, { tone: "completed" }, "Done")
      )
    );
    assert.match(html, /is-solid/);
    assert.match(html, /is-outline/);
    assert.match(html, /wu-status-pill/);
    assert.match(html, /Done/);
  });

  it("Skeleton renders text, multi-line text, rect, circle, and card placeholders with aria-busy", () => {
    const html = renderSSR(
      React.createElement(
        "div",
        null,
        React.createElement(Skeleton, { variant: "text", lines: 3, width: "100%", height: 14 }),
        React.createElement(Skeleton, { variant: "card", className: "sk-x" }),
        React.createElement(Skeleton, { variant: "circle", width: 48, height: 48 }),
        React.createElement(Skeleton, { variant: "rect", width: "200px", height: "80px" })
      )
    );
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /wu-skeleton-card/);
    assert.match(html, /is-circle/);
    assert.match(html, /is-rect/);
  });
});

describe("DocsLayout Scroll-Spy, Mobile ToC Drawer & Copy as Markdown", () => {
  const richChapter = {
    slug: "advanced",
    group: "Guides",
    title: "Advanced Docs",
    description: "Full-featured docs chapter.",
    sections: [
      {
        id: "install",
        heading: "Install",
        body: "Quick install.",
        paragraphs: ["Pick your package manager."],
        steps: [{ title: "Add", text: "Install package." }],
        bullets: ["Zero shadows", "Accessible"],
        code: "up build",
        codeLang: "bash",
        codeGroup: {
          syncKey: "docs-pm",
          tabs: [
            { id: "upkg", label: "upkg", lang: "bash", code: "upkg add wrapup" },
            { id: "npm", label: "npm", lang: "bash", code: "npm i wrapup" },
          ],
        },
        table: { headers: ["Key", "Val"], rows: [["a", "1"]] },
        note: "Works in SSR.",
      },
      {
        id: "api",
        heading: "API Reference",
        fileTree: { title: "Files", nodes: [{ name: "src", type: "dir", children: [{ name: "app.upx" }] }] },
        apiParams: [{ name: "syncKey", type: "string", description: "Sync identifier" }],
      },
    ],
  };

  it("chapterToMarkdown converts chapter metadata, sections, steps, bullets, codeGroup, tables, and notes to Markdown", () => {
    assert.equal(chapterToMarkdown(null), "");
    const md = chapterToMarkdown(richChapter);
    assert.match(md, /^# Advanced Docs/m);
    assert.match(md, /## Install/);
    assert.match(md, /1\. \*\*Add\*\* — Install package\./);
    assert.match(md, /- Zero shadows/);
    assert.match(md, /```bash\nup build\n```/);
    assert.match(md, /```bash\n# upkg\nupkg add wrapup\n```/);
    assert.match(md, /\| Key \| Val \|/);
    assert.match(md, /> Works in SSR\./);
  });

  it("DocsLayout drives right-rail ToC via IntersectionObserver and renders Copy as Markdown + new section blocks", async () => {
    setupDom();
    let ioCallback = null;
    const observed = [];
    window.IntersectionObserver = class MockIO {
      constructor(cb) { ioCallback = cb; }
      observe(el) { observed.push(el.id); }
      disconnect() {}
    };

    const view = await mountComponent(
      React.createElement(DocsLayout, { chapters: [richChapter], activeSlug: "advanced" })
    );
    assert.ok(view.container.querySelector(".docs-copy-md-btn"));
    assert.ok(view.container.querySelector('[data-testid="wu-code-group"]'));
    assert.ok(view.container.querySelector('[data-testid="wu-file-tree"]'));
    assert.ok(view.container.querySelector('[data-testid="wu-api-param-table"]'));
    assert.deepEqual(observed, ["install", "api"]);

    await React.act(async () => {
      ioCallback([{ target: document.getElementById("api"), isIntersecting: true }]);
    });
    assert.equal(view.container.querySelector(".docs-toc .docs-toc-link.is-active").textContent, "API Reference");
    await view.unmount();

    // copyAsMarkdown=false hides button
    const noMd = renderSSR(React.createElement(DocsLayout, { chapters: [richChapter], activeSlug: "advanced", copyAsMarkdown: false }));
    assert.equal(noMd.includes("docs-copy-md-btn"), false);
    teardownDom();
  });

  it("DocsLayout mobile ToC drawer opens, traps Tab focus, jumps on link click, and restores focus on Escape", async () => {
    setupDom();
    const view = await mountComponent(
      React.createElement(DocsLayout, { chapters: [richChapter], activeSlug: "advanced" })
    );
    const mobileTocBtn = view.container.querySelector(".docs-mobile-toc-btn");
    mobileTocBtn.focus();
    await fireClick(mobileTocBtn);

    const tocDrawer = view.container.querySelector(".docs-mobile-toc-drawer");
    assert.ok(tocDrawer);
    const links = tocDrawer.querySelectorAll(".docs-toc-link");
    assert.equal(links.length, 2);

    // Tab wrap inside mobile ToC drawer
    links[1].focus();
    await fireKeyDown(tocDrawer, "Tab");
    assert.equal(document.activeElement, links[0]);

    // Click jumps and closes drawer
    await fireClick(links[1]);
    assert.equal(view.container.querySelector(".docs-mobile-toc-drawer"), null);

    // Reopen and close via Escape -> focus returns to toggle button
    await fireClick(mobileTocBtn);
    await fireKeyDown(window, "Escape");
    await waitMs(10);
    assert.equal(view.container.querySelector(".docs-mobile-toc-drawer"), null);
    assert.equal(document.activeElement, mobileTocBtn);
    await view.unmount();
    teardownDom();
  });
});

describe("DocsLayout Standard v2 (Related Docs, Output/Result Panels, Multi-Callouts, Demo Cast & Lightbox)", () => {
  const v2Chapters = [
    {
      slug: "docs-v2",
      group: "Guides",
      title: "Docs v2 Foundation",
      subtitle: "Rich callouts, results, cast demos, and related docs",
      description: "Full demonstration of Docs Standard v2.",
      related: [
        { slug: "target-guide" },
        { slug: "custom-ref", title: "External Spec", description: "Read upstream spec", href: "https://uplang.dev", group: "External" },
        { title: "Inline Only", description: "No href fallback" },
      ],
      sections: [
        {
          id: "perspectives",
          heading: "Multi-Perspective Callouts",
          callout: { tone: "info", title: "Primary Note", badge: "Core", body: "Single callout stays compatible." },
          callouts: [
            { tone: "mental-model", title: "Mental Model", badge: "Concept", body: "Think of DocsLayout as a data-driven renderer." },
            { tone: "tip", title: "Tip", body: "Split dense pages into focused chapters." },
            { tone: "pitfall", title: "Pitfall", body: "Do not hardcode HTML entities inside JS strings." },
            { tone: "comparison", title: "When to use what", body: "Use CodeGroup for tabbed variants, CodeBlock for runnable snippets." },
          ],
          body: "Structured explanations help readers scan fast.",
        },
        {
          id: "outputs",
          heading: "Execution Outputs & Result Panels",
          code: "print('ok')",
          codeLang: "up",
          output: "ok\n",
        },
        {
          id: "json-output",
          heading: "Structured JSON Output",
          result: { label: "Parsed Config", meta: "2 ms", json: { ok: true, count: 3 }, caption: "Serialized output" },
        },
        {
          id: "table-output",
          heading: "Tabular Result",
          output: { label: "Benchmark", headers: ["Metric", "Value"], rows: [["SSR", "1.2ms"]], status: "error" },
        },
        {
          id: "preview-output",
          heading: "Visual Result Preview",
          output: { label: "Live Preview", widget: "mini-preview", caption: "Rendered via renderWidget" },
        },
        {
          id: "render-output",
          heading: "Inline Render Output",
          result: { label: "Custom Render", render: () => React.createElement("span", { className: "inline-res" }, "Custom!") },
        },
        {
          id: "demo-media",
          heading: "Single Src Lightbox & Cast Demo",
          demo: {
            src: "/demo-single.png",
            alt: "Single source preview",
            caption: "Click image to zoom",
            cast: '{"version": 2}',
            title: "build.cast",
          },
        },
        {
          id: "demo-static",
          heading: "Non-Zoomable Demo",
          demo: { light: "/l.png", alt: "Static", zoomable: false },
        },
      ],
    },
    {
      slug: "target-guide",
      group: "Design System",
      title: "Target Guide",
      subtitle: "Auto-resolved from chapters",
      description: "Target description.",
      sections: [{ id: "t1", heading: "Intro", body: "Hello" }],
    },
  ];

  it("chapterToMarkdown serializes callout, callouts, string/json/table/preview outputs, and related docs", () => {
    const md = chapterToMarkdown(v2Chapters[0], "/docs");
    assert.match(md, /> \*\*Primary Note\*\*: Single callout stays compatible\./);
    assert.match(md, /> \*\*Mental Model\*\*: Think of DocsLayout as a data-driven renderer\./);
    assert.match(md, /```text\nok\n\n```/);
    assert.match(md, /```json\n\{\n  "ok": true,\n  "count": 3\n\}\n```/);
    assert.match(md, /\| Metric \| Value \|/);
    assert.match(md, /> \*\*Live Preview\*\*: Rendered via renderWidget/);
    assert.match(md, /## Related Docs/);
    assert.match(md, /- \[target-guide\]\(\/docs\/target-guide\)/);
    assert.match(md, /- \[External Spec\]\(https:\/\/uplang\.dev\) — Read upstream spec/);
    assert.match(md, /- \*\*Inline Only\*\* — No href fallback/);
  });

  it("renders multi-callouts, all result panel kinds, demo cast/lightbox with focus restore, and Related Docs cards", async () => {
    setupDom();
    const navigated = [];
    const castCalls = [];

    const view = await mountComponent(
      React.createElement(DocsLayout, {
        chapters: v2Chapters,
        activeSlug: "docs-v2",
        navigate: (p) => navigated.push(p),
        renderWidget: (id) => React.createElement("div", { className: "res-widget-" + id }, "Widget:" + id),
        renderCast: (cast) => {
          castCalls.push(cast);
          return React.createElement("div", { className: "custom-cast" }, "CastPlayer");
        },
      })
    );

    // Multi-callouts rendered with proper data-tone attributes
    assert.ok(view.container.querySelector('.wu-callout[data-tone="mental-model"]'));
    assert.ok(view.container.querySelector('.wu-callout[data-tone="tip"]'));
    assert.ok(view.container.querySelector('.wu-callout[data-tone="pitfall"]'));
    assert.ok(view.container.querySelector('.wu-callout[data-tone="comparison"]'));
    assert.ok(view.container.querySelector(".wu-callout-badge"));

    // Output / Result panels (text, json, table+error, preview widget, inline render)
    const results = view.container.querySelectorAll(".docs-result");
    assert.equal(results.length, 5);
    assert.ok(view.container.querySelector(".docs-result.is-error"));
    assert.ok(view.container.querySelector(".res-widget-mini-preview"));
    assert.ok(view.container.querySelector(".inline-res"));

    // Demo cast rendered via renderCast
    assert.equal(castCalls.length, 1);
    assert.ok(view.container.querySelector(".docs-demo-frame.is-cast .custom-cast"));

    // Click zoomable single-src demo image -> opens ImageLightbox -> Escape closes & restores focus
    const zoomBtn = view.container.querySelector(".docs-demo-zoom-btn");
    assert.ok(zoomBtn);
    assert.ok(zoomBtn.querySelector("img[src='/demo-single.png']"));
    await fireClick(zoomBtn);
    assert.ok(view.container.querySelector(".lightbox-backdrop"));
    await fireKeyDown(window, "Escape");
    await waitMs(10);
    assert.equal(view.container.querySelector(".lightbox-backdrop"), null);
    assert.equal(document.activeElement, zoomBtn);

    // Non-zoomable demo renders raw img without button
    assert.ok(view.container.querySelector("img[src='/l.png']"));

    // Related Docs auto-resolves title/group/description from sibling chapter and navigates on click
    const relatedCards = view.container.querySelectorAll(".docs-related-card");
    assert.equal(relatedCards.length, 3);
    assert.match(relatedCards[0].textContent, /Target Guide/);
    assert.match(relatedCards[0].textContent, /Design System/);
    assert.equal(relatedCards[1].getAttribute("target"), "_blank");
    await fireClick(relatedCards[0]);
    assert.deepEqual(navigated, ["/docs/target-guide"]);

    await view.unmount();

    // Test mountTermrecPlayer path and fallback cast path
    let mountedCast = false;
    const vMount = await mountComponent(
      React.createElement(DocsLayout, {
        chapters: v2Chapters,
        activeSlug: "docs-v2",
        mountTermrecPlayer: () => {
          mountedCast = true;
          return { destroy() {}, setTheme() {} };
        },
      })
    );
    assert.equal(mountedCast, true);
    assert.ok(vMount.container.querySelector(".termrec-player-mount"));
    await vMount.unmount();

    const fallbackHtml = renderSSR(
      React.createElement(DocsLayout, {
        chapters: v2Chapters,
        activeSlug: "docs-v2",
      })
    );
    assert.match(fallbackHtml, /docs-demo-cast-fallback/);
    assert.match(fallbackHtml, /docs-related-grid/);
    teardownDom();
  });
});
