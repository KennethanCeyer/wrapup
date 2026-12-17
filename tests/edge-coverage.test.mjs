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
  DocsMegaPanel,
  SiteHeader,
  SiteFooter,
  CodeBlock,
  CopyButton,
  Callout,
  ImageLightbox,
  MarkdownRenderer,
  AsciiHeroCanvas,
  AnimatedRoles,
  ShowcaseMarquee,
  TermrecPlayer,
  PoweredByWrapup,
  ThemeAsset,
  ThemeSwitcher,
  LanguageSwitcher,
  ScrollToTop,
  Tabs,
  HeaderSearch,
  AttributionGallery,
  SearchModal,
  buildDocsSearchIndex,
  runSearchQuery,
  scoreSearchEntry,
  makeSearchSnippet,
  normalizePath,
  parseRouteHash,
  isRouteActive,
  resolveInitialTheme,
  highlightLine,
} from "../dist/index.js";

test("edge cases for utilities push branch coverage past 95%", () => {
  assert.equal(normalizePath("docs/"), "/docs");
  assert.equal(parseRouteHash(null, null), "");
  assert.equal(isRouteActive("/a", "/b"), false);
  assert.equal(isRouteActive("/docs", "/docs", { aliases: ["/guide"] }), true);

  setupDom();
  window.localStorage.setItem("k2", "dark");
  assert.equal(resolveInitialTheme("k2"), "dark");
  teardownDom();

  // Search utility edge defaults
  const idx = buildDocsSearchIndex({});
  assert.deepEqual(idx, []);
  const idx2 = buildDocsSearchIndex({
    pages: [{ title: "OnlyTitle" }],
    chapters: [{ slug: "c1", sections: [{ id: "s1", heading: "H1" }] }],
    presets: [{ code: "x" }],
  });
  assert.equal(idx2.length, 4);
  assert.ok(scoreSearchEntry({ title: "abc", crumb: "abc", searchText: "abc", kind: "section" }, "abc", ["abc"]) > 100);
  assert.equal(makeSearchSnippet("x".repeat(150), "x".repeat(5)).startsWith("x"), true);
  assert.equal(runSearchQuery(idx2, "c1", 2).length <= 2, true);

  // Syntax edge cases: empty line, uppercase type, hex number, unterminated string
  assert.ok(highlightLine(null, "up", 0));
  assert.ok(highlightLine("const x: CustomType = 0xff + 'unterminated", "ts", 1));
  assert.ok(highlightLine("foo(1, 2) # not comment in js", "js", 2));
});

test("deep interaction coverage for SiteHeader, DocsLayout, CodeBlock, ImageLightbox, MarkdownRenderer, AsciiHeroCanvas, TermrecPlayer, and ShowcaseMarquee", async () => {
  setupDom();

  // 1. SiteHeader: Windows platform (Ctrl K), brand click, blur inside vs outside, mobile links, external nav
  Object.defineProperty(window.navigator, "platform", { value: "Win32", configurable: true });
  let navs = [];
  const hdr = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "demo", href: "/", badge: "1.0" },
    navItems: [
      { label: "Docs", href: "/docs", isDocs: true },
      { label: "Guide", href: "/guide", matchPrefix: true },
      { label: "Ext", href: "https://example.com", external: true },
    ],
    docsChapters: [
      { slug: "c1", group: "G1", title: "C1", subtitle: "S1" },
      { slug: "c2", group: "G2", title: "C2", subtitle: "S2" },
    ],
    route: "/docs/c1",
    navigate: (p) => navs.push(p),
    theme: "dark",
    toggleTheme: () => {},
    onOpenSearch: () => {},
    repoUrl: "https://github.com/example/demo",
  }));

  await fireClick(hdr.container.querySelector(".brand-link"));
  assert.equal(navs[navs.length - 1], "/");

  const trigger = hdr.container.querySelector(".nav-docs-trigger");
  const triggerLink = trigger.querySelector("a");
  await fireEvent(trigger, "focusin");
  assert.ok(hdr.container.querySelector(".docs-mega-panel"));
  // Blur staying inside header keeps panel open
  await fireEvent(trigger, "focusout", { relatedTarget: triggerLink });
  assert.ok(hdr.container.querySelector(".docs-mega-panel"));
  // Blur leaving header schedules close
  await fireEvent(trigger, "focusout", { relatedTarget: document.body });
  await waitMs(200);
  assert.equal(hdr.container.querySelector(".docs-mega-panel"), null);
  // Click docs trigger directly
  await fireClick(triggerLink);
  assert.equal(navs[navs.length - 1], "/docs");

  // Open mobile drawer and click Home + Guide + Docs
  await fireClick(hdr.container.querySelector(".mobile-menu-btn"));
  const mobLinks = hdr.container.querySelectorAll(".mobile-drawer-link");
  await fireClick(mobLinks[0]);
  await fireClick(hdr.container.querySelector(".mobile-menu-btn"));
  const mobLinks2 = hdr.container.querySelectorAll(".mobile-drawer-link");
  await fireClick(mobLinks2[2]);
  await hdr.unmount();

  // 2. DocsLayout: sidebar nav click, Prev button, light demo image, second chapter active
  const chapters = [
    { slug: "one", group: "G", title: "One", subtitle: "First", description: "Desc 1", sections: [{ id: "s1", heading: "Sec 1", demo: { light: "/l.png", dark: "/d.png" } }] },
    { slug: "two", group: "G", title: "Two", subtitle: "Second", description: "Desc 2", sections: [{ id: "s2", heading: "Sec 2", body: "Text" }] },
  ];
  let docNav = "";
  const dl = await mountComponent(React.createElement(DocsLayout, {
    chapters,
    groups: ["G"],
    activeSlug: "two",
    navigate: (p) => { docNav = p; },
    theme: "light",
  }));
  await fireClick(dl.container.querySelector(".docs-sidebar .docs-nav-btn"));
  assert.equal(docNav, "/docs/one");
  await fireClick(dl.container.querySelector(".docs-pager-btn"));
  assert.equal(docNav, "/docs/one");
  await dl.rerender(React.createElement(DocsLayout, { chapters, groups: ["G"], activeSlug: "one", theme: "light" }));
  assert.ok(dl.container.querySelector('img[src="/l.png"]'));
  await dl.unmount();

  // 3. CodeBlock: output Open button + failed result object (ok:false)
  let openedCode = "";
  const cb = await mountComponent(React.createElement(CodeBlock, {
    code: "bad()",
    lang: "up",
    runnable: true,
    onExecute: async () => ({ ok: false, output: "partial", error: "syntax err" }),
    onAction: (s) => { openedCode = s; },
  }));
  await fireClick(cb.container.querySelector(".code-run-btn"));
  assert.ok(cb.container.querySelector(".pg-error").textContent.includes("syntax err"));
  await fireClick(cb.container.querySelector(".code-output .code-actions button:first-child"));
  assert.equal(openedCode, "bad()");
  await cb.unmount();

  // 4. ImageLightbox: stage click does not close, close button closes
  let closedLb = 0;
  const lb = await mountComponent(React.createElement(ImageLightbox, {
    item: { src: "/x.png" },
    onClose: () => { closedLb += 1; },
  }));
  await fireClick(lb.container.querySelector(".lightbox-stage"));
  assert.equal(closedLb, 0);
  await fireClick(lb.container.querySelector(".lightbox-close"));
  assert.equal(closedLb, 1);
  await lb.unmount();

  // 5. MarkdownRenderer: modal card stopPropagation + overlay close + default preview card
  const mr = await mountComponent(React.createElement(MarkdownRenderer, {
    blocks: [
      { type: "html", html: '<a class="footnote-ref" data-footnote-content="Note" href="#f1">1</a>' },
      { type: "page-preview", value: "https://example.org/plain" },
    ],
  }));
  Object.defineProperty(window, "innerWidth", { value: 375, configurable: true });
  await fireClick(mr.container.querySelector("a.footnote-ref"));
  await fireClick(mr.container.querySelector(".footnote-modal-card"));
  assert.ok(mr.container.querySelector(".footnote-modal-overlay"));
  await fireClick(mr.container.querySelector(".footnote-modal-overlay"));
  assert.equal(mr.container.querySelector(".footnote-modal-overlay"), null);
  await mr.unmount();

  // 6. AsciiHeroCanvas: real non-zero bounding box draws geometric dots & pointer links in light & dark + reduced motion
  const origGetContext = window.HTMLCanvasElement.prototype.getContext;
  const origRect = window.HTMLCanvasElement.prototype.getBoundingClientRect;
  let dotCalls = 0;
  let linkCalls = 0;
  window.HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ width: 96, height: 72, left: 0, top: 0 });
  window.HTMLCanvasElement.prototype.getContext = () => ({
    setTransform() {},
    clearRect() {},
    beginPath() {},
    arc() { dotCalls += 1; },
    fill() {},
    moveTo() {},
    lineTo() {},
    stroke() { linkCalls += 1; },
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
  });
  let rafCb = null;
  window.requestAnimationFrame = (fn) => { rafCb = fn; return 7; };
  window.cancelAnimationFrame = () => {};
  const ac = await mountComponent(React.createElement(AsciiHeroCanvas, { theme: "light", cellSize: 24 }));
  assert.ok(dotCalls > 0);
  await fireEvent(window, "pointermove", { clientX: 36, clientY: 36 });
  if (rafCb) rafCb(100);
  if (rafCb) rafCb(200);
  assert.ok(linkCalls > 0);
  await ac.unmount();

  window.matchMedia = () => ({ matches: true });
  const acReduced = await mountComponent(React.createElement(AsciiHeroCanvas, { theme: "dark" }));
  await acReduced.unmount();
  window.HTMLCanvasElement.prototype.getContext = origGetContext;
  window.HTMLCanvasElement.prototype.getBoundingClientRect = origRect;

  // 7. TermrecPlayer: MutationObserver fires when data-theme changes
  let observedTheme = null;
  const tp = await mountComponent(React.createElement(TermrecPlayer, {
    cast: "{}",
    mountPlayer: () => ({
      setTheme(t) { observedTheme = t; },
      destroy() {},
    }),
  }));
  document.documentElement.setAttribute("data-theme", "dark");
  await waitMs(30);
  assert.equal(observedTheme.name, "uplight-dark");
  await tp.unmount();

  // 8. Misc small branches: PoweredByWrapup custom props, ThemeAsset lazy, ThemeSwitcher light, LanguageSwitcher string options, AnimatedRoles single item, ShowcaseMarquee non-left click + clamp
  const p = await mountComponent(React.createElement(PoweredByWrapup, { prefix: "Built with", handle: "@wrapup", variant: "minimal" }));
  assert.ok(p.container.textContent.includes("Built with"));
  await p.unmount();

  const ta = await mountComponent(React.createElement(ThemeAsset, { lightSrc: "/a.png", darkSrc: "/b.png", loading: "lazy" }));
  assert.equal(ta.container.querySelector("img").getAttribute("loading"), "lazy");
  await ta.unmount();

  const ts = await mountComponent(React.createElement(ThemeSwitcher, { theme: "light", iconStyle: "line", toggleTheme: () => {} }));
  assert.ok(ts.container.querySelector(".ri-moon-line"));
  await ts.unmount();

  const ar = await mountComponent(React.createElement(AnimatedRoles, { roles: [] }));
  assert.ok(ar.container.querySelector(".animated-roles-wrap"));
  await ar.unmount();

  const sm = await mountComponent(React.createElement(ShowcaseMarquee, {
    projects: [{ name: "solo", category: "UI", summary: "Concise caption", thumbLight: "/l", thumbDark: "/d", href: "https://a.test" }],
    theme: "light",
    showSummary: true,
    hint: false,
  }));
  assert.ok(sm.container.querySelector(".showcase-spotlight-desc"));
  assert.equal(sm.container.querySelector(".showcase-spotlight-tags"), null);
  const stg = sm.container.querySelector(".showcase-marquee-stage");
  await fireEvent(stg, "pointerdown", { button: 2, clientX: 100 });
  await fireEvent(stg, "pointermove", { clientX: 50 });
  await fireEvent(stg, "pointerup");
  // Clamp beyond MAX_OFFSET
  const leftBtn = sm.container.querySelector('button[aria-label="Slide showcase left"]');
  for (let i = 0; i < 6; i++) await fireClick(leftBtn);
  const rightBtn = sm.container.querySelector('button[aria-label="Slide showcase right"]');
  for (let i = 0; i < 10; i++) await fireClick(rightBtn);
  await sm.unmount();

  // CopyButton with failing clipboard
  Object.defineProperty(window.navigator, "clipboard", {
    value: { writeText: () => Promise.reject(new Error("denied")) },
    configurable: true,
  });
  const cbFail = await mountComponent(React.createElement(CopyButton, { text: null, resetMs: 10 }));
  await fireClick(cbFail.container.querySelector("button"));
  await waitMs(20);
  await cbFail.unmount();

  // ScrollToTop default threshold + Tabs single tab keyboard
  const st = await mountComponent(React.createElement(ScrollToTop, {}));
  await st.unmount();
  const tb = await mountComponent(React.createElement(Tabs, { tabs: [{ id: "only", label: "Only" }] }));
  await fireKeyDown(tb.container.querySelector('[role="tab"]'), "ArrowRight");
  await tb.unmount();

  // HeaderSearch: non-empty blur stays open + unmount clears pending timer
  const hs = await mountComponent(React.createElement(HeaderSearch, { onSubmitQuery: () => {} }));
  const hsBtn = hs.container.querySelector(".header-search-btn");
  const hsInp = hs.container.querySelector(".header-search-input");
  await fireClick(hsBtn);
  await fireInput(hsInp, "keep-open");
  await fireEvent(hsInp, "focusout");
  assert.ok(hs.container.querySelector(".header-search.is-open"));
  await hs.unmount();

  // SiteHeader: small scroll delta (<28), scroll up at cur>=80, external nav mouseover, unmount while closeTimer pending
  const sh2 = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "x" },
    navItems: [
      { label: "Docs", href: "/docs", isDocs: true },
      { label: "Ext", href: "https://example.com", external: true },
      { label: "About", href: "/about" },
    ],
    docsChapters: [{ slug: "a", group: "G", title: "A" }],
    route: "/docs",
    navigate: () => {},
  }));
  await fireEvent(sh2.container.querySelector(".nav-docs-trigger"), "mouseover");
  await fireEvent(sh2.container.querySelector('a[href="https://example.com"]'), "mouseover");
  assert.equal(sh2.container.querySelector(".docs-mega-panel"), null);
  await fireClick(sh2.container.querySelector('a[href="/about"]'));
  Object.defineProperty(window, "scrollY", { value: 10, configurable: true });
  await fireEvent(window, "scroll");
  Object.defineProperty(window, "scrollY", { value: 200, configurable: true });
  await fireEvent(window, "scroll");
  Object.defineProperty(window, "scrollY", { value: 120, configurable: true });
  await fireEvent(window, "scroll");
  await fireEvent(sh2.container.querySelector(".nav-docs-trigger"), "mouseover");
  await fireEvent(sh2.container.querySelector("header"), "mouseout", { relatedTarget: document.body });
  await sh2.unmount();

  // MarkdownRenderer: non-footnote hover/click, empty footnote-content, short hash '#'
  const mr2 = await mountComponent(React.createElement(MarkdownRenderer, {
    blocks: [{ type: "html", html: '<p class="plain">plain</p><a class="footnote-ref" href="#x">1</a><a class="data-footnote-backref" href="https://example.com">ext</a><a href="#">top</a>' }],
  }));
  await fireEvent(mr2.container.querySelector(".plain"), "mouseover");
  await fireEvent(mr2.container.querySelector(".plain"), "mouseout");
  await fireClick(mr2.container.querySelector(".plain"));
  await fireEvent(mr2.container.querySelector("a.footnote-ref"), "mouseover");
  await fireClick(mr2.container.querySelector("a.footnote-ref"));
  await fireClick(mr2.container.querySelector("a.data-footnote-backref"));
  await fireClick(mr2.container.querySelector('a[href="#"]'));
  await mr2.unmount();

  // SiteHeader autoHide=false scroll + AttributionGallery svg-badge tab + SearchModal ESC button + LanguageSwitcher fallback + Callout unknown tone
  const shNoHide = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "nohide" },
    navItems: [],
    route: "/",
    autoHide: false,
  }));
  Object.defineProperty(window, "scrollY", { value: 300, configurable: true });
  await fireEvent(window, "scroll");
  await shNoHide.unmount();

  const ag = await mountComponent(React.createElement(AttributionGallery, { defaultFormatId: "svg-badge" }));
  assert.ok(ag.container.querySelector(".wu-powered-by-badge"));
  await ag.unmount();

  const lsFallback = await mountComponent(React.createElement(LanguageSwitcher, { lang: "fr", languages: ["en", "ko"] }));
  assert.ok(lsFallback.container.querySelector(".lang-switcher-btn"));
  await lsFallback.unmount();

  const coUnknown = await mountComponent(React.createElement(Callout, { tone: "custom", body: "Custom tone" }));
  assert.ok(coUnknown.container.querySelector(".ri-information-line"));
  await coUnknown.unmount();

  let escClosed = 0;
  const smEsc = await mountComponent(React.createElement(SearchModal, {
    open: true,
    items: [],
    onClose: () => { escClosed += 1; },
  }));
  await fireClick(smEsc.container.querySelector(".search-esc-btn"));
  assert.equal(escClosed, 1);
  await smEsc.unmount();

  // Extra branch sweep: SearchModal keyboard on empty results, DocsMegaPanel without heading/subtitle, SiteFooter without links/eco
  const smEmptyKey = await mountComponent(React.createElement(SearchModal, {
    open: true,
    items: [],
    onClose: () => {},
  }));
  const emModal = smEmptyKey.container.querySelector(".search-modal");
  await fireKeyDown(emModal, "ArrowDown");
  await fireKeyDown(emModal, "ArrowUp");
  await fireKeyDown(emModal, "Enter");
  await smEmptyKey.unmount();

  const dmpNoHead = await mountComponent(React.createElement(DocsMegaPanel, {
    open: true,
    columns: [{ items: [{ title: "Bare", href: "/bare" }] }],
  }));
  await fireClick(dmpNoHead.container.querySelector(".docs-mega-link"));
  await dmpNoHead.unmount();

  const sfPlain = await mountComponent(React.createElement(SiteFooter, {
    brandName: "plain",
    links: [{ label: "Docs", href: "/docs" }],
  }));
  await fireClick(sfPlain.container.querySelector(".footer-links a"));
  await sfPlain.unmount();

  teardownDom();
});
