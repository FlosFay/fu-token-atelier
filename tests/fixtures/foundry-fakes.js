/**
 * Hand-written stand-ins for the parts of Foundry and the DOM that PTA touches.
 * They encode our understanding of Foundry, not Foundry itself.
 */
class FakeElement {
  constructor(tag = "div", attrs = {}) {
    this.tag = tag;
    this.attrs = attrs;
    this.children = [];
    this.parent = null;
    this.listeners = {};
    this.dataset = {};
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith("data-")) this.dataset[k.slice(5)] = v;
    this.className = attrs.class ?? "";
    this.value = attrs.value ?? "";
    this.checked = false;
    this.textContent = "";
  }
  /** Flat parse of opening tags: enough for querySelector on our own templates. */
  set innerHTML(html) {
    this.children = [];
    for (const [, tag, raw] of html.matchAll(/<([a-z]+)([^>]*)>/g)) {
      const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      this.append(new FakeElement(tag, attrs));
    }
  }
  append(child) { child.parent = this; this.children.push(child); }
  replaceChildren(...next) { this.children = []; next.forEach((c) => this.append(c)); }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); }
  dispatch(type) {
    const event = { preventDefault() {}, stopPropagation() {} };
    for (const fn of this.listeners[type] ?? []) fn(event);
  }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  matches(selector) {
    const attr = selector.match(/^\[([\w-]+)=([\w-]+)\]$/);
    if (attr) return (this.attrs[attr[1]] ?? "") === attr[2];
    const classes = selector.split(".").filter(Boolean);
    return classes.every((c) => this.className.split(" ").includes(c));
  }
  querySelectorAll(selector) { return this.all().filter((c) => c.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
}

export const element = (tag, attrs) => new FakeElement(tag, attrs);
export const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

export function installFoundry() {
  const state = { hooks: {}, notes: [], apps: [], pickers: [], loaded: [], tokens: [] };
  globalThis.document = { createElement: (tag) => element(tag) };
  globalThis.Hooks = { on: (name, fn) => (state.hooks[name] ??= []).push(fn) };
  state.call = (name, ...args) => (state.hooks[name] ?? []).forEach((fn) => fn(...args));
  const note = (level) => (message) => state.notes.push([level, message]);
  globalThis.ui = { notifications: { info: note("info"), warn: note("warn"), error: note("error") } };
  globalThis.game = { user: { isGM: true }, i18n: { localize: (key) => key } };

  class ApplicationV2 {
    constructor(options = {}) {
      this.options = { ...options, actions: new.target.DEFAULT_OPTIONS.actions };
      this.element = element("form");
      this.closed = false;
    }
    async render() {
      this.closed = false;
      if (!state.apps.includes(this)) state.apps.push(this);
      this._replaceHTML(await this._renderHTML(), this.element);
      return this;
    }
    async close() { this.closed = true; this._onClose({}); }
    _onClose() {}
    async click(selector) {
      const target = this.element.querySelector(selector);
      await this.options.actions[target.dataset.action].call(this, {}, target);
    }
    field(name) { return this.element.querySelector(`[name=${name}]`); }
  }
  class FilePicker {
    constructor(options) { this.options = options; state.pickers.push(this); }
    render() {}
  }
  globalThis.foundry = { applications: { api: { ApplicationV2 }, apps: { FilePicker: { implementation: FilePicker } } } };

  globalThis.canvas = { grid: { size: 100 }, tokens: { placeables: state.tokens } };
  globalThis.PIXI = {
    Assets: { load: async (path) => { state.loaded.push(path); return path; } },
    Sprite: class {
      constructor() { this.position = { set() {} }; this.anchor = { set() {} }; }
      destroy() { this.destroyed = true; }
    }
  };

  let count = 0;
  state.makeDoc = ({ isOwner = true, flags } = {}) => {
    count += 1;
    const doc = {
      uuid: `Scene.s.Token.t${count}`, name: `Token ${count}`, isOwner, width: 1, height: 1, rotation: 0,
      hidden: false, stored: structuredClone(flags), writes: 0,
      getFlag: () => structuredClone(doc.stored),
      // Assumption (gate V2): the saved object replaces arrays whole.
      async setFlag(scope, key, value) {
        doc.writes += 1;
        doc.stored = structuredClone(value);
        state.call("updateToken", doc, { flags: { [scope]: { [key]: value } } });
      }
    };
    return doc;
  };
  state.makeToken = (doc, { isPreview = false } = {}) => {
    const token = {
      document: doc, isPreview, w: 100, h: 100, destroyed: false, children: [],
      addChildAt(child, i) { this.children.splice(i, 0, child); },
      removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
    };
    return token;
  };
  state.layerNames = (token) => token.children.map((c) => c.name).filter(Boolean);
  return state;
}
