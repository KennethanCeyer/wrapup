import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  setupDom,
  teardownDom,
  renderSSR,
  mountComponent,
  fireClick,
  fireKeyDown,
  fireEvent,
  waitMs,
  React,
} from "./test-env.mjs";

import {
  SiteHeader,
  DocsLayout,
  CodeBlock,
  CopyButton,
  SiteFooter,
  UP_ECOSYSTEM_SITES,
  highlightCode,
  renderInline,
  isSafeUrl,
  MarkdownRenderer,
} from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const SAMPLE_DOCS = [
  {
    slug: "intro",
    group: "Core",
    title: "Introduction",
    subtitle: "Overview",
    description: "Accessible docs shell.",
    sections: [{ id: "overview", heading: "Overview", body: "Hello world." }],
  },
  {
    slug: "a11y",
    group: "Core",
    title: "Accessibility",
    subtitle: "Keyboard and ARIA",
    description: "Keyboard navigation.",
    sections: [{ id: "focus", heading: "Focus", body: "Focus management." }],
  },
];

test("SiteHeader SSR & interactive A11y: skip-to-content link, DocsMegaPanel Escape focus restore, and mobile drawer focus trap/restore", async () => {
  const ssrHtml = renderSSR(
    React.createElement(SiteHeader, {
      brand: { name: "wrapup", href: "/" },
      navItems: [
        { label: "Docs", href: "/docs", isDocs: true },
        { label: "Icons", href: "/icons" },
      ],
      docsChapters: SAMPLE_DOCS,
      route: "/",
    })
  );
  assert.match(ssrHtml, /class="wu-skip-link no-print"/);
  assert.match(ssrHtml, /href="#main-content"/);
  assert.match(ssrHtml, /Skip to content/);
  assert.match(ssrHtml, /aria-controls="[^"]*-docs-mega"/);
  assert.match(ssrHtml, /aria-controls="[^"]*-mobile-drawer"/);

  const ssrNoSkip = renderSSR(
    React.createElement(SiteHeader, {
      brand: { name: "wrapup", href: "/" },
      navItems: [{ label: "Docs", href: "/docs" }],
      showSkipLink: false,
      route: "/",
    })
  );
  assert.equal(ssrNoSkip.includes("wu-skip-link"), false);

  setupDom();
  const mainEl = document.createElement("main");
  mainEl.id = "main-content";
  document.body.appendChild(mainEl);

  const view = await mountComponent(
    React.createElement(SiteHeader, {
      brand: { name: "wrapup", href: "/" },
      navItems: [
        { label: "Docs", href: "/docs", isDocs: true },
        { label: "Icons", href: "/icons" },
      ],
      docsChapters: SAMPLE_DOCS,
      route: "/",
      autoHide: false,
    })
  );

  // Skip-to-content link focuses #main-content
  const skipLink = view.container.querySelector("a.wu-skip-link");
  assert.ok(skipLink);
  await fireClick(skipLink);
  assert.equal(document.activeElement, mainEl);
  assert.equal(mainEl.getAttribute("tabindex"), "-1");

  // DocsMegaPanel Escape restores focus to Docs trigger link
  const docsTrigger = view.container.querySelector(".nav-docs-trigger");
  const docsLink = view.container.querySelector(".nav-docs-trigger a");
  await fireEvent(docsTrigger, "mouseover");
  assert.ok(view.container.querySelector(".docs-mega-panel"));
  await fireKeyDown(window, "Escape");
  await waitMs(20);
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);
  assert.equal(document.activeElement, docsLink);

  // Mobile drawer opens, moves focus inside, traps Tab & Shift+Tab, and restores focus on Escape
  const menuBtn = view.container.querySelector(".mobile-menu-btn");
  menuBtn.focus();
  await fireClick(menuBtn);
  await waitMs(20);
  const drawer = view.container.querySelector(".mobile-drawer");
  assert.ok(drawer);
  const closeBtn = drawer.querySelector('button[aria-label="Close menu"]');
  assert.equal(document.activeElement, closeBtn);

  const focusables = drawer.querySelectorAll("a[href], button:not([disabled])");
  assert.ok(focusables.length >= 3);
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  // Shift+Tab on first element wraps to last
  first.focus();
  await fireKeyDown(drawer, "Tab", { shiftKey: true });
  assert.equal(document.activeElement, last);

  // Tab on last element wraps to first
  last.focus();
  await fireKeyDown(drawer, "Tab");
  assert.equal(document.activeElement, first);

  // Escape inside drawer closes drawer and restores focus to mobile menu button
  await fireKeyDown(drawer, "Escape");
  await waitMs(20);
  assert.equal(view.container.querySelector(".mobile-drawer"), null);
  assert.equal(document.activeElement, menuBtn);

  // Open again and press Escape on window to exercise global Escape path for mobile drawer
  await fireClick(menuBtn);
  await waitMs(20);
  assert.ok(view.container.querySelector(".mobile-drawer"));
  await fireKeyDown(window, "Escape");
  await waitMs(20);
  assert.equal(view.container.querySelector(".mobile-drawer"), null);
  assert.equal(document.activeElement, menuBtn);

  await view.unmount();
  teardownDom();
});

test("DocsLayout SSR renders semantic <main id='main-content'> and mobile drawer manages Escape + Tab focus", async () => {
  const ssrMain = renderSSR(
    React.createElement(DocsLayout, {
      chapters: SAMPLE_DOCS,
      activeSlug: "intro",
    })
  );
  assert.match(ssrMain, /<main id="main-content" class="docs-article" tabindex="-1">/);

  const ssrArticle = renderSSR(
    React.createElement(DocsLayout, {
      chapters: SAMPLE_DOCS,
      activeSlug: "intro",
      asMain: false,
      mainId: "preview-doc",
    })
  );
  assert.match(ssrArticle, /<article id="preview-doc" class="docs-article" tabindex="-1">/);
  assert.equal(ssrArticle.includes("<main "), false);

  setupDom();
  const view = await mountComponent(
    React.createElement(DocsLayout, {
      chapters: SAMPLE_DOCS,
      activeSlug: "intro",
    })
  );

  const toggleBtn = view.container.querySelector(".docs-mobile-toggle");
  assert.ok(toggleBtn.getAttribute("aria-controls"));
  toggleBtn.focus();
  await fireClick(toggleBtn);
  await waitMs(20);

  const drawer = view.container.querySelector(".docs-mobile-drawer");
  assert.ok(drawer);
  const btns = drawer.querySelectorAll(".docs-nav-btn");
  assert.equal(btns.length, 2);
  assert.equal(document.activeElement, btns[0]);

  // Shift+Tab from first wraps to last; Tab from last wraps to first
  await fireKeyDown(drawer, "Tab", { shiftKey: true });
  assert.equal(document.activeElement, btns[1]);
  await fireKeyDown(drawer, "Tab");
  assert.equal(document.activeElement, btns[0]);

  // Escape closes mobile chapters drawer and restores focus to toggle button
  await fireKeyDown(window, "Escape");
  await waitMs(20);
  assert.equal(view.container.querySelector(".docs-mobile-drawer"), null);
  assert.equal(document.activeElement, toggleBtn);

  await view.unmount();
  teardownDom();
});

test("CodeBlock & CopyButton announce 'Copied' via aria-live='polite', toggle .is-copied, and escape XSS safely", async () => {
  const xssPayload = '<script>alert("xss")</script><img src=x onerror="alert(1)">';
  const ssrCode = renderSSR(
    React.createElement(CodeBlock, {
      code: xssPayload,
      lang: "html",
      title: "xss.html",
    })
  );
  assert.equal(ssrCode.includes("<script>"), false, "CodeBlock must escape <script> tags in SSR output");
  assert.match(ssrCode, /&lt;/);
  assert.match(ssrCode, /aria-live="polite"/);
  assert.match(ssrCode, /role="status"/);

  const inlineXss = renderSSR(
    React.createElement(
      "div",
      null,
      renderInline('[js](javascript:alert(1)) [vb](vbscript:msgbox(1)) [data](data:text/html,<script>1</script>) <script>bad()</script>')
    )
  );
  assert.equal(inlineXss.includes("javascript:"), false);
  assert.equal(inlineXss.includes("vbscript:"), false);
  assert.equal(inlineXss.includes("data:text/html"), false);
  assert.equal(inlineXss.includes("<script>"), false);

  const synXss = renderSSR(React.createElement("pre", null, highlightCode(xssPayload, "upx")));
  assert.equal(synXss.includes("<script>"), false);

  setupDom();
  Object.defineProperty(window.navigator, "clipboard", {
    value: { writeText: async () => {} },
    configurable: true,
  });

  const view = await mountComponent(
    React.createElement(CopyButton, {
      text: "up build",
      showText: true,
      resetMs: 30,
    })
  );
  const btn = view.container.querySelector("button.copy-btn");
  const liveStatus = btn.querySelector('[role="status"][aria-live="polite"]');
  assert.ok(liveStatus);
  assert.equal(liveStatus.textContent, "");
  assert.equal(btn.classList.contains("is-copied"), false);

  await fireClick(btn);
  assert.equal(btn.classList.contains("is-copied"), true);
  assert.equal(btn.getAttribute("data-copied"), "true");
  assert.equal(liveStatus.textContent, "Copied");

  await waitMs(50);
  assert.equal(btn.classList.contains("is-copied"), false);
  assert.equal(liveStatus.textContent, "");
  await view.unmount();
  teardownDom();
});

test("Ecosystem includes official up.orm (https://orm.uplang.dev) and excludes private repos", () => {
  const orm = UP_ECOSYSTEM_SITES.find((s) => s.id === "up.orm");
  assert.ok(orm);
  assert.equal(orm.label, "up.orm");
  assert.equal(orm.href, "https://orm.uplang.dev");
  assert.equal(orm.group, "libs");

  for (const priv of ["up.game", "up.graphics", "sungmin.me", "blog.sungmin.me"]) {
    assert.equal(
      UP_ECOSYSTEM_SITES.some((s) => s.label === priv || s.id === priv),
      false,
      `Private site ${priv} must remain excluded from UP_ECOSYSTEM_SITES`
    );
  }

  const footerSsr = renderSSR(React.createElement(SiteFooter, { ecosystemCurrent: "up.orm" }));
  assert.match(footerSsr, /href="https:\/\/orm\.uplang\.dev"/);
  assert.match(footerSsr, /up\.orm/);
});

test("Stylesheets include global :focus-visible, prefers-reduced-motion, CJK keep-all, skip-link, and 44px mobile touch targets", () => {
  const stylesDir = path.join(rootDir, "src", "styles");
  const srcCss = fs
    .readdirSync(stylesDir)
    .filter((f) => f.endsWith(".css"))
    .map((f) => fs.readFileSync(path.join(stylesDir, f), "utf8"))
    .join("\n");
  const distCss = fs.readFileSync(path.join(rootDir, "dist", "styles.css"), "utf8");
  const siteCss = fs.readFileSync(path.join(rootDir, "website", "src", "styles", "site.css"), "utf8");

  for (const [name, css] of [["src/styles/*.css", srcCss], ["dist/styles.css", distCss]]) {
    assert.ok(css.includes(".wu-skip-link"), `${name} must define .wu-skip-link`);
    assert.ok(css.includes(".wu-sr-only"), `${name} must define .wu-sr-only`);
    assert.ok(css.includes(":focus-visible"), `${name} must define :focus-visible ring`);
    assert.ok(css.includes("prefers-reduced-motion: reduce") || css.includes("prefers-reduced-motion:reduce"), `${name} must include prefers-reduced-motion`);
    assert.ok(css.includes("word-break: keep-all") || css.includes("word-break:keep-all"), `${name} must include CJK keep-all`);
    assert.ok(css.includes("overflow-wrap: break-word") || css.includes("overflow-wrap:break-word"), `${name} must include overflow-wrap: break-word`);
    assert.ok(css.includes(".copy-btn.is-copied"), `${name} must define .copy-btn.is-copied micro-feedback`);
    assert.ok(css.includes("--wu-touch-target-min"), `${name} must enforce 44px mobile touch target token`);
  }

  assert.ok(siteCss.includes(":focus-visible"), "site.css must define :focus-visible");
  assert.ok(siteCss.includes("prefers-reduced-motion: reduce"), "site.css must include prefers-reduced-motion");
  assert.ok(siteCss.includes("word-break: keep-all"), "site.css must include CJK keep-all");

  // Verify pre-rendered website routes have exactly one <main id="main-content"> and one skip link when built
  const websiteDist = path.join(rootDir, "website", "dist");
  if (fs.existsSync(websiteDist)) {
    for (const rel of ["index.html", "docs/getting-started/index.html", "storyboard/docs-layout/index.html", "icons/index.html"]) {
      const html = fs.readFileSync(path.join(websiteDist, rel), "utf8");
      const mains = html.match(/<main\b[^>]*id="main-content"/g) || [];
      assert.equal(mains.length, 1, `${rel} must contain exactly one <main id="main-content"> landmark`);
      const allMains = html.match(/<main\b/g) || [];
      assert.equal(allMains.length, 1, `${rel} must not contain nested <main> landmarks`);
      const skips = html.match(/class="wu-skip-link/g) || [];
      assert.equal(skips.length, 1, `${rel} must contain exactly one skip-to-content link`);
    }
  }
});

test("v0.2.27 inlineMarkdown keeps #anchor/./../ internal and MarkdownRenderer blocks unsafe URLs & YouTube IDs", () => {
  assert.equal(isSafeUrl("#section"), true);
  assert.equal(isSafeUrl("./guide"), true);
  assert.equal(isSafeUrl("../up"), true);
  assert.equal(isSafeUrl("javascript:alert(1)"), false);

  const inlineHtml = renderSSR(
    React.createElement("p", null, renderInline("[Jump](#sec) [Rel](./local) [Ext](https://uplang.dev)"))
  );
  assert.match(inlineHtml, /<a href="#sec" class="wu-inline-link inline-link">Jump<\/a>/);
  assert.match(inlineHtml, /<a href="\.\/local" class="wu-inline-link inline-link">Rel<\/a>/);
  assert.match(inlineHtml, /<a href="https:\/\/uplang\.dev" target="_blank" rel="noopener noreferrer"/);

  const mdUnsafe = renderSSR(
    React.createElement(MarkdownRenderer, {
      blocks: [
        { type: "page-preview", value: "javascript:alert(1)" },
        { type: "youtube", value: "bad/../../id?evil=1" },
        { type: "pdf", value: "javascript:evil()" },
        { type: "audio", value: "data:text/html,<script>1</script>" },
        { type: "youtube", value: "dQw4w9WgXcQ" },
        { type: "pdf", value: "/docs/sample.pdf" },
        { type: "audio", value: "https://cdn.uplang.dev/clip.mp3" },
      ],
    })
  );
  assert.equal(mdUnsafe.includes("javascript:"), false);
  assert.equal(mdUnsafe.includes("data:text/html"), false);
  assert.equal(mdUnsafe.includes("bad/../../"), false);
  assert.match(mdUnsafe, /https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ/);
  assert.match(mdUnsafe, /\/docs\/sample\.pdf/);
  assert.match(mdUnsafe, /https:\/\/cdn\.uplang\.dev\/clip\.mp3/);
});
