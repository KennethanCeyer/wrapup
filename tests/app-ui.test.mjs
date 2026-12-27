import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  React,
  setupDom,
  teardownDom,
  mountComponent,
  fireClick,
  fireInput,
  fireKeyDown,
  fireEvent,
  waitMs,
  renderSSR,
} from "./test-env.mjs";

const wrapup = await import("../dist/index.js");
const {
  BottomSheet,
  SegmentedControl,
  StatusBadge,
  StepSlider,
  StepLevelBars,
  AlertCard,
  LiveActivityFold,
  LiveRunIndicator,
  BottomNav,
  EmptyState,
  Toast,
  ActionButton,
  FileChip,
  SiteHeader,
  SearchModal,
  renderInline,
  formatDuration,
  formatErrorMessage,
  DEFAULT_ERROR_MESSAGES,
} = wrapup;

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("App & Mobile UI Utilities (duration & errorFormat)", () => {
  it("formatDuration handles negative, non-finite, seconds, minutes, and hours", () => {
    assert.equal(formatDuration(-5), "0s");
    assert.equal(formatDuration(NaN), "0s");
    assert.equal(formatDuration(0), "0s");
    assert.equal(formatDuration(42.9), "42s");
    assert.equal(formatDuration(65), "1m 05s");
    assert.equal(formatDuration(135), "2m 15s");
    assert.equal(formatDuration(3665), "1h 01m");
    assert.equal(formatDuration(7800), "2h 10m");
  });

  it("formatErrorMessage unwraps nested JSON/HTTP errors and supports custom messages", () => {
    const sig = formatErrorMessage('{"error":{"code":400,"message":"Function call is missing a thought_signature"}}');
    assert.equal(sig.summary, DEFAULT_ERROR_MESSAGES.invalidRequest);
    assert.equal(sig.code, 400);
    assert.match(sig.detail, /thought_signature/);

    const auth = formatErrorMessage('{"code":403,"message":"vault unlock required"}');
    assert.equal(auth.summary, DEFAULT_ERROR_MESSAGES.authRequired);
    assert.equal(auth.code, 403);

    const rate = formatErrorMessage('{"error":{"code":429,"message":"quota exceeded"}}');
    assert.equal(rate.summary, DEFAULT_ERROR_MESSAGES.rateLimited);

    const cancel = formatErrorMessage("Request aborted by user");
    assert.equal(cancel.summary, DEFAULT_ERROR_MESSAGES.cancelled);

    const net = formatErrorMessage("fetch failed (ECONNRESET)");
    assert.equal(net.summary, DEFAULT_ERROR_MESSAGES.network);

    const empty = formatErrorMessage("model returned without generating a text response");
    assert.equal(empty.summary, DEFAULT_ERROR_MESSAGES.emptyResponse);

    const plain = formatErrorMessage("Short custom error");
    assert.equal(plain.summary, "Short custom error");
    assert.equal(plain.detail, null);

    const longCoded = formatErrorMessage(
      JSON.stringify({ code: 502, message: "x".repeat(120) })
    );
    assert.equal(longCoded.summary, `${DEFAULT_ERROR_MESSAGES.generic} (502)`);

    const longUncoded = formatErrorMessage("y".repeat(120));
    assert.equal(longUncoded.summary, DEFAULT_ERROR_MESSAGES.generic);

    const malformed = formatErrorMessage("{not valid json");
    assert.equal(malformed.summary, DEFAULT_ERROR_MESSAGES.generic);

    const nestedObj = formatErrorMessage('{"foo":"bar"}');
    assert.equal(nestedObj.summary, DEFAULT_ERROR_MESSAGES.generic);

    const nullErr = formatErrorMessage(null);
    assert.equal(nullErr.summary, DEFAULT_ERROR_MESSAGES.generic);

    const localized = formatErrorMessage("network timeout", {
      messages: { network: "Custom network failure" },
      maxInlineLength: 40,
    });
    assert.equal(localized.summary, "Custom network failure");
  });
});

describe("App & Mobile UI Components", () => {
  beforeEach(() => setupDom());
  afterEach(() => teardownDom());

  it("BottomSheet opens, closes via close button, backdrop click, and Escape key", async () => {
    let closed = 0;
    const onClose = () => { closed += 1; };

    const hidden = await mountComponent(React.createElement(BottomSheet, { open: false, onClose, title: "Hidden" }));
    assert.equal(hidden.container.innerHTML, "");
    await hidden.unmount();

    const m = await mountComponent(
      React.createElement(
        BottomSheet,
        {
          open: true,
          onClose,
          title: "Settings",
          closeLabel: "Close sheet",
          maxWidth: 480,
          className: "custom-bd",
          panelClassName: "custom-panel",
          headerActions: React.createElement("span", null, "Extra"),
          footer: React.createElement("button", { type: "button" }, "Save"),
        },
        React.createElement("p", null, "Sheet body")
      )
    );

    const dialog = m.container.querySelector('[role="dialog"]');
    assert.ok(dialog);
    assert.ok(dialog.getAttribute("aria-labelledby"));
    assert.equal(m.container.querySelector(".wu-sheet-panel").style.maxWidth, "480px");

    // Clicking inside panel does not close
    await fireClick(m.container.querySelector(".wu-sheet-panel"));
    assert.equal(closed, 0);

    // Close button
    await fireClick(m.container.querySelector('[aria-label="Close sheet"]'));
    assert.equal(closed, 1);

    // Backdrop click
    await fireClick(dialog);
    assert.equal(closed, 2);

    // Escape key
    await fireKeyDown(window, "Escape");
    assert.equal(closed, 3);

    // Non-Escape key ignored
    await fireKeyDown(window, "Enter");
    assert.equal(closed, 3);

    // Rerender without title / string maxWidth / ariaLabel
    await m.rerender(
      React.createElement(BottomSheet, { open: true, maxWidth: "90vw", ariaLabel: "Custom Dialog" }, "Content")
    );
    assert.equal(m.container.querySelector('[role="dialog"]').getAttribute("aria-label"), "Custom Dialog");
    await m.unmount();
  });

  it("SegmentedControl supports string & object options, disabled items, feedback, and keyboard nav", async () => {
    const empty = await mountComponent(React.createElement(SegmentedControl, { options: [] }));
    assert.equal(empty.container.innerHTML, "");
    await empty.unmount();

    const picked = [];
    const tapped = [];
    const m = await mountComponent(
      React.createElement(SegmentedControl, {
        options: [
          "system",
          { value: "light", label: "Light", icon: "ri-sun-line" },
          { value: "dark", label: "Dark" },
          { value: "locked", label: "Locked", disabled: true },
        ],
        value: "system",
        size: "sm",
        fullWidth: false,
        className: "extra-seg",
        ariaLabel: "Theme mode",
        onTapFeedback: (v) => tapped.push(v),
        onChange: (v) => picked.push(v),
      })
    );

    const buttons = m.container.querySelectorAll("button");
    assert.equal(buttons.length, 4);
    assert.equal(buttons[0].getAttribute("aria-pressed"), "true");
    assert.equal(buttons[3].disabled, true);

    await fireClick(buttons[1]);
    assert.deepEqual(picked, ["light"]);
    assert.deepEqual(tapped, ["light"]);

    // Clicking disabled option does nothing
    await fireClick(buttons[3]);
    assert.deepEqual(picked, ["light"]);

    // Keyboard navigation
    await fireKeyDown(buttons[0], "ArrowRight");
    await fireKeyDown(buttons[1], "ArrowLeft");
    await fireKeyDown(buttons[2], "Home");
    await fireKeyDown(buttons[0], "End");
    assert.deepEqual(picked, ["light", "light", "system", "system"]); // End hits disabled item so skipped
    await m.unmount();
  });

  it("StatusBadge renders dot-only, pill, pulse, icon, mono, and fallback tones", async () => {
    const m = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(StatusBadge, { tone: "running", dot: true, ariaLabel: "Agent running", testId: "sb-dot" }),
        React.createElement(StatusBadge, { tone: "online", dot: true, pulse: false, className: "c-dot" }),
        React.createElement(StatusBadge, { tone: "completed", label: "Unlocked", dot: true, icon: "ri-check-line", mono: true, className: "c-pill" }),
        React.createElement(StatusBadge, { tone: "unknown-tone", label: "Fallback", ariaLabel: "Status fallback" })
      )
    );

    const dot = m.container.querySelector('[data-testid="sb-dot"]');
    assert.ok(dot.className.includes("is-pulse"));
    assert.equal(dot.getAttribute("role"), "status");
    assert.ok(m.container.textContent.includes("Unlocked"));
    assert.ok(m.container.querySelector(".wu-status-tag.neutral"));
    await m.unmount();
  });

  it("StepSlider and StepLevelBars handle options, slider drag, Escape close, and signal bars", async () => {
    const empty = await mountComponent(React.createElement(StepSlider, { options: [] }));
    assert.equal(empty.container.innerHTML, "");
    await empty.unmount();

    const events = [];
    const m = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(StepSlider, {
          label: "Thinking effort",
          ariaLabel: "Effort level",
          value: "medium",
          compact: true,
          className: "custom-slider",
          options: [
            "off",
            { id: "low", label: "Low", description: "Fast answers" },
            { id: "medium", label: "Medium", description: "Balanced" },
            "xhigh",
          ],
          onChange: (next) => events.push(["change", next]),
          onStepFeedback: (next) => events.push(["step", next]),
          onDragStart: () => events.push(["dragStart"]),
          onDragEnd: () => events.push(["dragEnd"]),
          onClose: () => events.push(["close"]),
          touchOverlay: React.createElement("div", { className: "touch-overlay" }),
        }),
        React.createElement(StepLevelBars, { value: "medium", options: ["off", "low", "medium", "xhigh"], className: "bars-x" }),
        React.createElement(StepLevelBars, { value: "off", options: ["off", "low"] }),
        React.createElement(StepLevelBars, { value: "low", options: [{ id: "low" }, { id: "high" }], bars: 3 })
      )
    );

    const slider = m.container.querySelector('input[type="range"]');
    assert.equal(slider.getAttribute("aria-valuetext"), "Medium");

    await fireEvent(slider, "pointerdown", { button: 0 });
    await fireInput(slider, "3");
    await fireEvent(slider, "pointerup");
    await fireClick(m.container.querySelector(".wu-step-done"));
    await fireKeyDown(m.container.querySelector(".wu-step-slider"), "Escape");
    await fireKeyDown(m.container.querySelector(".wu-step-slider"), "Enter");

    assert.ok(events.some((e) => e[0] === "dragStart"));
    assert.ok(events.some((e) => e[0] === "dragEnd"));
    assert.ok(events.some((e) => e[0] === "step" && e[1] === "xhigh"));
    assert.ok(events.some((e) => e[0] === "change" && e[1] === "xhigh"));
    assert.equal(events.filter((e) => e[0] === "close").length, 2);

    // Single-option slider renders without track
    await m.rerender(React.createElement(StepSlider, { value: "auto", options: ["auto"] }));
    assert.equal(m.container.querySelector('input[type="range"]'), null);
    await m.unmount();
  });

  it("AlertCard formats rawError, toggles details, and invokes retry", async () => {
    let retries = 0;
    const m = await mountComponent(
      React.createElement(AlertCard, {
        rawError: '{"error":{"code":429,"message":"quota limit reached for model"}}',
        errorMessages: { rateLimited: "Rate limit hit." },
        onRetry: () => { retries += 1; },
        className: "custom-alert",
      })
    );

    assert.ok(m.container.textContent.includes("Rate limit hit."));
    assert.equal(m.container.querySelector('[data-testid="wu-alert-detail"]'), null);

    await fireClick(m.container.querySelector(".wu-alert-toggle"));
    assert.ok(m.container.querySelector('[data-testid="wu-alert-detail"]').textContent.includes("quota limit"));

    await fireClick(m.container.querySelector(".wu-alert-retry"));
    assert.equal(retries, 1);

    await m.rerender(
      React.createElement(AlertCard, {
        tone: "info",
        summary: "Heads up",
        detail: "Extra context",
        defaultExpanded: true,
        hideLabel: "Collapse",
      })
    );
    assert.ok(m.container.querySelector(".wu-alert-info"));
    assert.ok(m.container.textContent.includes("Collapse"));
    await m.unmount();
  });

  it("LiveRunIndicator and LiveActivityFold display live running/queued states, step details, and copy/open callbacks", async () => {
    const opened = [];
    const copied = [];
    const toggles = [];
    const steps = [
      { id: 1, kind: "thought", text: "Checking build logs", state: "done" },
      { id: 2, kind: "steering", text: "Keep output concise", state: "done" },
      {
        id: 3,
        kind: "tool",
        text: "run_command",
        summary: "npm run build",
        state: "done",
        durationMs: 2400,
        path: "src/index.upx",
        command: "npm run build",
        cwd: "repos/wrapup",
        output: "built ok",
      },
      { id: 4, kind: "tool", text: "check_job", summary: "timeout", state: "failed", timedOut: true },
      { id: 5, kind: "tool", text: "lint", state: "failed", exitCode: 2, output: "lint fail" },
      { id: 6, kind: "tool", text: "deploy", state: "failed" },
      { id: 7, kind: "steering", text: "Wait" },
      { id: 8, kind: "tool", text: "pending_tool", icon: "ri-cpu-line" },
    ];

    const m = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(LiveRunIndicator, { status: "idle" }),
        React.createElement(LiveRunIndicator, { status: "queued", className: "q-cls" }),
        React.createElement(LiveActivityFold, { status: "running", startedAt: new Date(Date.now() - 2000).toISOString(), phase: "Compiling", steps: [] }),
        React.createElement(LiveActivityFold, {
          status: "completed",
          startedAt: "2026-12-16T00:00:00Z",
          completedAt: "2026-12-16T00:01:05Z",
          steps,
          className: "fold-x",
          onOpenPath: (p) => opened.push(p),
          onCopyCommand: (c) => copied.push(c),
          onToggleFeedback: (o) => toggles.push(o),
        })
      )
    );

    assert.ok(m.container.querySelector('[data-testid="live-indicator-queued"]'));
    assert.ok(m.container.querySelector('[data-testid="live-indicator-running"]').textContent.includes("Compiling"));

    // Expand fold
    await fireClick(m.container.querySelector(".wu-activity-toggle"));
    assert.deepEqual(toggles, [true]);
    const body = m.container.querySelector('[data-testid="wu-activity-body"]');
    assert.ok(body);
    assert.ok(m.container.textContent.includes("8 steps"));
    assert.ok(m.container.textContent.includes("3 failed"));
    assert.ok(m.container.textContent.includes("1m 05s"));

    // Scroll event on activity body
    await fireEvent(body, "scroll");

    // Open path chip
    await fireClick(m.container.querySelector(".wu-activity-path"));
    assert.deepEqual(opened, ["src/index.upx"]);

    // Toggle command detail and copy
    const stepToggles = m.container.querySelectorAll(".wu-activity-step-toggle");
    await fireClick(stepToggles[0]);
    assert.ok(m.container.querySelector('[data-testid="activity-detail-3"]').textContent.includes("$ npm run build"));
    await fireClick(m.container.querySelector(".wu-activity-copy"));
    assert.deepEqual(copied, ["npm run build"]);

    // Running fold with steps
    await m.rerender(
      React.createElement(LiveActivityFold, {
        status: "running",
        startedAt: new Date().toISOString(),
        phase: "Testing",
        steps: [{ id: 10, kind: "tool", text: "test_run", command: "npm test" }],
        defaultOpen: true,
      })
    );
    await waitMs(20);
    await m.unmount();
  });

  it("BottomNav renders tabs, active state, badges, disabled tabs, and tap feedback", async () => {
    const empty = await mountComponent(React.createElement(BottomNav, { items: [] }));
    assert.equal(empty.container.innerHTML, "");
    await empty.unmount();

    const changed = [];
    const feedback = [];
    const m = await mountComponent(
      React.createElement(BottomNav, {
        items: [
          { id: "sessions", label: "Sessions", icon: "ri-chat-3-line", activeIcon: "ri-chat-3-fill", badge: 3 },
          { id: "files", label: "Files", icon: "ri-folder-3-line" },
          { id: "locked", label: "Admin", icon: "ri-lock-line", disabled: true },
        ],
        activeId: "sessions",
        className: "custom-nav",
        onChange: (id) => changed.push(id),
        onTapFeedback: (id) => feedback.push(id),
      })
    );

    const tabs = m.container.querySelectorAll(".wu-nav-tab");
    assert.equal(tabs.length, 3);
    assert.equal(tabs[0].getAttribute("aria-current"), "page");
    assert.equal(tabs[0].querySelector(".wu-nav-badge").textContent, "3");

    // Re-tapping active tab does not trigger tap feedback
    await fireClick(tabs[0]);
    assert.deepEqual(feedback, []);
    assert.deepEqual(changed, ["sessions"]);

    // Tapping inactive tab triggers feedback + change
    await fireClick(tabs[1]);
    assert.deepEqual(feedback, ["files"]);
    assert.deepEqual(changed, ["sessions", "files"]);

    // Disabled tab ignored
    await fireClick(tabs[2]);
    assert.deepEqual(changed, ["sessions", "files"]);
    await m.unmount();
  });

  it("EmptyState, Toast, ActionButton, and FileChip render and handle interactions", async () => {
    const log = [];
    const m = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(EmptyState, {
          icon: "ri-folder-add-line",
          title: "No Projects",
          subtitle: "Select a directory to begin.",
          compact: true,
          className: "empty-x",
          action: { label: "Create", icon: "ri-add-line", onClick: () => log.push("create"), testId: "empty-act" },
          starters: [
            { id: "s1", label: "Inspect repo", icon: "ri-search-line", onClick: () => log.push("starter") },
            { id: "s2", label: "Disabled starter", disabled: true },
          ],
        }),
        React.createElement(Toast, {
          message: "Saved file",
          visible: true,
          tone: "danger",
          icon: "ri-check-line",
          actionLabel: "Undo",
          onAction: () => log.push("undo"),
          onDismiss: () => log.push("dismiss"),
          durationMs: 30,
          className: "toast-x",
        }),
        React.createElement(Toast, { message: "Hidden", visible: false }),
        React.createElement(ActionButton, {
          variant: "primary",
          size: "sm",
          active: true,
          icon: "ri-play-line",
          onTapFeedback: () => log.push("btn-tap"),
          onClick: () => log.push("btn-click"),
          className: "btn-x",
          testId: "act-btn",
        }, "Run"),
        React.createElement(ActionButton, { variant: "unknown", loading: true, testId: "load-btn" }, "Loading"),
        React.createElement(FileChip, { path: "media/demo.png", onClick: (p) => log.push(`chip:${p}`), testId: "chip-img" }),
        React.createElement(FileChip, { path: "media/clip.mp4", href: "/files/clip.mp4", className: "chip-x" }),
        React.createElement(FileChip, { path: "media/tone.wav", href: "https://example.com/tone.wav" }),
        React.createElement(FileChip, { path: "docs/guide.md", icon: "ri-book-line" }),
        React.createElement(FileChip, { path: "src/app.upx" }),
        React.createElement(FileChip, { path: "" })
      )
    );

    await fireClick(m.container.querySelector('[data-testid="empty-act"]'));
    await fireClick(m.container.querySelector(".wu-prompt-starters button"));
    await fireClick(m.container.querySelector(".wu-toast-action"));
    await fireClick(m.container.querySelector(".wu-toast-close"));
    await fireClick(m.container.querySelector('[data-testid="act-btn"]'));
    await fireClick(m.container.querySelector('[data-testid="load-btn"]'));
    await fireClick(m.container.querySelector('[data-testid="chip-img"]'));
    await waitMs(45);

    assert.ok(log.includes("create"));
    assert.ok(log.includes("starter"));
    assert.ok(log.includes("undo"));
    assert.ok(log.includes("dismiss"));
    assert.ok(log.includes("btn-tap"));
    assert.ok(log.includes("btn-click"));
    assert.ok(log.includes("chip:media/demo.png"));
    await m.unmount();
  });

  it("closes remaining line and branch gaps across SiteHeader, SearchModal, FileChip, StepSlider, SegmentedControl, and LiveActivityFold", async () => {
    // 1. SiteHeader macOS detection (Cmd K shortcut label)
    Object.defineProperty(globalThis.navigator, "userAgentData", {
      value: { platform: "macOS" },
      configurable: true,
    });
    const hdr = await mountComponent(
      React.createElement(SiteHeader, {
        brand: { name: "mac-app" },
        navItems: [{ label: "Docs", href: "/docs" }],
        route: "/",
        onOpenSearch: () => {},
      })
    );
    assert.ok(hdr.container.textContent.includes("Cmd K"));
    await hdr.unmount();

    // 2. SearchModal mouseenter updates active index
    const modal = await mountComponent(
      React.createElement(SearchModal, {
        open: true,
        onClose: () => {},
        items: [
          { id: "a", kind: "page", title: "Alpha", excerpt: "First item", path: "/a", searchText: "alpha first" },
          { id: "b", kind: "page", title: "Beta", excerpt: "Second item", path: "/b", searchText: "beta second" },
        ],
        navigate: () => {},
      })
    );
    const opts = modal.container.querySelectorAll('[role="option"]');
    assert.equal(opts.length, 2);
    await fireEvent(opts[1], "mouseover", { bubbles: true });
    assert.equal(opts[1].getAttribute("aria-selected"), "true");
    await modal.unmount();

    // 3. FileChip remaining extensions & no-onClick button
    const chips = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(FileChip, { path: "notes.txt" }),
        React.createElement(FileChip, { path: "voice.mp3" }),
        React.createElement(FileChip, { path: "clip.webm" }),
        React.createElement(FileChip, { path: "photo.jpg" }),
        React.createElement(FileChip, { label: "README.md" })
      )
    );
    await fireClick(chips.container.querySelector("button"));
    assert.ok(chips.container.querySelector(".ri-file-text-line"));
    assert.ok(chips.container.querySelector(".ri-volume-up-line"));
    assert.ok(chips.container.querySelector(".ri-film-line"));
    assert.ok(chips.container.querySelector(".ri-image-line"));
    await chips.unmount();

    // 4. StepSlider edge cases (non-primary pointer, object without label, unknown StepLevelBars)
    let dragStarts = 0;
    const sliderWrap = await mountComponent(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(StepSlider, {
          value: "missing",
          options: [{ id: "only-id" }, { id: "two", label: "Two" }],
          onDragStart: () => { dragStarts += 1; },
        }),
        React.createElement(StepLevelBars, { value: "unknown", options: ["low", "high"] }),
        React.createElement(StepLevelBars, { value: "high" })
      )
    );
    const range = sliderWrap.container.querySelector('input[type="range"]');
    await fireEvent(range, "pointerdown", { button: 2 });
    assert.equal(dragStarts, 0);
    await fireInput(range, "1");
    await sliderWrap.unmount();

    // 5. SegmentedControl End/Home on enabled options + wrap-around ArrowLeft + wrap prop
    const segChanges = [];
    const seg = await mountComponent(
      React.createElement(SegmentedControl, {
        options: [{ value: "a" }, { value: "b", label: "B" }, { value: "c", label: "C" }],
        value: "a",
        wrap: true,
        onChange: (v) => segChanges.push(v),
      })
    );
    assert.ok(seg.container.querySelector(".wu-segmented.is-wrap"));
    const segBtns = seg.container.querySelectorAll("button");
    await fireKeyDown(segBtns[0], "ArrowLeft");
    await fireKeyDown(segBtns[0], "End");
    await fireKeyDown(segBtns[2], "Home");
    assert.deepEqual(segChanges, ["c", "c", "a"]);
    await seg.unmount();

    // 6. LiveActivityFold singular step + clipboard fallback + running steering/tool steps
    let clipWritten = "";
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: {
        writeText: async (text) => { clipWritten = text; },
      },
      configurable: true,
    });
    const fold = await mountComponent(
      React.createElement(LiveActivityFold, {
        status: "running",
        startedAt: "not-a-date",
        defaultOpen: true,
        steps: [
          { id: 1, kind: "tool", text: "build", command: "npm run build" },
        ],
      })
    );
    try {
      assert.ok(fold.container.textContent.includes("1 step"));
      assert.ok(fold.container.textContent.includes("Running"));
      await fireClick(fold.container.querySelector(".wu-activity-step-toggle"));
      await fireClick(fold.container.querySelector(".wu-activity-copy"));
      assert.equal(clipWritten, "npm run build");

      await fold.rerender(
        React.createElement(LiveActivityFold, {
          status: "running",
          defaultOpen: true,
          steps: [
            { id: 1, kind: "steering", text: "Steer now", state: "pending" },
            { id: 2, kind: "tool", text: "read", summary: "reading file", state: "running" },
          ],
        })
      );
      assert.ok(fold.container.textContent.includes("Waiting"));
      assert.ok(fold.container.textContent.includes("reading file"));
    } finally {
      await fold.unmount();
    }
  });

  it("all new App & Mobile UI components SSR-render cleanly and pass zero-shadow CSS audit", () => {
    const html = renderSSR(
      React.createElement(
        "div",
        null,
        React.createElement(BottomSheet, { open: true, title: "SSR Sheet" }, "Body"),
        React.createElement(SegmentedControl, { options: ["light", "dark"], value: "light" }),
        React.createElement(StatusBadge, { tone: "online", label: "Online", dot: true }),
        React.createElement(StepSlider, { label: "Level", value: "low", options: ["low", "high"] }),
        React.createElement(StepLevelBars, { value: "high", options: ["low", "high"] }),
        React.createElement(AlertCard, { summary: "Alert", detail: "Trace" }),
        React.createElement(LiveActivityFold, { status: "completed", steps: [{ id: 1, kind: "thought", text: "Done" }] }),
        React.createElement(BottomNav, { items: [{ id: "home", label: "Home", icon: "ri-home-line" }], activeId: "home" }),
        React.createElement(EmptyState, { title: "Empty" }),
        React.createElement(Toast, { message: "Copied" }),
        React.createElement(ActionButton, { variant: "primary" }, "Go"),
        React.createElement(FileChip, { path: "README.md" })
      )
    );
    assert.ok(html.includes("SSR Sheet"));
    assert.ok(html.includes("Online"));
    assert.ok(html.includes("Copied"));
    assert.ok(html.includes("README.md"));

    // Flat monochrome design-style static audit: zero drop shadows
    const stylesCss = fs.readFileSync(path.join(rootDir, "dist", "styles.css"), "utf8");
    const tokensCss = fs.readFileSync(path.join(rootDir, "dist", "tokens.css"), "utf8");
    const siteCss = fs.readFileSync(path.join(rootDir, "website", "src", "styles", "site.css"), "utf8");
    assert.equal(/box-shadow\s*:\s*(?!none\b)/i.test(stylesCss), false, "styles.css must contain zero non-none box-shadow declarations");
    assert.equal(/box-shadow\s*:\s*(?!none\b)/i.test(tokensCss), false, "tokens.css must contain zero non-none box-shadow declarations");
    assert.equal(/box-shadow\s*:\s*(?!none\b)/i.test(siteCss), false, "website site.css must contain zero non-none box-shadow declarations");

    // Version parity guard across package.json, upkg.toml, and website/package.json
    const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    const webPkg = JSON.parse(fs.readFileSync(path.join(rootDir, "website", "package.json"), "utf8"));
    const upkgToml = fs.readFileSync(path.join(rootDir, "upkg.toml"), "utf8");
    assert.ok(upkgToml.includes(`version = "${rootPkg.version}"`), "upkg.toml version must match package.json");
    assert.equal(webPkg.dependencies.wrapup, `file:../wrapup-${rootPkg.version}.tgz`, "website/package.json wrapup tarball must match root package.json version");

    // Mobile responsiveness & Storyboard parity guards
    assert.ok(stylesCss.includes("overflow-x: clip"), "styles.css must guard horizontal overflow with clip");
    assert.ok(stylesCss.includes(".site-header > .docs-mega-panel"), "mobile media query must only hide header-attached DocsMegaPanel, not inline previews");
    const iNavBase = stylesCss.indexOf(".nav-links {");
    const iDocsBase = stylesCss.indexOf(".docs-shell {");
    const iMedia1024 = stylesCss.indexOf("@media (max-width: 1024px)");
    const iMedia768 = stylesCss.indexOf("@media (max-width: 768px)");
    assert.ok(iNavBase >= 0 && iDocsBase >= 0 && iMedia1024 > iDocsBase && iMedia768 > iNavBase && iMedia768 > iDocsBase, "responsive @media queries in layout.css must appear after navigation.css and docs.css base rules");
    assert.ok(siteCss.includes(".sb-stage-frame .docs-mega-panel"), "site.css must define inline DocsMegaPanel preview container");
    assert.ok(siteCss.includes(".sb-mobile-bar"), "site.css must provide collapsible mobile Storyboard catalog picker");
    assert.ok(siteCss.includes("min-width: 0"), "site.css grids must enforce min-width: 0 to prevent mobile overflow");

    const sbData = fs.readFileSync(path.join(rootDir, "website", "src", "data", "storyboard.upx"), "utf8");
    const sbPage = fs.readFileSync(path.join(rootDir, "website", "src", "pages", "StoryboardPage.upx"), "utf8");
    const requiredStoryboardIds = [
      "site-header",
      "docs-mega-panel",
      "site-footer",
      "powered-by-wrapup",
      "attribution-gallery",
      "tabs",
      "theme-switcher",
      "language-switcher",
      "scroll-to-top",
      "docs-layout",
      "search-modal",
      "search-input",
      "header-search",
      "table-of-contents",
      "accordion",
      "code-block",
      "copy-button",
      "callout",
      "checklist",
      "markdown-renderer",
      "image-lightbox",
      "theme-asset",
      "ascii-hero-canvas",
      "animated-roles",
      "showcase-marquee",
      "termrec-player",
      "bottom-sheet",
      "segmented-control",
      "status-badge",
      "step-slider",
      "alert-card",
      "live-activity-fold",
      "bottom-nav",
      "empty-state",
      "toast",
      "action-button",
      "file-chip",
      "utils-suite",
    ];
    for (const id of requiredStoryboardIds) {
      assert.ok(sbData.includes(`id: "${id}"`), `storyboard.upx missing entry: ${id}`);
      if (id !== "utils-suite") {
        assert.ok(sbPage.includes(`item.id === "${id}"`), `StoryboardPage.upx missing live stage: ${id}`);
      }
    }
  });

  it("HTTPS security meta tags & unsafe URL scheme sanitization", () => {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const html = fs.readFileSync(path.join(rootDir, "website", "index.html"), "utf8");
    assert.ok(html.includes("upgrade-insecure-requests"), "index.html must enforce upgrade-insecure-requests");
    assert.ok(html.includes('name="referrer"'), "index.html must declare referrer policy");

    const unsafeInline = renderInline("[bad](javascript:alert(1)) and [ok](https://wrapup.uplang.dev)");
    const renderedInline = renderSSR(React.createElement("div", null, unsafeInline));
    assert.ok(!renderedInline.includes("javascript:"), "inlineMarkdown must block javascript: URLs");
    assert.ok(renderedInline.includes("https://wrapup.uplang.dev"), "inlineMarkdown must keep https: URLs");

    const unsafeChip = renderSSR(React.createElement(FileChip, { path: "evil.js", href: "javascript:alert(1)" }));
    assert.ok(!unsafeChip.includes("javascript:"), "FileChip must block javascript: href");
    assert.ok(unsafeChip.includes("<button"), "FileChip falls back to safe button when href scheme is blocked");

    const safeChip = renderSSR(React.createElement(FileChip, { path: "docs/guide.md", href: "https://wrapup.uplang.dev/docs" }));
    assert.ok(safeChip.includes('href="https://wrapup.uplang.dev/docs"'));
  });

  it("mobile overflow CSS guards cover docs-demo-img, wu-segmented, inline-code, tables/pre, and minmax(0, 1fr) grids", () => {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const stylesDir = path.join(rootDir, "src", "styles");
    const srcCss = fs
      .readdirSync(stylesDir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => fs.readFileSync(path.join(stylesDir, f), "utf8"))
      .join("\n");
    const distCss = fs.readFileSync(path.join(rootDir, "dist", "styles.css"), "utf8");

    for (const [name, css] of [["src/styles/*.css", srcCss], ["dist/styles.css", distCss]]) {
      assert.match(css, /\.docs-demo-img\s*\{[^}]*max-width:\s*100%[^}]*height:\s*auto/s, `${name} must constrain .docs-demo-img`);
      assert.match(css, /\.docs-demo-frame\s*\{[^}]*max-width:\s*100%[^}]*overflow:\s*hidden/s, `${name} must constrain .docs-demo-frame`);
      assert.match(css, /\.wu-segmented\s*\{[^}]*max-width:\s*100%[^}]*overflow-x:\s*auto/s, `${name} must scroll/constrain .wu-segmented`);
      assert.match(css, /\.wu-segmented\.is-wrap\s*\{/, `${name} must support .wu-segmented.is-wrap`);
      assert.match(css, /\.wu-inline-code,\s*\.inline-code\s*\{[^}]*overflow-wrap:\s*anywhere[^}]*word-break:\s*break-word/s, `${name} must wrap long .inline-code`);
      assert.match(css, /@media\s*\(max-width:\s*640px\)/, `${name} must include <=640px segmented mobile breakpoint`);
      assert.match(css, /:where\(\.docs-article,\s*\.markdown-body\)\s+pre\s*\{[^}]*overflow-x:\s*auto/s, `${name} must scroll wide <pre> in docs`);
    }

    // Ensure no bare `grid-template-columns: 1fr` exists in src/styles/*.css (must use minmax(0, 1fr))
    assert.equal(
      /grid-template-columns:\s*1fr\s*;/.test(srcCss),
      false,
      "src/styles/*.css must use minmax(0, 1fr) instead of bare 1fr"
    );
  });
});
