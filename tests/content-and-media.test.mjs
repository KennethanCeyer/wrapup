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
  Accordion,
  CodeBlock,
  CopyButton,
  Callout,
  ThemeSwitcher,
  LanguageSwitcher,
  Checklist,
  MarkdownRenderer,
  ImageLightbox,
  ThemeAsset,
  AsciiHeroCanvas,
  AnimatedRoles,
  ShowcaseMarquee,
  TermrecPlayer,
  resolveTermrecTheme,
} from "../dist/index.js";

test("Accordion supports single and multi-open modes, inline markdown, and internal/external links", async () => {
  setupDom();
  const vEmpty = await mountComponent(React.createElement(Accordion, { items: [] }));
  assert.equal(vEmpty.container.innerHTML, "");
  await vEmpty.unmount();

  let nav = "";
  const items = [
    {
      id: "a1",
      icon: "ri-code-line",
      title: "First `item`",
      meta: "v1",
      body: "Body with [link](/docs/start)",
      bullets: ["Bullet one"],
      docHref: "/docs/a1",
      docLabel: "Read more",
    },
    {
      id: "a2",
      title: "Second item",
      body: "Second body",
      docHref: "https://wrapup.uplang.dev",
    },
  ];

  const v1 = await mountComponent(React.createElement(Accordion, {
    items,
    defaultOpenIndex: 0,
    navigate: (p) => { nav = p; },
    className: "acc-extra",
  }));
  const triggers = v1.container.querySelectorAll(".accordion-trigger");
  assert.equal(triggers[0].getAttribute("aria-expanded"), "true");
  await fireClick(triggers[1]);
  assert.equal(triggers[0].getAttribute("aria-expanded"), "false");
  assert.equal(triggers[1].getAttribute("aria-expanded"), "true");
  await fireClick(triggers[1]);
  assert.equal(triggers[1].getAttribute("aria-expanded"), "false");
  await fireClick(v1.container.querySelector('.accordion-more-link[href="/docs/a1"]'));
  assert.equal(nav, "/docs/a1");
  await v1.unmount();

  const vMulti = await mountComponent(React.createElement(Accordion, {
    items,
    defaultOpenIndex: -1,
    allowMultiple: true,
  }));
  const mTriggers = vMulti.container.querySelectorAll(".accordion-trigger");
  await fireClick(mTriggers[0]);
  await fireClick(mTriggers[1]);
  assert.equal(mTriggers[0].getAttribute("aria-expanded"), "true");
  assert.equal(mTriggers[1].getAttribute("aria-expanded"), "true");
  await fireClick(mTriggers[0]);
  assert.equal(mTriggers[0].getAttribute("aria-expanded"), "false");
  await vMulti.unmount();

  const htmlItems = [
    {
      id: "h1",
      titleHtml: "<strong>HTML</strong> title",
      titlePlain: "HTML title",
      bodyHtml: "Body with <code>code</code>",
      bullets: ["<em>Bullet</em> HTML"],
    },
  ];
  const vHtml = await mountComponent(React.createElement(Accordion, {
    items: htmlItems,
    defaultOpenIndex: 0,
  }));
  assert.ok(vHtml.container.querySelector(".accordion-title strong"));
  assert.ok(vHtml.container.querySelector(".accordion-text code"));
  assert.ok(vHtml.container.querySelector(".accordion-bullets em"));
  await vHtml.unmount();
  teardownDom();
});

test("CopyButton and CodeBlock copy text, run async callbacks (ok, error, throw), and clear output", async () => {
  setupDom();
  let copiedText = "";
  Object.defineProperty(window.navigator, "clipboard", {
    value: { writeText: async (t) => { copiedText = t; } },
    configurable: true,
  });

  const cb = await mountComponent(React.createElement(CopyButton, {
    text: "hello world",
    showText: true,
    resetMs: 25,
    onCopy: (t) => { copiedText = t; },
  }));
  await fireClick(cb.container.querySelector("button"));
  assert.equal(copiedText, "hello world");
  assert.ok(cb.container.textContent.includes("Copied"));
  await waitMs(45);
  assert.ok(cb.container.textContent.includes("Copy"));
  await cb.unmount();

  let actionPayload = "";
  const vOk = await mountComponent(React.createElement(CodeBlock, {
    code: 'print("ok")',
    title: "hello.up",
    lang: "up",
    runnable: true,
    onExecute: async () => ({ ok: true, output: "ok\n", engine: "upx VM", elapsedMs: 4 }),
    actionLabel: "Open",
    onAction: (src) => { actionPayload = src; },
    className: "cb-extra",
  }));
  await fireClick(vOk.container.querySelector(".code-run-btn"));
  assert.ok(vOk.container.querySelector(".code-output"));
  assert.ok(vOk.container.textContent.includes("upx VM | 4 ms"));
  await fireClick(vOk.container.querySelector('.code-output button[aria-label="Clear output"]'));
  assert.equal(vOk.container.querySelector(".code-output"), null);
  await fireClick(vOk.container.querySelector(".code-header .code-actions button:nth-child(2)"));
  assert.equal(actionPayload, 'print("ok")');
  await vOk.unmount();

  const vErr = await mountComponent(React.createElement(CodeBlock, {
    code: "echo fail",
    lang: "bash",
    runnable: true,
    onExecute: async () => { throw new Error("boom"); },
  }));
  await fireClick(vErr.container.querySelector(".code-run-btn"));
  assert.ok(vErr.container.querySelector(".pg-error").textContent.includes("boom"));
  await vErr.unmount();
  teardownDom();
});

test("Callout, ThemeSwitcher, LanguageSwitcher, and Checklist render and interact cleanly", async () => {
  setupDom();
  let nav = "";
  const c1 = await mountComponent(React.createElement(Callout, {
    tone: "warning",
    title: "Policy",
    body: "Keep `Powered by @wrapup` visible.",
    href: "/attribution",
    linkLabel: "Read policy",
    navigate: (p) => { nav = p; },
    className: "c-extra",
  }));
  await fireClick(c1.container.querySelector("a"));
  assert.equal(nav, "/attribution");
  await c1.unmount();

  const c2 = await mountComponent(React.createElement(Callout, { tone: "danger", body: "Error state", href: "https://example.com" }));
  assert.ok(c2.container.querySelector(".wu-callout-danger"));
  await c2.unmount();

  let toggled = 0;
  const ts = await mountComponent(React.createElement(ThemeSwitcher, {
    theme: "dark",
    iconStyle: "fill",
    toggleTheme: () => { toggled += 1; },
  }));
  assert.ok(ts.container.querySelector(".ri-sun-fill"));
  await fireClick(ts.container.querySelector("button"));
  assert.equal(toggled, 1);
  await ts.unmount();

  let selectedLang = "en";
  const ls = await mountComponent(React.createElement(LanguageSwitcher, {
    lang: "en",
    languages: [{ code: "en", label: "English" }, { code: "ko", label: "Korean" }],
    onSwitchLanguage: (l) => { selectedLang = l; },
    className: "ls-extra",
  }));
  await fireClick(ls.container.querySelector(".lang-switcher-btn"));
  assert.ok(ls.container.querySelector(".lang-dropdown"));
  await fireKeyDown(document, "Escape");
  assert.equal(ls.container.querySelector(".lang-dropdown"), null);
  await fireClick(ls.container.querySelector(".lang-switcher-btn"));
  await fireEvent(document, "mousedown");
  assert.equal(ls.container.querySelector(".lang-dropdown"), null);
  await fireClick(ls.container.querySelector(".lang-switcher-btn"));
  await fireClick(ls.container.querySelectorAll(".lang-dropdown-item")[1]);
  assert.equal(selectedLang, "ko");
  await ls.unmount();

  const clEmpty = await mountComponent(React.createElement(Checklist, { items: [] }));
  assert.equal(clEmpty.container.innerHTML, "");
  await clEmpty.unmount();

  const cl = await mountComponent(React.createElement(Checklist, {
    items: ["Item `one`", "Item **two**"],
    className: "cl-extra",
  }));
  assert.equal(cl.container.querySelectorAll(".checklist-item").length, 2);
  await cl.unmount();

  const clHtml = await mountComponent(React.createElement(Checklist, {
    items: ["<strong>HTML item</strong>"],
    allowHtml: true,
  }));
  assert.ok(clHtml.container.querySelector("strong"));
  await clHtml.unmount();
  teardownDom();
});

test("MarkdownRenderer renders all block types and handles footnotes (desktop tooltip, mobile modal, backref, hash links)", async () => {
  setupDom({ width: 1280 });
  const vEmpty = await mountComponent(React.createElement(MarkdownRenderer, { blocks: [] }));
  assert.equal(vEmpty.container.innerHTML, "");
  await vEmpty.unmount();

  const blocks = [
    {
      type: "html",
      html: '<p id="top-ref"><a class="footnote-ref" data-footnote-id="fn-1" data-footnote-content="<em>Footnote body</em>" href="#fn-1">1</a> <a href="#target-anchor">Jump</a></p><div id="fn-1"><a class="data-footnote-backref" href="#top-ref">back</a></div><div id="target-anchor">Anchor</div>',
    },
    { type: "code", code: "const x = 1", lang: "js", title: "demo.js" },
    { type: "checklist", items: ["Ready"] },
    { type: "accordion", items: [{ title: "FAQ", body: "Answer" }] },
    { type: "callout", tone: "tip", title: "Tip", body: "Keep it flat." },
    { type: "page-preview", value: "https://github.com/KennethanCeyer/wrapup" },
    { type: "page-preview", value: "https://wrapup.uplang.dev" },
    { type: "youtube", value: "dQw4w9WgXcQ" },
    { type: "pdf", value: "/sample.pdf" },
    { type: "audio", value: "/sample.mp3" },
    { type: "unknown" },
  ];

  const previewData = {
    "https://github.com/KennethanCeyer/wrapup": {
      title: "wrapup",
      description: "UI framework",
      image: "/gh.png",
      url: "https://github.com/KennethanCeyer/wrapup",
      type: "github",
    },
    "https://wrapup.uplang.dev": {
      title: "wrapup docs",
      description: "Docs site",
      image: "/thumb.png",
      url: "https://wrapup.uplang.dev",
      type: "web",
    },
  };

  const view = await mountComponent(React.createElement(MarkdownRenderer, {
    blocks,
    previewData,
    className: "md-extra",
  }));

  assert.ok(view.container.querySelector(".code-block"));
  assert.ok(view.container.querySelector(".checklist-container"));
  assert.ok(view.container.querySelector(".accordion-list"));
  assert.ok(view.container.querySelector(".wu-callout"));
  assert.equal(view.container.querySelectorAll(".page-preview-card").length, 2);
  assert.ok(view.container.querySelector("iframe"));
  assert.ok(view.container.querySelector("embed"));
  assert.ok(view.container.querySelector("audio"));

  // Desktop hover tooltip on footnote-ref (normal + near-bottom flip + child mouseout)
  const fnRef = view.container.querySelector("a.footnote-ref");
  fnRef.getBoundingClientRect = () => ({ left: 100, top: 180, bottom: 200 });
  await fireEvent(fnRef, "mouseover");
  assert.ok(view.container.querySelector(".footnote-tooltip"));
  await fireEvent(fnRef, "mouseout", { relatedTarget: fnRef });
  assert.ok(view.container.querySelector(".footnote-tooltip"));
  await fireEvent(fnRef, "mouseout");
  assert.equal(view.container.querySelector(".footnote-tooltip"), null);

  Object.defineProperty(window, "innerHeight", { value: 250, configurable: true });
  fnRef.getBoundingClientRect = () => ({ left: 100, top: 210, bottom: 230 });
  await fireEvent(fnRef, "mouseover");
  assert.ok(view.container.querySelector(".footnote-tooltip"));
  await fireEvent(fnRef, "mouseout");
  assert.equal(view.container.querySelector(".footnote-tooltip"), null);

  // Desktop click jumps to footnote
  const fnTarget = view.container.querySelector("#fn-1");
  fnTarget.scrollIntoView = () => {};
  await fireClick(fnRef);
  assert.ok(fnTarget.classList.contains("highlighted-footnote"));

  // Backref and hash links
  await fireClick(view.container.querySelector("a.data-footnote-backref"));
  await fireClick(view.container.querySelector('a[href="#target-anchor"]'));

  // Mobile viewport opens footnote modal and closes it via button and Escape
  Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
  await fireClick(fnRef);
  assert.ok(view.container.querySelector(".footnote-modal-overlay"));
  await fireKeyDown(window, "Escape");
  assert.equal(view.container.querySelector(".footnote-modal-overlay"), null);
  await fireClick(fnRef);
  assert.ok(view.container.querySelector(".footnote-modal-overlay"));
  await fireClick(view.container.querySelector(".footnote-modal-close"));
  assert.equal(view.container.querySelector(".footnote-modal-overlay"), null);

  await view.unmount();
  teardownDom();
});

test("ImageLightbox, ThemeAsset, AsciiHeroCanvas, AnimatedRoles, ShowcaseMarquee, and TermrecPlayer work cleanly", async () => {
  setupDom();

  // ImageLightbox
  let lbClosed = 0;
  const lbNull = await mountComponent(React.createElement(ImageLightbox, { item: null }));
  assert.equal(lbNull.container.innerHTML, "");
  await lbNull.unmount();

  const lb = await mountComponent(React.createElement(ImageLightbox, {
    item: { src: "/img.png", alt: "Preview", caption: "Caption text" },
    onClose: () => { lbClosed += 1; },
  }));
  assert.ok(lb.container.querySelector(".lightbox-caption"));
  await fireKeyDown(window, "Escape");
  await fireClick(lb.container.querySelector(".lightbox-backdrop"));
  assert.equal(lbClosed, 2);
  await lb.unmount();

  // ThemeAsset
  const ta = await mountComponent(React.createElement(ThemeAsset, {
    lightSrc: "/l.svg",
    darkSrc: "/d.svg",
    alt: "Logo",
    className: "ta-extra",
  }));
  assert.ok(ta.container.querySelector('img[src="/l.svg"]'));
  assert.ok(ta.container.querySelector('img[src="/d.svg"]'));
  await ta.unmount();

  // AsciiHeroCanvas (text-free geometric dot-wave & pointer constellation) with mocked 2d context
  const origGetContext = window.HTMLCanvasElement.prototype.getContext;
  let dotsDrawn = 0;
  let linksDrawn = 0;
  let rafFn = null;
  window.HTMLCanvasElement.prototype.getContext = () => ({
    setTransform() {},
    clearRect() {},
    beginPath() {},
    arc() { dotsDrawn += 1; },
    fill() {},
    moveTo() {},
    lineTo() {},
    stroke() { linksDrawn += 1; },
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
  });
  window.requestAnimationFrame = (fn) => { rafFn = fn; return 1; };
  window.cancelAnimationFrame = () => {};
  const ac = await mountComponent(React.createElement(AsciiHeroCanvas, { theme: "dark", cellSize: 40, className: "ac-extra" }));
  const canvas = ac.container.querySelector("canvas");
  canvas.getBoundingClientRect = () => ({ width: 120, height: 80, left: 0, top: 0 });
  await fireEvent(window, "resize");
  await fireEvent(window, "pointermove", { clientX: 40, clientY: 40 });
  if (rafFn) rafFn(16);
  if (rafFn) rafFn(32);
  await fireEvent(window, "pointerleave");
  if (rafFn) rafFn(48);
  await ac.unmount();
  window.HTMLCanvasElement.prototype.getContext = origGetContext;
  assert.ok(dotsDrawn > 0);
  assert.ok(linksDrawn > 0);

  // AnimatedRoles
  const ar = await mountComponent(React.createElement(AnimatedRoles, {
    roles: ["Designer", "Builder"],
    initialRestInterval: 15,
    displayInterval: 15,
    className: "ar-extra",
  }));
  assert.ok(ar.container.textContent.includes("Designer"));
  await waitMs(40);
  assert.ok(ar.container.textContent.includes("Builder"));
  await ar.unmount();

  // ShowcaseMarquee
  const smEmpty = await mountComponent(React.createElement(ShowcaseMarquee, { projects: [] }));
  assert.equal(smEmpty.container.innerHTML, "");
  await smEmpty.unmount();

  const projects = [
    { name: "p1", category: "UI", platforms: ["Web"], summary: "One", thumbLight: "/1l.webp", thumbDark: "/1d.webp", href: "https://a.test" },
    { name: "p2", category: "CLI", platforms: ["Linux"], summary: "Two", thumbLight: "/2l.webp", thumbDark: "/2d.webp", href: "https://b.test" },
  ];
  const sm = await mountComponent(React.createElement(ShowcaseMarquee, {
    projects,
    theme: "dark",
    eyebrow: "Showcase",
    title: "Built with wrapup",
    lead: "Projects",
    className: "sm-extra",
  }));
  assert.ok(sm.container.querySelector('img[src="/1l.webp"]'));
  await fireClick(sm.container.querySelector('button[aria-label="Slide showcase left"]'));
  await fireClick(sm.container.querySelector('button[aria-label="Slide showcase right"]'));
  await fireClick(sm.container.querySelector(".showcase-ctrl-toggle"));
  assert.ok(sm.container.querySelector(".showcase-marquee-stage.is-paused"));
  const stage = sm.container.querySelector(".showcase-marquee-stage");
  await fireEvent(stage, "pointerdown", { button: 0, clientX: 200 });
  await fireEvent(stage, "pointermove", { clientX: 120 });
  await fireClick(sm.container.querySelector(".showcase-spotlight-card"));
  await fireEvent(stage, "pointerup");
  await waitMs(100);
  await sm.unmount();

  // TermrecPlayer (themes imported from @kennethanceyer/uplight)
  assert.equal(resolveTermrecTheme("dark").name, "uplight-dark");
  assert.equal(resolveTermrecTheme("light").name, "uplight-light");
  assert.equal(resolveTermrecTheme("dusk").name, "uplight-dusk");
  assert.equal(resolveTermrecTheme("paper").name, "uplight-paper");
  assert.equal(resolveTermrecTheme("custom-fallback").name, "uplight-dark");
  const customObj = { name: "custom", mode: "dark", bg: "#000000", fg: "#ffffff", cursor: "#ffffff", border: "#222222", chromeBg: "#111111", muted: "#888888", fontFamily: "monospace", fontSize: 14, palette: [] };
  assert.equal(resolveTermrecTheme(customObj), customObj);
  document.documentElement.setAttribute("data-theme", "dark");
  assert.equal(resolveTermrecTheme(null).name, "uplight-dark");
  document.documentElement.setAttribute("data-theme", "light");
  assert.equal(resolveTermrecTheme(null).name, "uplight-light");

  let mountedOpts = null;
  let updatedTheme = null;
  let destroyed = false;
  const mockMount = (_el, _cast, opts) => {
    mountedOpts = opts;
    return {
      setTheme(t) { updatedTheme = t; },
      destroy() { destroyed = true; },
    };
  };
  const tp = await mountComponent(React.createElement(TermrecPlayer, {
    cast: "{\"version\":2}",
    mountPlayer: mockMount,
    title: "demo",
    className: "tp-extra",
  }));
  assert.equal(mountedOpts.theme.name, "uplight-light");
  await tp.rerender(React.createElement(TermrecPlayer, {
    cast: "{\"version\":2}",
    mountPlayer: mockMount,
    title: "demo",
    themeOverride: "dark",
  }));
  assert.equal(updatedTheme.name, "uplight-dark");
  await tp.unmount();
  assert.equal(destroyed, true);

  teardownDom();
});
