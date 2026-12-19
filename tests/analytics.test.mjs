import test from "node:test";
import assert from "node:assert/strict";
import { setupDom, teardownDom, mountComponent, fireClick, waitMs, React } from "./test-env.mjs";
import {
  resolveSiteId,
  resolveContentGroup,
  sanitizeSlug,
  normalizeEngine,
  sanitizeCapability,
  extractErrorLineNumber,
  sanitizeErrorSignature,
  classifyRunError,
  trackEvent,
  trackPageView,
  trackCodeRun,
  CodeBlock,
} from "../dist/index.js";

test("analytics helpers: resolveSiteId, resolveContentGroup, sanitizeSlug, normalizeEngine, sanitizeCapability", () => {
  const prevWin = globalThis.window;
  delete globalThis.window;
  try {
    assert.equal(resolveSiteId("up.data"), "up.data");
    assert.equal(resolveSiteId(""), "up");
  } finally {
    if (prevWin !== undefined) globalThis.window = prevWin;
  }

  assert.equal(resolveContentGroup("/"), "home");
  assert.equal(resolveContentGroup("/blog"), "blog_index");
  assert.equal(resolveContentGroup("/blog/hello"), "blog_article");
  assert.equal(resolveContentGroup("/docs/getting-started"), "docs");
  assert.equal(resolveContentGroup("/reference"), "reference");
  assert.equal(resolveContentGroup("/benchmarks"), "benchmarks");
  assert.equal(resolveContentGroup("/playground"), "playground");
  assert.equal(resolveContentGroup("/storyboard/code-block"), "storyboard");
  assert.equal(resolveContentGroup("/examples/fft"), "examples");
  assert.equal(resolveContentGroup("/guides/intro"), "guides");
  assert.equal(resolveContentGroup("/install"), "downloads");
  assert.equal(resolveContentGroup("/unknown-route"), "other");

  assert.equal(sanitizeSlug("  Hello World!! "), "hello_world");
  assert.equal(sanitizeSlug(""), "unknown");
  assert.equal(sanitizeSlug("a".repeat(80), 12), "aaaaaaaaaaaa");

  assert.equal(normalizeEngine(""), "unknown");
  assert.equal(normalizeEngine("upx VM (compat)"), "upx_vm_compat");
  assert.equal(normalizeEngine("local fallback"), "browser_fallback");
  assert.equal(normalizeEngine("upx VM"), "upx_vm");
  assert.equal(normalizeEngine("uptrans wasm"), "wasm_vm");
  assert.equal(normalizeEngine("up.data Engine"), "up.data_engine");

  assert.equal(sanitizeCapability("import:fs"), "import:fs");
  assert.equal(sanitizeCapability("fs.read"), "fs.read");
  assert.equal(sanitizeCapability("alice@corp.com"), "");
  assert.equal(sanitizeCapability(""), "");
});

test("analytics helpers: extractErrorLineNumber", () => {
  assert.equal(extractErrorLineNumber("err", 7), 7);
  assert.equal(extractErrorLineNumber("--> main.up:12:4"), 12);
  assert.equal(extractErrorLineNumber("script.up:9:1 syntax error"), 9);
  assert.equal(extractErrorLineNumber("failed at line 18 near token"), 18);
  assert.equal(extractErrorLineNumber("generic error"), 0);
  assert.equal(extractErrorLineNumber(""), 0);
});

test("analytics helpers: sanitizeErrorSignature strips PII, secrets, paths, URLs, IPs, literals, and caps length", () => {
  const cases = [
    ["", "unknown_error"],
    ["   \n  \n  ", "unknown_error"],
    ["assertEq failed: secret_a != secret_b", "assertEq failed"],
    ["assertion failed: user_token mismatch", "assertion failed"],
    ["E_CAST: cannot cast 'alice@corp.com' to int", "E_CAST: cannot cast <str> to int"],
    ["Failed calling https://internal.corp/api?key=xyz", "Failed calling <url>"],
    ["Dial 10.20.30.40:5432 refused", "Dial <ip> refused"],
    ["Read /Users/alice/secrets.env failed", "Read <path> failed"],
    ["Auth Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig rejected", "Auth Bearer <redacted> rejected"],
    ["Key sk-live-1234567890abcdef invalid", "Key <redacted> invalid"],
    ["ReferenceError: myPrivateSecret is not defined", "ReferenceError: <ident> is not defined"],
    ["TypeError: Cannot read properties of undefined (reading 'secretKey')", "TypeError: Cannot read properties of undefined (reading <prop>)"],
    ["SyntaxError: Unexpected token '}' at main.up:14:2", "SyntaxError: Unexpected token at main.up:<line>"],
    ["E_SANDBOX: capability 'import:fs' is blocked", "E_SANDBOX: capability 'import:fs' is blocked"],
    ["Expected 'int' but got 'hello world'", "Expected 'int' but got <str>"],
    ["Hash deadbeefcafebabe12345678 mismatch 42", "Hash <redacted> mismatch <num>"],
  ];

  for (const [raw, expected] of cases) {
    const out = sanitizeErrorSignature(raw);
    assert.ok(out.length <= 96);
    assert.equal(out, expected);
  }

  const veryLong = "E_RUNTIME: " + "word ".repeat(40);
  assert.ok(sanitizeErrorSignature(veryLong).length <= 96);
});

test("analytics helpers: classifyRunError maps error codes & categories accurately", () => {
  assert.equal(classifyRunError("E_SANDBOX: blocked", "import:fs").category, "sandbox_blocked");
  assert.equal(classifyRunError("capability blocked by SandboxPolicy", "").category, "sandbox_blocked");
  assert.equal(classifyRunError("Execution timed out (2500 ms)", "").category, "timeout");
  assert.equal(classifyRunError("Exceeded step limit (200000 iterations)", "").category, "step_limit");
  assert.equal(classifyRunError("Output exceeded 64 KB buffer limit", "").category, "resource_limit");
  assert.equal(classifyRunError("assertEq failed: 1 != 2", "").category, "assertion");
  assert.equal(classifyRunError("SyntaxError: Unexpected token", "").category, "syntax");
  assert.equal(classifyRunError("ReferenceError: foo is not defined", "").category, "undefined_symbol");
  assert.equal(classifyRunError("TypeError: x is not callable", "").category, "type_error");
  assert.equal(classifyRunError("RangeError: max call stack", "").category, "bounds");
  assert.equal(classifyRunError("Failed to fetch /api/run", "").category, "network_api");
  assert.equal(classifyRunError("list index out of bounds", "").category, "bounds");
  assert.equal(classifyRunError("parse error: expected ')'", "").category, "syntax");
  assert.equal(classifyRunError("unknown function foo", "").category, "undefined_symbol");
  assert.equal(classifyRunError("cannot cast value to float", "").category, "type_error");
  assert.equal(classifyRunError("something unexpected happened", "").category, "runtime");
});

test("analytics helpers: trackEvent, trackPageView, trackCodeRun emit privacy-safe GA4 events and skip localhost", () => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  try {
    // 1. No window -> safe no-op
    delete globalThis.window;
    trackEvent("test_noop", {});
    trackPageView("/docs", { title: "Docs" });
    trackCodeRun(null);

    // 2. Localhost -> skipped
    const localEvents = [];
    globalThis.window = {
      location: { hostname: "localhost", pathname: "/playground", origin: "http://localhost:3000" },
      gtag: (...args) => localEvents.push(args),
    };
    trackEvent("code_run", { run_site: "up" });
    assert.equal(localEvents.length, 0);

    // 3. Production host -> emits sanitized page_view, code_run, and code_run_error
    const prodEvents = [];
    globalThis.document = { title: "Playground | data.uplang.dev" };
    globalThis.window = {
      location: {
        hostname: "data.uplang.dev",
        pathname: "/playground",
        search: "?token=supersecret",
        origin: "https://data.uplang.dev",
      },
      gtag: (cmd, name, params) => prodEvents.push({ cmd, name, params }),
    };

    assert.equal(resolveSiteId(""), "up.data");
    trackPageView("/playground", { title: "Playground" });
    assert.equal(prodEvents.length, 1);
    assert.equal(prodEvents[0].name, "page_view");
    assert.equal(prodEvents[0].params.run_site, "up.data");
    assert.equal(prodEvents[0].params.page_location, "https://data.uplang.dev/playground");

    trackCodeRun({
      surface: "playground",
      preset: "joins",
      modified: false,
      code: "print('hi')\nprint('ok')",
      ok: true,
      engine: "upx VM",
      elapsedMs: 12.4,
      fallbackReason: "stale_vm_compat",
    });
    assert.equal(prodEvents.length, 2);
    assert.equal(prodEvents[1].name, "code_run");
    assert.equal(prodEvents[1].params.run_status, "ok");
    assert.equal(prodEvents[1].params.run_fallback, "stale_vm_compat");
    assert.equal(prodEvents[1].params.run_code_lines, 2);

    trackCodeRun({
      surface: "code_block",
      preset: "secret_test",
      modified: true,
      codeLines: 5,
      ok: false,
      engine: "browser fallback",
      elapsedMs: 3.1,
      error: "E_SANDBOX: capability 'import:fs' is blocked at main.up:4:1",
      blockedCapability: "import:fs",
    });
    assert.equal(prodEvents.length, 4);
    assert.equal(prodEvents[2].name, "code_run");
    assert.equal(prodEvents[3].name, "code_run_error");
    assert.equal(prodEvents[3].params.error_category, "sandbox_blocked");
    assert.equal(prodEvents[3].params.error_code, "E_SANDBOX");
    assert.equal(prodEvents[3].params.error_capability, "import:fs");
    assert.equal(prodEvents[3].params.error_line, 4);
    assert.ok(!JSON.stringify(prodEvents).includes("supersecret"));

    // 4. Custom non-mapped hostname & throwing gtag -> handled safely
    globalThis.window = {
      location: { hostname: "custom.uplang.dev", pathname: "/docs", origin: "https://custom.uplang.dev" },
      gtag: () => { throw new Error("blocked"); },
    };
    assert.equal(resolveSiteId(""), "custom");
    trackEvent("x", {});
    trackPageView("/docs", {});
  } finally {
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

test("CodeBlock emits data-ga attributes and triggers privacy-safe code_run_error on failure", async () => {
  setupDom();
  const events = [];
  if (globalThis.window.happyDOM && typeof globalThis.window.happyDOM.setURL === "function") {
    globalThis.window.happyDOM.setURL("https://wrapup.uplang.dev/docs/code-block");
  }
  globalThis.window.gtag = (cmd, name, params) => events.push({ cmd, name, params });

  const view = await mountComponent(
    React.createElement(CodeBlock, {
      title: "fail.up",
      lang: "up",
      code: 'func main() { print("alice@secret.com") }',
      runnable: true,
      gaSite: "wrapup",
      gaSurface: "code_block",
      onExecute: async () => {
        throw new Error("E_CAST: cannot cast 'alice@secret.com' to int");
      },
    })
  );

  try {
    const runBtn = view.container.querySelector(".code-run-btn");
    assert.ok(runBtn);
    assert.equal(runBtn.getAttribute("data-ga-event"), "code_run");
    assert.equal(runBtn.getAttribute("data-ga-site"), "wrapup");
    assert.equal(runBtn.getAttribute("data-ga-surface"), "code_block");

    fireClick(runBtn);
    await waitMs(30);

    assert.equal(events.length, 2);
    assert.equal(events[0].name, "code_run");
    assert.equal(events[1].name, "code_run_error");
    assert.equal(events[1].params.error_code, "E_CAST");
    assert.ok(!JSON.stringify(events).includes("alice@secret.com"));
  } finally {
    await view.unmount();
    delete globalThis.window.gtag;
    if (globalThis.window.happyDOM && typeof globalThis.window.happyDOM.setURL === "function") {
      globalThis.window.happyDOM.setURL("http://localhost/");
    }
    teardownDom();
  }
});
