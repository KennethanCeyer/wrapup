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
  fireEvent,
  waitMs,
  React,
} from "./test-env.mjs";

import {
  getFocusableElements,
  focusFirstElement,
  trapFocusKeyDown,
  rovingIndex,
  computeCollisionPosition,
  Dialog,
  Drawer,
  Popover,
  Tooltip,
  DropdownMenu,
  CommandK,
  ToastProvider,
  ToastStack,
  useToast,
  Accordion,
  BottomSheet,
  SearchModal,
} from "../dist/index.js";

describe("Focus, Roving Index & Collision Positioning Utilities", () => {
  it("getFocusableElements returns only enabled focusable nodes and [] for null", () => {
    setupDom();
    assert.deepEqual(getFocusableElements(null), []);
    const box = document.createElement("div");
    box.innerHTML = '<button disabled>No</button><button id="b1">Yes</button><a href="/x">Link</a>';
    document.body.appendChild(box);
    assert.equal(getFocusableElements(box).length, 2);
    teardownDom();
  });

  it("focusFirstElement focuses first child, falls back when empty, or returns null", () => {
    setupDom();
    const box = document.createElement("div");
    const b1 = document.createElement("button");
    box.appendChild(b1);
    document.body.appendChild(box);
    assert.equal(focusFirstElement(box), b1);
    assert.equal(document.activeElement, b1);

    const empty = document.createElement("div");
    const fb = document.createElement("button");
    document.body.appendChild(fb);
    assert.equal(focusFirstElement(empty, fb), fb);
    assert.equal(focusFirstElement(empty), null);
    teardownDom();
  });

  it("trapFocusKeyDown wraps Tab from last to first", () => {
    setupDom();
    const box = document.createElement("div");
    const b1 = document.createElement("button");
    const b2 = document.createElement("button");
    box.append(b1, b2);
    document.body.appendChild(box);
    let prevented = 0;
    b2.focus();
    assert.equal(trapFocusKeyDown({ key: "Tab", shiftKey: false, preventDefault: () => { prevented += 1; } }, box), true);
    assert.equal(document.activeElement, b1);
    assert.equal(prevented, 1);
    teardownDom();
  });

  it("trapFocusKeyDown wraps Shift+Tab from first to last and handles outside focus", () => {
    setupDom();
    const box = document.createElement("div");
    const b1 = document.createElement("button");
    const b2 = document.createElement("button");
    const outside = document.createElement("button");
    box.append(b1, b2);
    document.body.append(box, outside);

    assert.equal(trapFocusKeyDown({ key: "Enter", preventDefault: () => {} }, box), false);
    assert.equal(trapFocusKeyDown({ key: "Tab", preventDefault: () => {} }, document.createElement("div")), false);

    b1.focus();
    assert.equal(trapFocusKeyDown({ key: "Tab", shiftKey: true, preventDefault: () => {} }, box), true);
    assert.equal(document.activeElement, b2);

    outside.focus();
    assert.equal(trapFocusKeyDown({ key: "Tab", shiftKey: true, preventDefault: () => {} }, box), true);
    assert.equal(document.activeElement, b2);
    outside.focus();
    assert.equal(trapFocusKeyDown({ key: "Tab", shiftKey: false, preventDefault: () => {} }, box), true);
    assert.equal(document.activeElement, b1);
    teardownDom();
  });

  it("rovingIndex computes vertical and horizontal next/prev/Home/End indices while skipping disabled", () => {
    assert.equal(rovingIndex(0, 0, "ArrowDown"), -1);
    assert.equal(rovingIndex(0, 3, "Escape"), -1);
    assert.equal(rovingIndex(0, 3, "ArrowDown", (i) => i === 1, "vertical"), 2);
    assert.equal(rovingIndex(0, 3, "ArrowUp", (i) => i === 2, "vertical"), 1);
    assert.equal(rovingIndex(1, 4, "Home", (i) => i === 0, "horizontal"), 1);
    assert.equal(rovingIndex(0, 4, "End", (i) => i === 3, "horizontal"), 2);
    assert.equal(rovingIndex(0, 3, "ArrowRight", () => true, "horizontal"), -1);
    assert.equal(rovingIndex(1, 3, "ArrowLeft", null, "horizontal"), 0);
  });

  it("computeCollisionPosition flips bottom<->top when hitting vertical viewport edges", () => {
    const flipTop = computeCollisionPosition(
      { top: 720, bottom: 760, left: 100, right: 200, width: 100, height: 40 },
      { width: 200, height: 120 },
      { placement: "bottom", align: "start", viewportWidth: 1280, viewportHeight: 800 }
    );
    assert.equal(flipTop.placement, "top");
    assert.equal(flipTop.flipped, true);

    const flipBottom = computeCollisionPosition(
      { top: 10, bottom: 40, left: 100, right: 200, width: 100, height: 30 },
      { width: 200, height: 120 },
      { placement: "top", align: "center", viewportWidth: 1280, viewportHeight: 800 }
    );
    assert.equal(flipBottom.placement, "bottom");
    assert.equal(flipBottom.flipped, true);
  });

  it("computeCollisionPosition flips right<->left and clamps overflow on all edges", () => {
    const flipLeft = computeCollisionPosition(
      { top: 200, bottom: 240, left: 1180, right: 1260, width: 80, height: 40 },
      { width: 220, height: 100 },
      { placement: "right", align: "end", viewportWidth: 1280, viewportHeight: 800 }
    );
    assert.equal(flipLeft.placement, "left");
    assert.equal(flipLeft.flipped, true);

    const flipRight = computeCollisionPosition(
      { top: 200, bottom: 240, left: 10, right: 60, width: 50, height: 40 },
      { width: 220, height: 100 },
      { placement: "left", align: "start", viewportWidth: 1280, viewportHeight: 800 }
    );
    assert.equal(flipRight.placement, "right");
    assert.equal(flipRight.flipped, true);

    const clamped = computeCollisionPosition(
      { top: 750, bottom: 780, left: 1220, right: 1270, width: 50, height: 30 },
      { width: 300, height: 100 },
      { placement: "bottom", align: "end", offset: 8, padding: 8, viewportWidth: 1280, viewportHeight: 800 }
    );
    assert.ok(clamped.left <= 1280 - 300 - 8);
    assert.ok(clamped.top >= 8);

    // Defaults with null rects
    const fallback = computeCollisionPosition(null, null, null);
    assert.equal(fallback.placement, "bottom");
  });
});

describe("Dialog & Drawer WAI-ARIA Primitives", () => {
  it("Dialog SSR renders role, aria-modal, aria-labelledby, aria-describedby, and size modifiers", () => {
    assert.equal(renderSSR(React.createElement(Dialog, { open: false, title: "Hidden" })), "");
    const ssr = renderSSR(
      React.createElement(
        Dialog,
        { open: true, title: "Confirm", description: "Proceed?", size: "sm", className: "custom-dlg", footer: React.createElement("button", null, "OK") },
        React.createElement("p", null, "Body")
      )
    );
    assert.match(ssr, /role="dialog"/);
    assert.match(ssr, /aria-modal="true"/);
    assert.match(ssr, /aria-labelledby="/);
    assert.match(ssr, /aria-describedby="/);
    assert.match(ssr, /is-sm/);
    assert.match(ssr, /custom-dlg/);
  });

  it("Dialog traps Tab/Shift+Tab focus and restores trigger focus on Escape", async () => {
    setupDom();
    function Harness() {
      const [open, setOpen] = React.useState(false);
      return React.createElement(
        "div",
        null,
        React.createElement("button", { id: "open-dlg", onClick: () => setOpen(true) }, "Open"),
        React.createElement(
          Dialog,
          { open, onClose: () => setOpen(false), title: "Settings", size: "lg", footer: React.createElement("button", { id: "save-dlg" }, "Save") },
          React.createElement("input", { id: "name-inp", type: "text" })
        )
      );
    }
    const view = await mountComponent(React.createElement(Harness));
    const trigger = view.container.querySelector("#open-dlg");
    trigger.focus();
    await fireClick(trigger);

    const panel = view.container.querySelector('[data-testid="wu-dialog"]');
    const closeBtn = panel.querySelector('button[aria-label="Close dialog"]');
    const saveBtn = panel.querySelector("#save-dlg");
    assert.equal(document.activeElement, closeBtn);

    await fireKeyDown(panel, "Tab", { shiftKey: true });
    assert.equal(document.activeElement, saveBtn);
    await fireKeyDown(panel, "Tab");
    assert.equal(document.activeElement, closeBtn);

    await fireKeyDown(panel, "Escape");
    assert.equal(view.container.querySelector('[data-testid="wu-dialog"]'), null);
    assert.equal(document.activeElement, trigger);
    await view.unmount();
    teardownDom();
  });

  it("Dialog supports backdrop dismissal, closeOnBackdrop=false, and global Escape", async () => {
    setupDom();
    let closed = 0;
    const view1 = await mountComponent(
      React.createElement(Dialog, { open: true, ariaLabel: "Backdrop test", onClose: () => { closed += 1; } }, "Body")
    );
    await fireClick(view1.container.querySelector(".wu-dialog-backdrop"));
    assert.equal(closed, 1);
    await view1.unmount();

    const view2 = await mountComponent(
      React.createElement(Dialog, { open: true, closeOnBackdrop: false, ariaLabel: "Locked", onClose: () => { closed += 1; } }, "Body")
    );
    await fireClick(view2.container.querySelector(".wu-dialog-backdrop"));
    assert.equal(closed, 1);
    await fireKeyDown(window, "Escape");
    assert.equal(closed, 2);
    await view2.unmount();
    teardownDom();
  });

  it("Drawer renders all four sides and falls back to right", () => {
    assert.equal(renderSSR(React.createElement(Drawer, { open: false })), "");
    for (const s of ["left", "right", "top", "bottom"]) {
      const html = renderSSR(React.createElement(Drawer, { open: true, side: s, title: "Panel", className: "drw-x" }, "Hi"));
      assert.match(html, new RegExp(`is-${s}`));
    }
    const fallback = renderSSR(React.createElement(Drawer, { open: true, side: "invalid", ariaLabel: "Side" }, "Hi"));
    assert.match(fallback, /is-right/);
  });

  it("Drawer traps focus, closes on Escape/backdrop, and restores trigger focus", async () => {
    setupDom();
    let closed = 0;
    const trigger = document.createElement("button");
    document.body.appendChild(trigger);
    trigger.focus();

    const view = await mountComponent(
      React.createElement(
        Drawer,
        {
          open: true,
          side: "left",
          title: "Filters",
          description: "Refine results",
          onClose: () => { closed += 1; },
          footer: React.createElement("button", { id: "apply-drw" }, "Apply"),
        },
        React.createElement("button", { id: "reset-drw" }, "Reset")
      )
    );
    const panel = view.container.querySelector('[data-testid="wu-drawer"]');
    const closeBtn = panel.querySelector('button[aria-label="Close drawer"]');
    const applyBtn = panel.querySelector("#apply-drw");
    assert.equal(document.activeElement, closeBtn);
    await fireKeyDown(panel, "Tab", { shiftKey: true });
    assert.equal(document.activeElement, applyBtn);
    await fireKeyDown(panel, "Escape");
    assert.equal(closed, 1);
    await fireClick(view.container.querySelector(".wu-drawer-backdrop"));
    assert.equal(closed, 2);
    await fireKeyDown(window, "Escape");
    assert.equal(closed, 3);

    await view.unmount();
    assert.equal(document.activeElement, trigger);
    teardownDom();
  });
});

describe("Popover, Tooltip & DropdownMenu Primitives", () => {
  it("Popover toggles, traps focus, restores focus on Escape, and dismisses on outside click", async () => {
    setupDom();
    let lastState = null;
    const view = await mountComponent(
      React.createElement(
        Popover,
        {
          triggerLabel: "Options",
          triggerIcon: "ri-settings-3-line",
          placement: "bottom",
          align: "center",
          offset: 10,
          trapFocus: true,
          className: "pop-custom",
          triggerClassName: "pop-btn",
          onOpenChange: (v) => { lastState = v; },
        },
        React.createElement("button", { id: "pop-a" }, "Action A"),
        React.createElement("button", { id: "pop-b" }, "Action B")
      )
    );
    const trigger = view.container.querySelector(".wu-popover-trigger");
    assert.equal(trigger.getAttribute("aria-expanded"), "false");

    await fireClick(trigger);
    assert.equal(lastState, true);
    const panel = view.container.querySelector(".wu-popover-panel");
    assert.ok(panel);
    await fireEvent(window, "resize");

    await fireKeyDown(panel, "Tab", { shiftKey: true });
    assert.equal(document.activeElement, panel.querySelector("#pop-b"));
    await fireKeyDown(panel, "Escape");
    assert.equal(view.container.querySelector(".wu-popover-panel"), null);
    assert.equal(document.activeElement, trigger);

    await fireClick(trigger);
    await fireKeyDown(window, "Escape");
    assert.equal(view.container.querySelector(".wu-popover-panel"), null);

    await fireClick(trigger);
    await fireEvent(window, "mousedown");
    assert.equal(view.container.querySelector(".wu-popover-panel"), null);
    await view.unmount();
    teardownDom();
  });

  it("Popover supports controlled mode and content prop", async () => {
    setupDom();
    const changes = [];
    const view = await mountComponent(
      React.createElement(Popover, {
        open: true,
        content: React.createElement("p", null, "Controlled content"),
        onOpenChange: (next) => changes.push(next),
      })
    );
    assert.match(view.container.textContent, /Controlled content/);
    await fireClick(view.container.querySelector(".wu-popover-trigger"));
    assert.deepEqual(changes, [false]);
    await view.unmount();
    teardownDom();
  });

  it("Tooltip opens on hover/focus, closes on leave/blur/Escape, and binds aria-describedby", async () => {
    assert.equal(renderSSR(React.createElement(Tooltip, { content: "" }, React.createElement("span", null, "Plain"))), "<span>Plain</span>");

    setupDom();
    const view = await mountComponent(
      React.createElement(
        Tooltip,
        { content: "Keyboard shortcut: Cmd+K", placement: "top", className: "tip-extra" },
        React.createElement("button", { type: "button" }, "Help")
      )
    );
    const wrap = view.container.querySelector('[data-testid="wu-tooltip-wrap"]');
    const btn = wrap.querySelector("button");

    await fireEvent(wrap, "mouseover");
    const tip = view.container.querySelector('[role="tooltip"]');
    assert.ok(tip);
    assert.equal(wrap.getAttribute("aria-describedby"), tip.id);

    await fireEvent(wrap, "mouseout");
    assert.equal(view.container.querySelector('[role="tooltip"]'), null);

    await fireEvent(wrap, "mouseover");
    await fireKeyDown(window, "Escape");
    assert.equal(view.container.querySelector('[role="tooltip"]'), null);

    await fireEvent(btn, "focusin");
    assert.ok(view.container.querySelector('[role="tooltip"]'));
    await fireEvent(btn, "focusout");
    assert.equal(view.container.querySelector('[role="tooltip"]'), null);

    await view.unmount();
    teardownDom();
  });

  it("DropdownMenu supports Arrow/Home/End roving focus, separator & disabled skipping, and typeahead", async () => {
    setupDom();
    const selected = [];
    const items = [
      { id: "copy", label: "Copy Link", icon: "ri-link", shortcut: "C", onSelect: (it) => selected.push("item:" + it.id) },
      { type: "separator" },
      { id: "disabled", label: "Disabled Action", disabled: true },
      { id: "delete", label: "Delete", tone: "danger", shortcut: "Del" },
    ];
    const view = await mountComponent(
      React.createElement(DropdownMenu, {
        label: "Actions",
        icon: "ri-more-line",
        align: "end",
        className: "dd-x",
        triggerClassName: "dd-btn",
        items,
        onSelect: (it) => selected.push("menu:" + it.id),
      })
    );
    const trigger = view.container.querySelector(".wu-dropdown-trigger");
    await fireKeyDown(trigger, "ArrowDown");
    const menu = view.container.querySelector('[role="menu"]');
    const menuItems = menu.querySelectorAll('[role="menuitem"]');
    assert.equal(document.activeElement, menuItems[0]);

    await fireKeyDown(menu, "ArrowDown");
    assert.equal(document.activeElement, menuItems[2]);
    await fireKeyDown(menu, "c");
    assert.equal(document.activeElement, menuItems[0]);
    await fireKeyDown(menu, "End");
    assert.equal(document.activeElement, menuItems[2]);
    await fireKeyDown(menu, "Home");
    assert.equal(document.activeElement, menuItems[0]);
    await fireEvent(menuItems[2], "mouseover");
    await fireKeyDown(menu, "Enter");
    assert.deepEqual(selected, ["menu:delete"]);
    assert.equal(document.activeElement, trigger);
    await view.unmount();
    teardownDom();
  });

  it("DropdownMenu closes on Escape, Tab, toggle click, and outside click", async () => {
    setupDom();
    const view = await mountComponent(
      React.createElement(DropdownMenu, {
        items: [{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }],
      })
    );
    const trigger = view.container.querySelector(".wu-dropdown-trigger");

    await fireKeyDown(trigger, "ArrowUp");
    await fireKeyDown(view.container.querySelector('[role="menu"]'), "Escape");
    assert.equal(view.container.querySelector('[role="menu"]'), null);
    assert.equal(document.activeElement, trigger);

    await fireClick(trigger);
    assert.ok(view.container.querySelector('[role="menu"]'));
    await fireClick(trigger);
    assert.equal(view.container.querySelector('[role="menu"]'), null);

    await fireClick(trigger);
    await fireKeyDown(view.container.querySelector('[role="menu"]'), "Tab");
    assert.equal(view.container.querySelector('[role="menu"]'), null);

    await fireClick(trigger);
    await fireEvent(window, "mousedown");
    assert.equal(view.container.querySelector('[role="menu"]'), null);
    await view.unmount();
    teardownDom();
  });
});

describe("CommandK, ToastProvider, Accordion & Overlay Focus Traps", () => {
  it("CommandK opens with Ctrl+K/Cmd+K, groups results, highlights matches, and runs actions", async () => {
    setupDom();
    window.localStorage.clear();
    const calls = [];
    const items = [
      { id: "doc-intro", kind: "chapter", title: "Getting Started", crumb: "Docs / Core", excerpt: "Install wrapup and run build", path: "/docs/intro" },
      { id: "doc-tokens", kind: "page", title: "Design Tokens", crumb: "Page", excerpt: "Monochrome CSS tokens", path: "/docs/tokens" },
      { id: "preset-1", kind: "preset", title: "Hello Preset", crumb: "Preset", excerpt: "print(1)", path: "/play" },
    ];
    const actions = [
      { id: "act-theme", title: "Toggle Dark Theme", description: "Switch color theme", shortcut: "T", onSelect: () => calls.push("theme") },
    ];

    const view = await mountComponent(
      React.createElement(CommandK, {
        items,
        actions,
        storageKey: "test-cmdk-recent",
        navigate: (p) => calls.push("nav:" + p),
      })
    );

    await fireKeyDown(window, "k", { ctrlKey: true });
    const dlg = view.container.querySelector('[data-testid="wu-commandk"]');
    assert.ok(dlg);
    const input = dlg.querySelector("input.search-input");

    await fireInput(input, "Theme");
    assert.ok(dlg.querySelectorAll("mark.wu-search-mark").length >= 1);
    await fireKeyDown(input, "Enter");
    assert.deepEqual(calls, ["theme"]);

    // Reopen via Meta+K -> Recent group appears at top
    await fireKeyDown(window, "k", { metaKey: true });
    const dlg2 = view.container.querySelector('[data-testid="wu-commandk"]');
    assert.equal(dlg2.querySelector('[role="group"]').getAttribute("aria-label"), "Recent");

    // Hover item, Tab trap, Escape button, backdrop click
    const opts = dlg2.querySelectorAll('[role="option"]');
    await fireEvent(opts[opts.length - 1], "mouseover");
    await fireKeyDown(dlg2.querySelector(".wu-cmdk-modal"), "Tab");
    await fireClick(dlg2.querySelector(".search-esc-btn"));
    assert.equal(view.container.querySelector('[data-testid="wu-commandk"]'), null);

    // Navigate via click & backdrop close & empty state
    await fireKeyDown(window, "k", { ctrlKey: true });
    const dlg3 = view.container.querySelector('[data-testid="wu-commandk"]');
    const inp3 = dlg3.querySelector("input.search-input");
    await fireInput(inp3, "Getting");
    await fireKeyDown(inp3, "ArrowDown");
    await fireKeyDown(inp3, "ArrowUp");
    await fireKeyDown(inp3, "End");
    await fireKeyDown(inp3, "Home");
    await fireClick(dlg3.querySelector('[role="option"]'));
    assert.ok(calls.includes("nav:/docs/intro"));

    await fireKeyDown(window, "k", { ctrlKey: true });
    await fireInput(view.container.querySelector("input.search-input"), "zzznotfound");
    assert.ok(view.container.querySelector(".search-empty"));
    await fireClick(view.container.querySelector(".search-clear-btn"));
    await fireClick(view.container.querySelector(".wu-cmdk-backdrop"));
    assert.equal(view.container.querySelector('[data-testid="wu-commandk"]'), null);

    await view.unmount();
    teardownDom();
  });

  it("CommandK supports controlled open, custom onSelectItem, and disabled shortcut", async () => {
    setupDom();
    const handled = [];
    let closedCount = 0;
    const view = await mountComponent(
      React.createElement(CommandK, {
        open: true,
        enableShortcut: false,
        onClose: () => { closedCount += 1; },
        onSelectItem: (it) => { handled.push(it.id); return true; },
        items: [{ id: "x1", kind: "chapter", title: "Alpha", path: "/a", fullText: "Full alpha text" }],
        emptyHint: "Try another term.",
      })
    );
    await fireClick(view.container.querySelector('[role="option"]'));
    assert.deepEqual(handled, ["x1"]);
    assert.equal(closedCount, 1);
    await fireKeyDown(window, "Escape");
    assert.equal(closedCount, 2);
    await view.unmount();
    teardownDom();
  });

  it("ToastProvider queues toasts, enforces maxToasts eviction, supports dismiss & clear, and ToastStack renders empty safely", async () => {
    assert.equal(renderSSR(React.createElement(ToastStack, { toasts: [] })), "");
    setupDom();
    let apiRef = null;
    function Consumer() {
      const toast = useToast();
      apiRef = toast;
      return React.createElement("button", { onClick: () => toast.push({ message: "Saved", tone: "success" }) }, "Save");
    }
    const view = await mountComponent(
      React.createElement(ToastProvider, { maxToasts: 2, defaultDurationMs: 0 }, React.createElement(Consumer))
    );
    await fireClick(view.container.querySelector("button"));
    let errId = "";
    await React.act(async () => {
      assert.equal(apiRef.push({}), "");
      errId = apiRef.push({ id: "t-err", message: "Failed", tone: "danger", durationMs: 0 });
      apiRef.push("Queued info");
    });
    assert.equal(view.container.querySelectorAll(".wu-toast").length, 2);
    assert.ok(view.container.querySelector('[role="alert"]'));

    await fireClick(view.container.querySelector('[data-testid="wu-toast-' + errId + '"] .wu-toast-close'));
    assert.equal(view.container.querySelectorAll(".wu-toast").length, 1);
    await React.act(async () => {
      apiRef.clear();
    });
    assert.equal(view.container.querySelector('[data-testid="wu-toast-stack"]'), null);

    let bareApi = null;
    function Bare() { bareApi = useToast(); return React.createElement("span", null, "ok"); }
    const bareView = await mountComponent(React.createElement(Bare));
    assert.equal(bareApi.push("x"), "");
    bareApi.dismiss("x");
    bareApi.clear();
    await bareView.unmount();
    await view.unmount();
    teardownDom();
  });

  it("Accordion supports WAI-ARIA ArrowDown/ArrowUp/Home/End keyboard navigation and region linkage", async () => {
    setupDom();
    const view = await mountComponent(
      React.createElement(Accordion, {
        items: [
          { id: "a", title: "First", body: "One" },
          { id: "b", title: "Second", body: "Two" },
          { id: "c", title: "Third", body: "Three" },
        ],
      })
    );
    const triggers = view.container.querySelectorAll(".accordion-trigger");
    const regions = view.container.querySelectorAll('[role="region"]');
    assert.equal(triggers[0].getAttribute("aria-controls"), regions[0].id);
    assert.equal(regions[0].getAttribute("aria-labelledby"), triggers[0].id);

    triggers[0].focus();
    await fireKeyDown(triggers[0], "ArrowDown");
    assert.equal(document.activeElement, triggers[1]);
    await fireKeyDown(triggers[1], "End");
    assert.equal(document.activeElement, triggers[2]);
    await fireKeyDown(triggers[2], "Home");
    assert.equal(document.activeElement, triggers[0]);
    await fireKeyDown(triggers[0], "ArrowUp");
    assert.equal(document.activeElement, triggers[2]);
    await view.unmount();
    teardownDom();
  });

  it("BottomSheet and SearchModal trap Tab focus inside their dialogs", async () => {
    setupDom();
    const sheetView = await mountComponent(
      React.createElement(
        BottomSheet,
        { open: true, title: "Sheet", onClose: () => {} },
        React.createElement("button", { id: "sh-btn" }, "Inside")
      )
    );
    const panel = sheetView.container.querySelector(".wu-sheet-panel");
    const closeBtn = panel.querySelector('button[aria-label="Close"]');
    panel.querySelector("#sh-btn").focus();
    await fireKeyDown(panel, "Tab");
    assert.equal(document.activeElement, closeBtn);
    await sheetView.unmount();

    const searchView = await mountComponent(
      React.createElement(SearchModal, {
        open: true,
        onClose: () => {},
        items: [{ id: "1", kind: "page", title: "Home", path: "/" }],
      })
    );
    const smodal = searchView.container.querySelector(".search-modal");
    const smInput = smodal.querySelector("input.search-input");
    const smFocusables = getFocusableElements(smodal);
    smFocusables[smFocusables.length - 1].focus();
    await fireKeyDown(smodal, "Tab");
    assert.equal(document.activeElement, smInput);
    await searchView.unmount();
    teardownDom();
  });
});
