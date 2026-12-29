import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  setupDom,
  teardownDom,
  renderSSR,
  mountComponent,
  fireClick,
  fireKeyDown,
  waitMs,
  React,
} from "./test-env.mjs";
import { BenchmarkChart, CodeBlock } from "../dist/index.js";

describe("CodeBlock verified output & Run / Re-run / Reset / Clear lifecycle", () => {
  it("renders pre-verified output pane with verifiedLabel and inline Run button, transitions to live output with Re-run & Reset", async () => {
    setupDom();
    let runs = 0;
    const onActionCalls = [];
    const view = await mountComponent(
      React.createElement(CodeBlock, {
        title: "hello.up",
        lang: "up",
        code: 'func main() { print("ok") }',
        output: "ok\n",
        verifiedLabel: "verified with up 0.5.15",
        runnable: true,
        actionLabel: "Playground",
        onAction: (src) => onActionCalls.push(src),
        onExecute: async () => {
          runs += 1;
          return {
            ok: true,
            output: `live run #${runs}\n`,
            engine: "upx VM",
            elapsedMs: 3,
          };
        },
      })
    );

    // Default state: pre-verified output pane
    const verifiedPane = view.container.querySelector(".code-output-verified");
    assert.ok(verifiedPane, "Expected .code-output-verified pane");
    assert.match(verifiedPane.textContent, /verified with up 0\.5\.15/);
    assert.match(verifiedPane.querySelector(".code-output-pre").textContent, /^ok\n$/);
    assert.equal(view.container.querySelector(".code-output-live"), null);

    // Click inline Run inside verified output bar
    const inlineRun = verifiedPane.querySelector(".code-run-inline-btn");
    assert.ok(inlineRun);
    await fireClick(inlineRun);
    await waitMs(10);

    // Live output pane appears with Re-run and Reset buttons
    const livePane = view.container.querySelector(".code-output-live");
    assert.ok(livePane, "Expected .code-output-live pane after Run");
    assert.match(livePane.textContent, /upx VM \| 3 ms/);
    assert.match(livePane.querySelector(".code-output-pre").textContent, /live run #1/);
    assert.match(view.container.querySelector(".code-run-btn").textContent, /Re-run/);

    // Click Re-run inside live output bar
    const rerunBtn = livePane.querySelector(".code-rerun-btn");
    assert.ok(rerunBtn);
    await fireClick(rerunBtn);
    await waitMs(10);
    assert.match(view.container.querySelector(".code-output-pre").textContent, /live run #2/);

    // Click Playground action in live bar
    const actionBtns = livePane.querySelectorAll(".code-action-btn");
    await fireClick(actionBtns[1]);
    assert.equal(onActionCalls.length, 1);

    // Click Reset -> restores verified output pane
    const resetBtn = livePane.querySelector(".code-reset-btn");
    assert.match(resetBtn.textContent, /Reset/);
    await fireClick(resetBtn);
    assert.equal(view.container.querySelector(".code-output-live"), null);
    assert.ok(view.container.querySelector(".code-output-verified"));

    await view.unmount();
    teardownDom();
  });

  it("shows Clear (not Reset) when no pre-verified output exists, handles error results and rejected promises, and resets on code change", async () => {
    setupDom();
    let mode = "fail-obj";
    const onExecute = async () => {
      if (mode === "fail-obj") {
        return { ok: false, output: "partial", error: "type mismatch", engine: "up", elapsedMs: 4 };
      }
      throw new Error("worker crashed");
    };

    const view = await mountComponent(
      React.createElement(CodeBlock, {
        title: "check.up",
        lang: "up",
        code: "let a = 1",
        runnable: true,
        onExecute,
      })
    );
    assert.equal(view.container.querySelector(".code-output-verified"), null);

    await fireClick(view.container.querySelector(".code-run-btn"));
    await waitMs(10);
    assert.match(view.container.querySelector(".pg-error").textContent, /type mismatch/);
    const clearBtn = view.container.querySelector(".code-reset-btn");
    assert.match(clearBtn.textContent, /Clear/);
    await fireClick(clearBtn);
    assert.equal(view.container.querySelector(".code-output-live"), null);

    mode = "throw";
    await fireClick(view.container.querySelector(".code-run-btn"));
    await waitMs(10);
    assert.match(view.container.querySelector(".pg-error").textContent, /worker crashed/);

    // Re-rendering with changed code clears live output
    await view.rerender(
      React.createElement(CodeBlock, {
        title: "check.up",
        lang: "up",
        code: "let a = 2",
        runnable: true,
        onExecute,
      })
    );
    assert.equal(view.container.querySelector(".code-output-live"), null);

    await view.unmount();
    teardownDom();
  });

  it("renders default verifiedLabel ('verified with up') when output is provided without verifiedLabel", () => {
    const html = renderSSR(
      React.createElement(CodeBlock, {
        code: "print(1)",
        lang: "up",
        output: "1\n",
      })
    );
    assert.match(html, /code-output-verified/);
    assert.match(html, /verified with up/);
    assert.equal(html.includes("code-run-inline-btn"), false);
  });
});

describe("BenchmarkChart canonical flat monochrome horizontal bar component", () => {
  const sampleSuites = [
    {
      id: "binary_trees",
      group: "Compute",
      label: "binary_trees",
      title: "binary_trees (Depth 16)",
      sourceUrl: "https://github.com/KennethanCeyer/up/tree/main/benchmarks/binary_trees",
      unitTime: "ms",
      unitMem: "MB",
      note: "Lexical scope deallocation without GC pauses.",
      rows: [
        { lang: "Rust", time: 298.6, mem: 10.1, highlight: false },
        { lang: "up (LLVM -O3)", time: 192.3, mem: 10.5, highlight: true },
        { lang: "C++", time: 235.6, mem: 9.5, highlight: false },
      ],
    },
    {
      id: "throughput",
      group: "IO",
      label: "HTTP Throughput",
      title: "Requests per Second",
      unitTime: "req/s",
      higherIsBetter: true,
      noMem: true,
      note: "Higher is better.",
      rows: [
        { label: "Node", value: 40000, highlight: false },
        { label: "up", value: 120000, highlight: true },
      ],
    },
    {
      id: "custom_metrics",
      group: "IO",
      label: "Custom Metrics",
      title: "Multi-metric Suite",
      metrics: [
        { id: "p50", label: "p50 (ms)", unit: "ms", field: "p50", decimals: 2 },
        { id: "p99", label: "p99 (ms)", unit: "ms", field: "p99", decimals: 2 },
      ],
      rows: [
        { label: "up", p50: 1.25, p99: 3.5, highlight: true },
        { label: "peer", p50: 2.5, p99: 7.0, highlight: false, ratio: "2.0x slower" },
      ],
    },
  ];

  const sampleEnv = {
    cpu: "Intel Xeon 8 vCPU",
    ram: "32 GiB RAM",
    os: "Ubuntu 24.04",
    compiler: "up 0.5.15 -O3",
    rules: ["Isolated runner", "Page cache dropped"],
  };

  it("returns empty string for empty or missing suites", () => {
    assert.equal(renderSSR(React.createElement(BenchmarkChart, { suites: [] })), "");
    assert.equal(renderSSR(React.createElement(BenchmarkChart, {})), "");
  });

  it("sorts ascending for lower-is-better, toggles Time vs Peak RSS, expands hardware provenance, and supports keyboard tablist navigation", async () => {
    setupDom();
    const view = await mountComponent(
      React.createElement(BenchmarkChart, {
        suites: sampleSuites,
        env: sampleEnv,
        showScopeFilter: true,
        className: "bc-extra",
      })
    );

    // Ascending order: up (192.3) -> C++ (235.6) -> Rust (298.6)
    let langs = [...view.container.querySelectorAll(".chart-lang")].map((el) => el.textContent);
    assert.deepEqual(langs, ["up (LLVM -O3)", "C++", "Rust"]);
    const firstRow = view.container.querySelector(".chart-row");
    assert.ok(firstRow.classList.contains("is-highlight"));
    const vals = [...view.container.querySelectorAll(".chart-val")].map((el) => el.textContent);
    assert.match(vals[0], /192\.3 ms/);
    assert.match(vals[1], /235\.6 ms \(1\.2x\)/);
    assert.match(vals[2], /298\.6 ms \(1\.6x\)/);

    // View Source link rendered with security attributes
    const srcLink = view.container.querySelector(".chart-src-btn");
    assert.ok(srcLink);
    assert.equal(srcLink.getAttribute("target"), "_blank");
    assert.equal(srcLink.getAttribute("rel"), "noopener noreferrer");

    // Toggle metric to Peak RSS (MB) -> C++ (9.5) first, Rust (10.1), up (10.5)
    const memBtn = [...view.container.querySelectorAll('[aria-label="Metric toggle"] button')][1];
    await fireClick(memBtn);
    langs = [...view.container.querySelectorAll(".chart-lang")].map((el) => el.textContent);
    assert.deepEqual(langs, ["C++", "Rust", "up (LLVM -O3)"]);
    assert.match(view.container.querySelector(".chart-unit").textContent, /Lower is better \(MB\)/);

    // Expand hardware provenance caveats
    const envBtn = view.container.querySelector(".chart-env-btn");
    assert.equal(envBtn.getAttribute("aria-expanded"), "false");
    assert.equal(view.container.querySelector(".chart-env-details"), null);
    await fireClick(envBtn);
    assert.equal(envBtn.getAttribute("aria-expanded"), "true");
    const envDetails = view.container.querySelector(".chart-env-details");
    assert.ok(envDetails);
    assert.match(envDetails.textContent, /Intel Xeon 8 vCPU \/ 32 GiB RAM \/ Ubuntu 24\.04/);
    assert.match(envDetails.textContent, /up 0\.5\.15 -O3/);
    assert.match(envDetails.textContent, /Page cache dropped/);

    // Keyboard navigation on workload tablist: ArrowRight -> throughput (higherIsBetter descending)
    const suiteTabs = view.container.querySelectorAll('[aria-label="Benchmark suites"] [role="tab"]');
    suiteTabs[0].focus();
    await fireKeyDown(suiteTabs[0], "ArrowRight");
    assert.match(view.container.querySelector(".chart-heading").textContent, /Requests per Second/);
    assert.match(view.container.querySelector(".chart-unit").textContent, /Higher is better \(req\/s\)/);
    langs = [...view.container.querySelectorAll(".chart-lang")].map((el) => el.textContent);
    assert.deepEqual(langs, ["up", "Node"]);
    // noMem hides metric toggle
    assert.equal(view.container.querySelector('[aria-label="Metric toggle"]'), null);

    // ArrowRight -> custom_metrics with custom p50 / p99 metrics & explicit ratio badge
    await fireKeyDown(suiteTabs[1], "ArrowRight");
    const metricBtns = view.container.querySelectorAll('[aria-label="Metric toggle"] button');
    assert.equal(metricBtns.length, 2);
    await fireClick(metricBtns[1]);
    assert.match(view.container.querySelectorAll(".chart-val")[1].textContent, /7\.00 ms \(2\.0x slower\)/);

    // Scope filter: click IO tab, then All, then click a workload tab directly
    const scopeTabs = view.container.querySelectorAll('[aria-label="Benchmark scope"] [role="tab"]');
    assert.equal(scopeTabs.length, 3); // All, Compute, IO
    await fireClick(scopeTabs[2]); // IO
    assert.equal(view.container.querySelectorAll('[aria-label="Benchmark suites"] [role="tab"]').length, 2);
    await fireClick(scopeTabs[0]); // All
    const allTabs = view.container.querySelectorAll('[aria-label="Benchmark suites"] [role="tab"]');
    assert.equal(allTabs.length, 3);
    await fireClick(allTabs[0]);
    assert.match(view.container.querySelector(".chart-heading").textContent, /binary_trees/);

    await view.unmount();
    teardownDom();
  });

  it("supports compact mode, sortDirection='none', and hash synchronization", async () => {
    setupDom();
    window.location.hash = "#throughput";
    const view = await mountComponent(
      React.createElement(BenchmarkChart, {
        suites: sampleSuites,
        compact: true,
        syncHash: true,
        sortDirection: "none",
      })
    );
    // Synced from initial hash to throughput
    assert.match(view.container.querySelector(".chart-heading").textContent, /Requests per Second/);
    // sortDirection="none" preserves input order (Node before up)
    const langs = [...view.container.querySelectorAll(".chart-lang")].map((el) => el.textContent);
    assert.deepEqual(langs, ["Node", "up"]);
    // compact hides ratio badge
    assert.equal(view.container.querySelectorAll(".chart-val")[0].textContent.includes("x)"), false);

    // hashchange switches active suite
    window.location.hash = "#binary_trees";
    window.dispatchEvent(new window.Event("hashchange"));
    await waitMs(10);
    assert.match(view.container.querySelector(".chart-heading").textContent, /binary_trees/);

    await view.unmount();
    teardownDom();
  });
});
