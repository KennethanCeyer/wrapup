import test from "node:test";
import assert from "node:assert/strict";
import {
  setupDom,
  teardownDom,
  mountComponent,
  fireClick,
  fireKeyDown,
  fireEvent,
  waitMs,
  React,
} from "./test-env.mjs";

import {
  DocsMegaPanel,
  buildDocsMegaColumns,
  SiteHeader,
  SiteFooter,
  PoweredByWrapup,
  AttributionGallery,
  ScrollToTop,
  Tabs,
} from "../dist/index.js";

const SAMPLE_CHAPTERS = [
  { slug: "intro", group: "Core", title: "Introduction", subtitle: "Overview" },
  { slug: "tokens", group: "Core", title: "Design Tokens", subtitle: "Light and Dark" },
  { slug: "header", group: "Core", title: "Site Header", subtitle: "Docs panel" },
  { slug: "footer", group: "Core", title: "Site Footer", subtitle: "Attribution" },
  { slug: "search", group: "Discovery", title: "Search Modal", subtitle: "Cmd+K search" },
  { slug: "testing", group: "Quality", title: "Testing Guide", subtitle: "Coverage" },
];

test("buildDocsMegaColumns groups chapters and appends extra links", () => {
  const cols = buildDocsMegaColumns(
    SAMPLE_CHAPTERS,
    null,
    "/docs",
    [{ slug: "playground", title: "Storyboard", subtitle: "Interactive", href: "/storyboard" }]
  );
  assert.equal(cols.length, 3);
  assert.equal(cols[0].wide, true);
  assert.equal(cols[0].items.length, 4);
  assert.equal(cols[2].items.length, 2);
  assert.equal(cols[2].items[1].href, "/storyboard");
});

test("DocsMegaPanel renders 1, 2, 3-even, and 3-wide columns and handles selection", async () => {
  setupDom();
  let selected = "";
  const v0 = await mountComponent(React.createElement(DocsMegaPanel, { open: false, columns: [] }));
  assert.equal(v0.container.innerHTML, "");
  await v0.unmount();

  const cols1 = [{ heading: "Only", wide: false, items: [{ slug: "a", title: "A", subtitle: "sub", href: "/docs/a" }] }];
  const v1 = await mountComponent(React.createElement(DocsMegaPanel, {
    open: true,
    columns: cols1,
    activeSlug: "a",
    onSelect: (e, href) => { e.preventDefault(); selected = href; },
  }));
  assert.ok(v1.container.querySelector(".docs-mega-inner.cols-1"));
  assert.ok(v1.container.querySelector(".docs-mega-link.is-active"));
  await fireClick(v1.container.querySelector(".docs-mega-link"));
  assert.equal(selected, "/docs/a");
  await v1.unmount();

  const cols2 = [
    { heading: "Col1", wide: false, items: [{ title: "Ext", href: "https://example.com", external: true }] },
    { heading: "Col2", wide: false, items: [{ slug: "b", title: "B", href: "/docs/b" }] },
  ];
  const v2 = await mountComponent(React.createElement(DocsMegaPanel, { open: true, columns: cols2, activeRoute: "/docs/b" }));
  assert.ok(v2.container.querySelector(".docs-mega-inner.cols-2"));
  assert.ok(v2.container.querySelector('a[target="_blank"]'));
  await v2.unmount();

  const cols3Even = [
    { heading: "G1", wide: false, items: [{ title: "1", href: "/1" }] },
    { heading: "G2", wide: false, items: [{ title: "2", href: "/2" }] },
    { heading: "G3", wide: false, items: [{ title: "3", href: "/3" }] },
  ];
  const v3 = await mountComponent(React.createElement(DocsMegaPanel, { open: true, columns: cols3Even }));
  assert.ok(v3.container.querySelector(".docs-mega-inner.cols-3-even"));
  await v3.unmount();

  const cols4 = [
    { heading: "G1", wide: false, items: [{ title: "1", href: "/1" }] },
    { heading: "G2", wide: false, items: [{ title: "2", href: "/2" }] },
    { heading: "G3", wide: false, items: [{ title: "3", href: "/3" }] },
    { heading: "G4", wide: false, items: [{ title: "4", href: "/4" }] },
  ];
  const v4 = await mountComponent(React.createElement(DocsMegaPanel, { open: true, columns: cols4 }));
  assert.ok(v4.container.querySelector(".docs-mega-inner.cols-4"));
  await v4.unmount();

  const cols4Wide = [
    { heading: "G1", wide: true, items: [{ title: "1", href: "/1" }] },
    { heading: "G2", wide: false, items: [{ title: "2", href: "/2" }] },
    { heading: "G3", wide: false, items: [{ title: "3", href: "/3" }] },
    { heading: "G4", wide: false, items: [{ title: "4", href: "/4" }] },
  ];
  const v4w = await mountComponent(React.createElement(DocsMegaPanel, { open: true, columns: cols4Wide }));
  assert.ok(v4w.container.querySelector(".docs-mega-inner.cols-4-wide"));
  await v4w.unmount();
  teardownDom();
});

test("SiteHeader opens canonical full-width DocsMegaPanel on hover/focus, stays visible while open, closes on leave/Escape/nav hover, and supports mobile drawer", async () => {
  setupDom();
  Object.defineProperty(window.navigator, "platform", { value: "MacIntel", configurable: true });
  let navigated = "";
  let searchOpened = false;
  let toggledTheme = false;
  let switchedLang = "";

  const view = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "wrapup", badge: "v0.1", href: "/", logoNode: React.createElement("span", null, "W") },
    navItems: [
      { label: "Docs", href: "/docs", isDocs: true },
      { label: "Storyboard", href: "/storyboard" },
      { label: "External", href: "https://uplang.dev", external: true },
    ],
    docsChapters: SAMPLE_CHAPTERS,
    docsGroups: ["Core", "Discovery", "Quality"],
    defaultDocSlug: "intro",
    route: "/docs",
    navigate: (p) => { navigated = p; },
    theme: "light",
    toggleTheme: () => { toggledTheme = true; },
    onOpenSearch: () => { searchOpened = true; },
    repoUrl: "https://github.com/KennethanCeyer/wrapup",
    lang: "en",
    languages: ["en", "ko"],
    onSwitchLanguage: (l) => { switchedLang = l; },
    mobileExtraLinks: [{ label: "Ecosystem", href: "https://uplang.dev" }],
  }));

  // Hover Docs trigger -> full-width .docs-mega-panel opens
  const docsTrigger = view.container.querySelector(".nav-docs-trigger");
  await fireEvent(docsTrigger, "mouseover");
  assert.ok(view.container.querySelector(".docs-mega-panel"));
  assert.ok(view.container.querySelector(".docs-mega-inner"));

  // Hover another nav link -> closes DocsMegaPanel
  const sbLink = view.container.querySelector('a[href="/storyboard"]');
  await fireEvent(sbLink, "mouseover");
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);

  // Focus Docs trigger -> opens panel, Escape closes it
  await fireEvent(docsTrigger, "focusin");
  assert.ok(view.container.querySelector(".docs-mega-panel"));
  await fireKeyDown(window, "Escape");
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);

  // Open again and click a chapter inside the panel
  await fireEvent(docsTrigger, "mouseover");
  const chapterLink = view.container.querySelector('.docs-mega-link[href="/docs/tokens"]');
  await fireClick(chapterLink);
  assert.equal(navigated, "/docs/tokens");
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);

  // Open and trigger mouseleave grace timer (160ms)
  await fireEvent(docsTrigger, "mouseover");
  assert.ok(view.container.querySelector(".docs-mega-panel"));
  const header = view.container.querySelector("header");
  await fireEvent(header, "mouseout", { relatedTarget: document.body });
  await waitMs(220);
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);

  // Scroll auto-hide down then up
  Object.defineProperty(window, "scrollY", { value: 180, configurable: true });
  await fireEvent(window, "scroll");
  assert.ok(header.className.includes("is-hidden"));
  Object.defineProperty(window, "scrollY", { value: 40, configurable: true });
  await fireEvent(window, "scroll");
  assert.ok(!header.className.includes("is-hidden"));

  // Search, Theme, Language actions
  await fireClick(view.container.querySelector(".search-trigger"));
  assert.equal(searchOpened, true);
  await fireClick(view.container.querySelector('button[aria-label="Switch to dark theme"]'));
  assert.equal(toggledTheme, true);
  await fireClick(view.container.querySelector(".lang-switcher-btn"));
  const koItem = view.container.querySelectorAll(".lang-dropdown-item")[1];
  await fireClick(koItem);
  assert.equal(switchedLang, "ko");

  // Mobile drawer open, click link, close
  await fireClick(view.container.querySelector(".mobile-menu-btn"));
  assert.ok(view.container.querySelector(".mobile-drawer"));
  await fireClick(view.container.querySelector('.mobile-docs-link[href="/docs/search"]'));
  assert.equal(navigated, "/docs/search");
  assert.equal(view.container.querySelector(".mobile-drawer"), null);

  await fireClick(view.container.querySelector(".mobile-menu-btn"));
  await fireClick(view.container.querySelector('button[aria-label="Close menu"]'));
  assert.equal(view.container.querySelector(".mobile-drawer"), null);

  await view.unmount();
  teardownDom();
});

test("SiteHeader works with logoSrc brand and without Docs mega-panel", async () => {
  setupDom();
  const view = await mountComponent(React.createElement(SiteHeader, {
    brand: { logoSrc: "/logo.png", logoAlt: "Logo" },
    navItems: [{ label: "Home", href: "/" }],
    route: "/",
    autoHide: false,
  }));
  assert.ok(view.container.querySelector('img[src="/logo.png"]'));
  assert.equal(view.container.querySelector(".docs-mega-panel"), null);
  const homeLink = view.container.querySelector('.nav-link[href="/"]');
  assert.equal(homeLink.getAttribute("aria-current"), "page");
  await view.unmount();
  teardownDom();
});

test("SiteHeader separates active route indicator from Docs mega-panel open state", async () => {
  setupDom();
  const view = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "wrapup", href: "/" },
    navItems: [
      { label: "Docs", href: "/docs", isDocs: true },
      { label: "Storyboard", href: "/storyboard" },
    ],
    docsChapters: SAMPLE_CHAPTERS,
    route: "/storyboard",
    autoHide: false,
  }));

  const docsLink = view.container.querySelector('.nav-docs-trigger a[href="/docs"]');
  const sbLink = view.container.querySelector('.nav-link[href="/storyboard"]');
  assert.equal(docsLink.className, "nav-link");
  assert.equal(docsLink.getAttribute("aria-current"), null);
  assert.equal(sbLink.className, "nav-link is-active");
  assert.equal(sbLink.getAttribute("aria-current"), "page");

  // Hovering Docs marks it is-open without falsely marking it is-active
  await fireEvent(view.container.querySelector(".nav-docs-trigger"), "mouseover");
  assert.equal(docsLink.className, "nav-link is-open");
  assert.equal(docsLink.getAttribute("aria-current"), null);
  assert.equal(sbLink.className, "nav-link is-active");
  await view.unmount();

  // When Docs IS the active route, opening adds is-open alongside is-active
  const vDocs = await mountComponent(React.createElement(SiteHeader, {
    brand: { name: "wrapup", href: "/" },
    navItems: [
      { label: "Docs", href: "/docs", isDocs: true },
      { label: "Storyboard", href: "/storyboard" },
    ],
    docsChapters: SAMPLE_CHAPTERS,
    route: "/docs/intro",
    autoHide: false,
  }));
  const activeDocsLink = vDocs.container.querySelector('.nav-docs-trigger a[href="/docs"]');
  assert.equal(activeDocsLink.className, "nav-link is-active");
  assert.equal(activeDocsLink.getAttribute("aria-current"), "page");
  await fireEvent(vDocs.container.querySelector(".nav-docs-trigger"), "mouseover");
  assert.equal(activeDocsLink.className, "nav-link is-active is-open");
  await vDocs.unmount();
  teardownDom();
});

test("PoweredByWrapup renders all variants and AttributionGallery switches tabs", async () => {
  setupDom();
  for (const variant of ["inline", "badge", "pill", "block"]) {
    const v = await mountComponent(React.createElement(PoweredByWrapup, { variant, showArrow: true, className: "custom" }));
    const a = v.container.querySelector("a");
    assert.equal(a.getAttribute("href"), "https://wrapup.uplang.dev");
    assert.ok(a.textContent.includes("Powered by"));
    assert.ok(a.textContent.includes("@wrapup"));
    assert.ok(v.container.querySelector(".ri-arrow-right-up-line"));
    await v.unmount();
  }

  const g = await mountComponent(React.createElement(AttributionGallery, { className: "my-gal" }));
  const tabs = g.container.querySelectorAll('[role="tab"]');
  assert.ok(tabs.length >= 8);
  await fireClick(tabs[1]);
  assert.ok(g.container.querySelector(".wu-powered-by-badge"));
  await fireClick(tabs[3]);
  assert.ok(g.container.textContent.includes("HTML Flat Badge"));
  await g.unmount();
  teardownDom();
});

test("SiteFooter renders links, socials, compact grouped ecosystem directory, copyright, and Powered by @wrapup", async () => {
  setupDom();
  let nav = "";
  const view = await mountComponent(React.createElement(SiteFooter, {
    brandName: "wrapup",
    metaText: "Apache-2.0",
    copyright: "Open source UI framework.",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "GitHub", href: "https://github.com/KennethanCeyer/wrapup", external: true },
    ],
    socialLinks: [{ name: "GitHub", href: "https://github.com", icon: "ri-github-line" }],
    ecosystemSites: [
      { label: "up", href: "https://uplang.dev" },
      { label: "wrapup", href: "https://wrapup.uplang.dev", current: true },
      { label: "custom-tool", href: "https://example.com/custom" },
    ],
    navigate: (p) => { nav = p; },
    className: "extra",
  }));

  assert.ok(view.container.textContent.includes("Powered by"));
  assert.ok(view.container.textContent.includes("@wrapup"));
  assert.ok(view.container.querySelector(".wu-footer-eco"));
  assert.ok(view.container.querySelector(".wu-footer-eco-row-core"));
  assert.ok(view.container.querySelector(".wu-footer-eco-row-tools"));
  assert.ok(view.container.querySelector(".wu-footer-eco-row-libs"));
  assert.ok(view.container.querySelectorAll(".wu-footer-eco-link").length >= 24);
  assert.ok(view.container.textContent.includes("upstudio"));
  assert.ok(view.container.textContent.includes("uplight"));
  assert.ok(view.container.textContent.includes("up.orm"));
  assert.ok(view.container.querySelector('a.wu-footer-eco-link[href="https://orm.uplang.dev"]'));
  assert.ok(view.container.textContent.includes("up.audio"));
  assert.ok(!view.container.textContent.includes("up.game"));
  assert.ok(!view.container.textContent.includes("up.graphics"));
  assert.ok(view.container.textContent.includes("custom-tool"));

  await fireClick(view.container.querySelector('.footer-links a[href="/docs"]'));
  assert.equal(nav, "/docs");
  await fireClick(view.container.querySelector(".wu-footer-eco a.is-current"));
  assert.equal(nav, "/");
  await view.unmount();

  // Current on an up.* site via ecosystemCurrent + string brand fallback
  const vUp = await mountComponent(React.createElement(SiteFooter, {
    brand: "up.ml",
    ecosystemCurrent: "up.ml",
    navigate: (p) => { nav = p; },
  }));
  const curUpLink = vUp.container.querySelector(".wu-footer-eco-row-libs .wu-footer-eco-link.is-current");
  assert.ok(curUpLink);
  assert.ok(curUpLink.textContent.includes("up.ml"));
  assert.equal(curUpLink.getAttribute("aria-current"), "page");
  await fireClick(curUpLink);
  assert.equal(nav, "/");
  await vUp.unmount();

  // Non-up custom ecosystem list renders a single clean row
  const vCustom = await mountComponent(React.createElement(SiteFooter, {
    brand: { name: "acme" },
    ecosystemSites: [{ label: "acme-cli", href: "https://acme.dev", current: true }],
  }));
  assert.equal(vCustom.container.querySelectorAll(".wu-footer-eco-link").length, 1);
  assert.ok(vCustom.container.querySelector(".wu-footer-eco-row-custom"));
  assert.equal(vCustom.container.querySelector(".wu-footer-eco-row-libs"), null);
  await vCustom.unmount();

  // Minimal copyright-only footer
  const v2 = await mountComponent(React.createElement(SiteFooter, { copyright: "Minimal copy" }));
  assert.ok(v2.container.textContent.includes("Minimal copy"));
  assert.ok(v2.container.querySelector(".wu-powered-by"));
  await v2.unmount();

  // SiteHeader defensive fallback for string brand and missing navigate
  const vHdr = await mountComponent(React.createElement(SiteHeader, {
    brand: "upnote",
    navItems: [{ label: "Docs", href: "/docs" }],
  }));
  assert.ok(vHdr.container.querySelector(".brand-link").textContent.includes("upnote"));
  await fireClick(vHdr.container.querySelector(".nav-link"));
  await vHdr.unmount();
  teardownDom();
});

test("ScrollToTop shows past threshold and scrolls to top on click", async () => {
  setupDom();
  let scrolled = null;
  window.scrollTo = (arg) => { scrolled = arg; };

  const view = await mountComponent(React.createElement(ScrollToTop, { threshold: 200, className: "custom-top" }));
  assert.equal(view.container.querySelector("button"), null);

  Object.defineProperty(window, "scrollY", { value: 420, configurable: true });
  await fireEvent(window, "scroll");
  const btn = view.container.querySelector("button.scroll-top-btn");
  assert.ok(btn);
  await fireClick(btn);
  assert.equal(scrolled.top, 0);
  await view.unmount();
  teardownDom();
});

test("Tabs handles clicks, disabled tabs, focus roving, and ArrowRight, ArrowLeft, Home, End keyboard navigation", async () => {
  setupDom();
  let active = "a";
  const tabs = [
    { id: "a", label: "Alpha", icon: "ri-code-line" },
    { id: "b", label: "Beta", disabled: true },
    { id: "c", label: "Gamma" },
  ];

  const vEmpty = await mountComponent(React.createElement(Tabs, { tabs: [] }));
  assert.equal(vEmpty.container.innerHTML, "");
  await vEmpty.unmount();

  const view = await mountComponent(React.createElement(Tabs, {
    tabs,
    activeId: active,
    onChange: (id) => { active = id; },
    className: "t-custom",
  }));
  const btns = view.container.querySelectorAll('[role="tab"]');
  assert.equal(btns[1].disabled, true);

  // Clicking disabled tab does not fire onChange
  await fireClick(btns[1]);
  assert.equal(active, "a");

  // ArrowRight skips disabled "b" and selects + focuses "c"
  await fireKeyDown(btns[0], "ArrowRight");
  assert.equal(active, "c");
  assert.equal(document.activeElement, btns[2]);

  // ArrowLeft from "c" skips disabled "b" and lands on "a"
  await fireKeyDown(btns[2], "ArrowLeft");
  assert.equal(active, "a");

  // End jumps to last enabled ("c") and Home jumps to first enabled ("a")
  await fireKeyDown(btns[0], "End");
  assert.equal(active, "c");
  await fireKeyDown(btns[2], "Home");
  assert.equal(active, "a");

  await fireClick(btns[2]);
  assert.equal(active, "c");
  await view.unmount();

  // All-disabled tabs safely no-op on keyboard navigation
  let allDisabledCalled = false;
  const vAllDisabled = await mountComponent(React.createElement(Tabs, {
    tabs: [{ id: "x", label: "X", disabled: true }, { id: "y", label: "Y", disabled: true }],
    activeId: "x",
    onChange: () => { allDisabledCalled = true; },
  }));
  await fireKeyDown(vAllDisabled.container.querySelector('[role="tab"]'), "ArrowRight");
  assert.equal(allDisabledCalled, false);
  await vAllDisabled.unmount();
  teardownDom();
});
