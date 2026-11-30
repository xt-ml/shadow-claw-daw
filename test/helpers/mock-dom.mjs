/**
 * Lightweight zero-dependency DOM & ShadowRoot mock for testing Web Components
 * in Node.js (`node:test`) without jsdom.
 */

function toCamelCase(str) {
  return String(str).replace(/-([a-z0-9])/gi, (_, ch) => ch.toUpperCase());
}

function toKebabCase(str) {
  return String(str)
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

function decodeHtmlAttr(val) {
  return String(val)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function createCanvasContextMock() {
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    globalAlpha: 1,
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() {},
    fill() {},
    fillText() {},
    measureText(text) {
      return { width: String(text || "").length * 6 };
    },
    save() {},
    restore() {},
    scale() {},
    translate() {},
    setLineDash() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
  };
}

/**
 * Create a lightweight mock HTMLElement / SVGElement / Dialog / Canvas / Input.
 */
export function createMockElement(
  tagName = "div",
  attrs = {},
  textContent = "",
) {
  const listeners = new Map();
  const attrMap = new Map();
  const classSet = new Set();
  const styleObj = {
    setProperty(k, v) {
      this[k] = v;
    },
    removeProperty(k) {
      delete this[k];
    },
  };

  for (const [k, v] of Object.entries(attrs || {})) {
    const key = k.toLowerCase();
    attrMap.set(key, v === true ? "" : String(v));
    if (key === "class") {
      for (const cls of String(v).split(/\s+/).filter(Boolean)) {
        classSet.add(cls);
      }
    }
  }

  const dataset = new Proxy(
    {},
    {
      get(_t, prop) {
        if (typeof prop !== "string") return undefined;
        return attrMap.get(`data-${toKebabCase(prop)}`);
      },
      set(_t, prop, val) {
        if (typeof prop === "string") {
          attrMap.set(`data-${toKebabCase(prop)}`, String(val));
        }
        return true;
      },
      deleteProperty(_t, prop) {
        if (typeof prop === "string") {
          attrMap.delete(`data-${toKebabCase(prop)}`);
        }
        return true;
      },
      ownKeys() {
        const keys = [];
        for (const k of attrMap.keys()) {
          if (k.startsWith("data-")) keys.push(toCamelCase(k.slice(5)));
        }
        return keys;
      },
      getOwnPropertyDescriptor(_t, prop) {
        if (
          typeof prop === "string" &&
          attrMap.has(`data-${toKebabCase(prop)}`)
        ) {
          return {
            enumerable: true,
            configurable: true,
            value: attrMap.get(`data-${toKebabCase(prop)}`),
          };
        }
        return undefined;
      },
    },
  );

  const classList = {
    add(...names) {
      for (const n of names) if (n) classSet.add(n);
      attrMap.set("class", [...classSet].join(" "));
    },
    remove(...names) {
      for (const n of names) classSet.delete(n);
      attrMap.set("class", [...classSet].join(" "));
    },
    toggle(name, force) {
      const has = classSet.has(name);
      const next = force !== undefined ? Boolean(force) : !has;
      if (next) classSet.add(name);
      else classSet.delete(name);
      attrMap.set("class", [...classSet].join(" "));
      return next;
    },
    contains(name) {
      return classSet.has(name);
    },
    toString() {
      return [...classSet].join(" ");
    },
  };

  let _innerHTML = textContent;
  let _children = [];

  const el = {
    nodeType: 1,
    tagName: String(tagName || "div").toUpperCase(),
    id: attrMap.get("id") || "",
    value: attrMap.get("value") ?? "",
    min: attrMap.get("min") ?? "",
    max: attrMap.get("max") ?? "",
    step: attrMap.get("step") ?? "",
    type: attrMap.get("type") ?? "",
    name: attrMap.get("name") ?? "",
    checked: attrMap.has("checked"),
    disabled: attrMap.has("disabled"),
    hidden: attrMap.has("hidden"),
    open: attrMap.has("open"),
    returnValue: "",
    title: attrMap.get("title") || "",
    width: Number(attrMap.get("width")) || 300,
    height: Number(attrMap.get("height")) || 150,
    clientWidth: 600,
    clientHeight: 300,
    scrollWidth: 600,
    scrollHeight: 300,
    scrollTop: 0,
    scrollLeft: 0,
    textContent,
    innerText: textContent,
    dataset,
    classList,
    style: styleObj,
    parentElement: null,
    parentNode: null,
    files: [],
    options: [],
    selectedIndex: 0,
    get className() {
      return [...classSet].join(" ");
    },
    set className(val) {
      classSet.clear();
      for (const cls of String(val || "")
        .split(/\s+/)
        .filter(Boolean)) {
        classSet.add(cls);
      }
      attrMap.set("class", [...classSet].join(" "));
    },
    get innerHTML() {
      return _innerHTML;
    },
    set innerHTML(html) {
      _innerHTML = String(html ?? "");
      _children = parseHtmlElements(_innerHTML, el);
    },
    get children() {
      return _children;
    },
    getAttribute(k) {
      const key = String(k).toLowerCase();
      if (key === "id") return el.id || null;
      if (key === "class")
        return classSet.size ? [...classSet].join(" ") : null;
      return attrMap.has(key) ? attrMap.get(key) : null;
    },
    setAttribute(k, v) {
      const key = String(k).toLowerCase();
      const val = String(v);
      attrMap.set(key, val);
      if (key === "id") el.id = val;
      else if (key === "class") el.className = val;
      else if (key === "value") el.value = val;
      else if (key === "disabled") el.disabled = true;
      else if (key === "hidden") el.hidden = true;
      else if (key === "open") el.open = true;
      else if (key === "title") el.title = val;
    },
    removeAttribute(k) {
      const key = String(k).toLowerCase();
      attrMap.delete(key);
      if (key === "disabled") el.disabled = false;
      else if (key === "hidden") el.hidden = false;
      else if (key === "open") el.open = false;
    },
    hasAttribute(k) {
      return attrMap.has(String(k).toLowerCase());
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const eventObj =
        typeof evt === "string"
          ? {
              type: evt,
              target: el,
              currentTarget: el,
              preventDefault() {},
              stopPropagation() {},
            }
          : evt;
      if (!eventObj.target) {
        try {
          Object.defineProperty(eventObj, "target", {
            value: el,
            configurable: true,
          });
        } catch (_) {}
      }
      if (!eventObj.currentTarget) {
        try {
          Object.defineProperty(eventObj, "currentTarget", {
            value: el,
            configurable: true,
          });
        } catch (_) {}
      }
      const arr = [...(listeners.get(eventObj.type) || [])];
      for (const fn of arr) {
        fn.call(el, eventObj);
      }
      return true;
    },
    trigger(type, extra = {}) {
      const eventObj = {
        type,
        target: el,
        currentTarget: el,
        preventDefault() {},
        stopPropagation() {},
        ...extra,
      };
      return el.dispatchEvent(eventObj);
    },
    click() {
      return el.trigger("click");
    },
    focus() {},
    blur() {},
    select() {},
    scrollIntoView() {},
    setPointerCapture() {},
    releasePointerCapture() {},
    hasPointerCapture() {
      return true;
    },
    showModal() {
      el.open = true;
    },
    close(ret) {
      el.open = false;
      if (ret !== undefined) el.returnValue = String(ret);
      el.trigger("close");
    },
    getBoundingClientRect() {
      return {
        left: 0,
        top: 0,
        right: 600,
        bottom: 300,
        width: 600,
        height: 300,
        x: 0,
        y: 0,
      };
    },
    getContext() {
      return createCanvasContextMock();
    },
    matches(selector) {
      return matchesSelector(el, selector);
    },
    closest(selector) {
      let cur = el;
      while (cur) {
        if (matchesSelector(cur, selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(selector) {
      return queryAllIn(_children, selector)[0] || null;
    },
    querySelectorAll(selector) {
      return queryAllIn(_children, selector);
    },
    getElementById(id) {
      return _children.find((c) => c.id === id) || null;
    },
    appendChild(child) {
      if (child) {
        child.parentElement = el;
        child.parentNode = el;
        _children.push(child);
      }
      return child;
    },
    removeChild(child) {
      const idx = _children.indexOf(child);
      if (idx >= 0) _children.splice(idx, 1);
      return child;
    },
    remove() {
      if (el.parentElement) el.parentElement.removeChild(el);
    },
    _listeners: listeners,
  };

  return el;
}

function matchesSimpleSelector(el, sel) {
  sel = sel.trim();
  if (!sel || sel === "*") return true;

  // Handle attribute selectors [attr], [attr="val"]
  const attrRegex = /\[([^\]=]+)(?:=["']?([^"'\]]*)["']?)?\]/g;
  let m;
  while ((m = attrRegex.exec(sel)) !== null) {
    const [, attrName, attrVal] = m;
    if (attrVal === undefined) {
      if (!el.hasAttribute(attrName)) return false;
    } else if (el.getAttribute(attrName) !== attrVal) {
      return false;
    }
  }
  const stripped = sel.replace(attrRegex, "");

  // Handle #id
  const idMatch = stripped.match(/#([a-zA-Z0-9_-]+)/);
  if (idMatch && el.id !== idMatch[1]) return false;

  // Handle .class1.class2
  const classMatches = [...stripped.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
  for (const cm of classMatches) {
    if (!el.classList.contains(cm[1])) return false;
  }

  // Handle tag prefix
  const tagMatch = stripped.match(/^([a-zA-Z][a-zA-Z0-9-]*)/);
  if (tagMatch && el.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) {
    return false;
  }
  return true;
}

function matchesSelector(el, selector) {
  if (!selector) return false;
  const parts = String(selector).split(",");
  for (const part of parts) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    // Match last token against el (lightweight descendant check)
    if (matchesSimpleSelector(el, tokens[tokens.length - 1])) {
      return true;
    }
  }
  return false;
}

function queryAllIn(elements, selector) {
  return elements.filter((el) => matchesSelector(el, selector));
}

function parseHtmlElements(html, parent) {
  const results = [];
  if (!html) return results;
  // Strip <style>...</style> and <script>...</script> so CSS rules aren't parsed as tags
  const cleaned = String(html)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");

  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)(\s+[^>]*)?\/?>/g;
  let m;
  while ((m = tagRe.exec(cleaned)) !== null) {
    const [, tagName, rawAttrs = ""] = m;
    const attrs = {};
    const attrRe =
      /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let am;
    while ((am = attrRe.exec(rawAttrs)) !== null) {
      const [, name, dq, sq, bare] = am;
      const val = dq ?? sq ?? bare;
      attrs[name] = val !== undefined ? decodeHtmlAttr(val) : true;
    }
    const el = createMockElement(tagName, attrs);
    el.parentElement = parent || null;
    el.parentNode = parent || null;
    results.push(el);
  }
  return results;
}

/**
 * Create a lightweight ShadowRoot mock that parses `innerHTML` into interactive
 * mock elements and supports `getElementById`, `querySelector`, `querySelectorAll`,
 * `addEventListener`, `dispatchEvent`, and `elementFromPoint`.
 */
export function createMockShadowRoot() {
  let _innerHTML = "";
  let _elements = [];
  const listeners = new Map();

  const root = {
    get innerHTML() {
      return _innerHTML;
    },
    set innerHTML(html) {
      _innerHTML = String(html ?? "");
      _elements = parseHtmlElements(_innerHTML, null);
    },
    get children() {
      return _elements;
    },
    getElementById(id) {
      return _elements.find((el) => el.id === id) || null;
    },
    querySelector(selector) {
      return queryAllIn(_elements, selector)[0] || null;
    },
    querySelectorAll(selector) {
      return queryAllIn(_elements, selector);
    },
    elementFromPoint() {
      return _elements[0] || null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
    dispatchEvent(evt) {
      const arr = [...(listeners.get(evt.type) || [])];
      for (const fn of arr) fn.call(root, evt);
      return true;
    },
    trigger(type, extra = {}) {
      return root.dispatchEvent({
        type,
        target: extra.target || _elements[0] || null,
        currentTarget: root,
        preventDefault() {},
        stopPropagation() {},
        ...extra,
      });
    },
    _elements() {
      return _elements;
    },
  };

  return root;
}

/**
 * Attach a fresh mock ShadowRoot and standard element methods to a Web Component
 * instance for Node unit testing.
 */
export function mountMockComponent(instance) {
  const shadowRoot = createMockShadowRoot();
  const hostListeners = new Map();
  const hostAttrs = new Map();

  instance.shadowRoot = shadowRoot;
  if (!instance.addEventListener) {
    instance.addEventListener = (type, fn) => {
      if (!hostListeners.has(type)) hostListeners.set(type, []);
      hostListeners.get(type).push(fn);
    };
  }
  if (!instance.removeEventListener) {
    instance.removeEventListener = (type, fn) => {
      const arr = hostListeners.get(type);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    };
  }
  if (!instance.dispatchEvent) {
    instance.dispatchEvent = (evt) => {
      const arr = [...(hostListeners.get(evt.type) || [])];
      for (const fn of arr) fn.call(instance, evt);
      return true;
    };
  }
  if (!instance.getAttribute) {
    instance.getAttribute = (k) => (hostAttrs.has(k) ? hostAttrs.get(k) : null);
  }
  if (!instance.setAttribute) {
    instance.setAttribute = (k, v) => hostAttrs.set(k, String(v));
  }
  if (!instance.removeAttribute) {
    instance.removeAttribute = (k) => hostAttrs.delete(k);
  }
  if (!instance.hasAttribute) {
    instance.hasAttribute = (k) => hostAttrs.has(k);
  }
  if (instance.isConnected === undefined) {
    instance.isConnected = true;
  }

  return { shadowRoot, hostListeners, hostAttrs };
}
