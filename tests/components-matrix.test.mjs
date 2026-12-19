import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderSSR, React } from "./test-env.mjs";
import * as wrapup from "../dist/index.js";

const SSR_CASES = [
  ["ActionButton", () => React.createElement(wrapup.ActionButton, { icon: "ri-rocket-line" }, "Deploy"), /Deploy/],
  ["AlertCard", () => React.createElement(wrapup.AlertCard, { summary: "Timeout" }), /Timeout/],
  ["AnimatedRoles", () => React.createElement(wrapup.AnimatedRoles, { roles: ["Fast", "Flat"] }), /animated-roles-wrap/],
  ["APIParamTable", () => React.createElement(wrapup.APIParamTable, { params: [{ name: "id", type: "string", description: "Unique ID" }] }), /wu-api-table/],
  ["AttributionGallery", () => React.createElement(wrapup.AttributionGallery, null), /Powered by/],
  ["Badge", () => React.createElement(wrapup.Badge, { variant: "solid" }, "New"), /wu-badge/],
  ["BenchmarkChart", () => React.createElement(wrapup.BenchmarkChart, { suites: [{ id: "s1", label: "Bench", title: "Latency", unitTime: "ms", rows: [{ lang: "up", time: 10, highlight: true }] }] }), /wu-benchmark-chart/],
  ["BottomNav", () => React.createElement(wrapup.BottomNav, { items: [{ id: "h", label: "Home", icon: "ri-home-line" }], activeId: "h" }), /wu-bottom-nav/],
  ["Callout", () => React.createElement(wrapup.Callout, { tone: "info", title: "Note", body: "Accessible" }), /wu-callout/],
  ["Checklist", () => React.createElement(wrapup.Checklist, { items: ["One", "Two"] }), /checklist-container/],
  ["CodeBlock", () => React.createElement(wrapup.CodeBlock, { code: "let x = 1", lang: "up", showLineNumbers: true }), /code-block/],
  ["CodeGroup", () => React.createElement(wrapup.CodeGroup, { tabs: [{ id: "npm", label: "npm", code: "npm i wrapup" }] }), /wu-code-group/],
  ["CommandK", () => React.createElement(wrapup.CommandK, { open: true, items: [{ id: "a", kind: "page", title: "Home", path: "/" }] }), /role="dialog"/],
  ["CopyButton", () => React.createElement(wrapup.CopyButton, { text: "hello", showText: true }), /aria-live="polite"/],
  ["DataTable", () => React.createElement(wrapup.DataTable, { columns: [{ key: "k", label: "Key", sortable: true }], rows: [{ k: "v" }] }), /wu-datatable/],
  ["Dialog", () => React.createElement(wrapup.Dialog, { open: true, title: "Modal" }, "Body"), /aria-modal="true"/],
  ["DocsMegaPanel", () => React.createElement(wrapup.DocsMegaPanel, { open: true, columns: [{ heading: "Core", items: [{ title: "Intro", href: "/docs/intro" }] }] }), /docs-mega-panel/],
  ["Drawer", () => React.createElement(wrapup.Drawer, { open: true, side: "right", title: "Nav" }, "Items"), /wu-drawer-panel/],
  ["DropdownMenu", () => React.createElement(wrapup.DropdownMenu, { label: "More", items: [{ id: "a", label: "Edit" }] }), /aria-haspopup="menu"/],
  ["EmptyState", () => React.createElement(wrapup.EmptyState, { title: "Empty", subtitle: "Nothing here" }), /wu-empty-state/],
  ["FileChip", () => React.createElement(wrapup.FileChip, { path: "src/index.upx" }), /wu-file-chip/],
  ["FileTree", () => React.createElement(wrapup.FileTree, { nodes: [{ name: "src", type: "dir", children: [{ name: "app.upx" }] }] }), /role="tree"/],
  ["HeaderSearch", () => React.createElement(wrapup.HeaderSearch, { value: "", onChange: () => {} }), /header-search/],
  ["HeadingAnchor", () => React.createElement(wrapup.HeadingAnchor, { id: "sec", as: "h2" }, "Section"), /wu-heading-anchor/],
  ["Popover", () => React.createElement(wrapup.Popover, { open: true, triggerLabel: "Info" }, "Popover body"), /aria-haspopup="dialog"/],
  ["PoweredByWrapup", () => React.createElement(wrapup.PoweredByWrapup, null), /@wrapup/],
  ["SearchInput", () => React.createElement(wrapup.SearchInput, { value: "", onChange: () => {} }), /search-input-wrap/],
  ["SegmentedControl", () => React.createElement(wrapup.SegmentedControl, { options: ["A", "B"], value: "A", onChange: () => {} }), /wu-segmented/],
  ["SiteFooter", () => React.createElement(wrapup.SiteFooter, null), /site-footer/],
  ["SiteHeader", () => React.createElement(wrapup.SiteHeader, { brand: "wrapup", navItems: [{ label: "Docs", href: "/docs" }], route: "/" }), /wu-skip-link/],
  ["Skeleton", () => React.createElement(wrapup.Skeleton, { variant: "text", lines: 2 }), /aria-busy="true"/],
  ["StatusBadge", () => React.createElement(wrapup.StatusBadge, { tone: "online", label: "Live" }), /wu-status-tag/],
  ["StatusPill", () => React.createElement(wrapup.StatusPill, { tone: "completed", label: "Done" }), /wu-status-pill/],
  ["Steps", () => React.createElement(wrapup.Steps, { items: [{ title: "Step 1", text: "Go" }] }), /wu-steps/],
  ["Tabs", () => React.createElement(wrapup.Tabs, { tabs: [{ id: "a", label: "Tab A" }], activeId: "a", onChange: () => {} }), /role="tablist"/],
  ["Toast", () => React.createElement(wrapup.Toast, { message: "Saved", visible: true }), /aria-live="polite"/],
  ["Tooltip", () => React.createElement(wrapup.Tooltip, { content: "Tip" }, React.createElement("button", null, "?")), /wu-tooltip-wrap/],
];

describe("Component SSR & Export Surface Matrix", () => {
  for (const [name, factory, pattern] of SSR_CASES) {
    it(`SSR renders ${name} cleanly without throwing or leaking undefined`, () => {
      const html = renderSSR(factory());
      assert.match(html, pattern);
      assert.equal(html.includes("undefined"), false, `${name} SSR leaked literal 'undefined'`);
    });
  }
});
