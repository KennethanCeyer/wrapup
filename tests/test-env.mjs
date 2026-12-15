import { Window } from "happy-dom";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Bootstrap a single HappyDOM Window BEFORE importing react-dom/client so React 19 caches valid DOM prototypes.
const sharedWindow = new Window({
  url: "http://localhost/",
  width: 1280,
  height: 800,
  settings: {
    disableJavaScriptFileLoading: true,
    disableCSSFileLoading: true,
    disableIframePageLoading: true,
    navigation: {
      disableMainFrameNavigation: true,
      disableChildFrameNavigation: true,
    },
  },
});

globalThis.window = sharedWindow;
globalThis.document = sharedWindow.document;
globalThis.HTMLElement = sharedWindow.HTMLElement;
globalThis.Element = sharedWindow.Element;
globalThis.Node = sharedWindow.Node;
globalThis.Event = sharedWindow.Event;
globalThis.InputEvent = sharedWindow.InputEvent;
globalThis.CustomEvent = sharedWindow.CustomEvent;
globalThis.KeyboardEvent = sharedWindow.KeyboardEvent;
globalThis.MouseEvent = sharedWindow.MouseEvent;
globalThis.MutationObserver = sharedWindow.MutationObserver;
Object.defineProperty(globalThis, "navigator", {
  value: sharedWindow.navigator,
  configurable: true,
  writable: true,
});

const ReactMod = await import("react");
const React = ReactMod.default || ReactMod;
const { act } = ReactMod;
const { createRoot } = await import("react-dom/client");
const { renderToString } = await import("react-dom/server");

export function setupDom(options = {}) {
  sharedWindow.document.body.innerHTML = "";
  sharedWindow.document.body.style.overflow = "";
  sharedWindow.document.documentElement.removeAttribute("data-theme");
  try { sharedWindow.localStorage.clear(); } catch {}
  Object.defineProperty(sharedWindow, "scrollY", { value: 0, configurable: true, writable: true });
  Object.defineProperty(sharedWindow, "innerWidth", { value: options.width || 1280, configurable: true, writable: true });
  Object.defineProperty(sharedWindow, "innerHeight", { value: options.height || 800, configurable: true, writable: true });
  sharedWindow.scrollTo = () => {};
  sharedWindow.matchMedia = options.matchMedia || ((query) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
  return sharedWindow;
}

export function teardownDom() {
  sharedWindow.document.body.innerHTML = "";
  sharedWindow.document.body.style.overflow = "";
}

export async function mountComponent(element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  let root;
  await act(async () => {
    root = createRoot(container);
    root.render(element);
  });
  return {
    container,
    root,
    async rerender(nextElement) {
      await act(async () => {
        root.render(nextElement);
      });
    },
    async unmount() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

export async function fireClick(el) {
  await act(async () => {
    el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  });
}

export async function fireInput(el, value) {
  await act(async () => {
    const proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

export async function fireKeyDown(target, key, opts = {}) {
  await act(async () => {
    target.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...opts }));
  });
}

export async function fireEvent(target, type, init = {}) {
  await act(async () => {
    const Evt = type.startsWith("mouse") || type.startsWith("pointer") ? window.MouseEvent : window.Event;
    target.dispatchEvent(new Evt(type, { bubbles: true, cancelable: true, ...init }));
  });
}

export async function waitMs(ms) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

export function renderSSR(element) {
  return renderToString(element);
}

export { React, act };
