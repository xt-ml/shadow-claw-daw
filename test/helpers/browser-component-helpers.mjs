import { createMockElement } from "./mock-dom.mjs";

export async function withBrowserGlobals(overrides, fn) {
  const saved = new Map();
  const bodyEl = createMockElement("body");
  const docEl = createMockElement("html");
  const docListeners = new Map();
  const winListeners = new Map();
  let rafCounter = 1;
  const rafQueue = new Map();

  const mockDocument = {
    activeElement: null,
    fullscreenElement: null,
    body: bodyEl,
    documentElement: docEl,
    createElement(tag) {
      return createMockElement(tag);
    },
    addEventListener(type, listener) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(listener);
    },
    removeEventListener(type, listener) {
      const arr = docListeners.get(type);
      if (!arr) return;
      const idx = arr.indexOf(listener);
      if (idx >= 0) arr.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const arr = [...(docListeners.get(evt.type) || [])];
      for (const l of arr) l(evt);
      return true;
    },
    exitFullscreen: async () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    elementFromPoint: () => null,
    ...(overrides.document || {}),
  };

  const mockWindow = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, listener) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(listener);
    },
    removeEventListener(type, listener) {
      const arr = winListeners.get(type);
      if (!arr) return;
      const idx = arr.indexOf(listener);
      if (idx >= 0) arr.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const arr = [...(winListeners.get(evt.type) || [])];
      for (const l of arr) l(evt);
      return true;
    },
    matchMedia: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }),
    getComputedStyle: () => ({
      getPropertyValue: () => "",
    }),
    ...(overrides.window || {}),
  };

  const defaults = {
    document: mockDocument,
    window: mockWindow,
    requestAnimationFrame: (cb) => {
      const id = rafCounter++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => {
      rafQueue.delete(id);
    },
    CustomEvent:
      globalThis.CustomEvent ||
      class CustomEvent {
        constructor(type, init = {}) {
          this.type = type;
          this.detail = init.detail;
          this.bubbles = Boolean(init.bubbles);
          this.composed = Boolean(init.composed);
        }
      },
    ...overrides,
  };
  // Keep merged document/window if passed as partial objects
  defaults.document = mockDocument;
  defaults.window = mockWindow;

  for (const [k, v] of Object.entries(defaults)) {
    saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
    Object.defineProperty(globalThis, k, {
      value: v,
      configurable: true,
      writable: true,
    });
  }

  try {
    return await fn({
      document: mockDocument,
      window: mockWindow,
      rafQueue,
      flushRaf: () => {
        const entries = [...rafQueue.entries()];
        rafQueue.clear();
        for (const [, cb] of entries) cb(16);
      },
    });
  } finally {
    for (const [k, desc] of saved.entries()) {
      if (desc) {
        Object.defineProperty(globalThis, k, desc);
      } else {
        delete globalThis[k];
      }
    }
  }
}

export async function withPatched(obj, patches, fn) {
  const saved = new Map();
  for (const [k, v] of Object.entries(patches)) {
    saved.set(k, Object.getOwnPropertyDescriptor(obj, k));
    obj[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, desc] of saved.entries()) {
      if (desc) Object.defineProperty(obj, k, desc);
      else delete obj[k];
    }
  }
}
