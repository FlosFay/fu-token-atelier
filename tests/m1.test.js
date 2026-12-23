import test from "node:test";
import assert from "node:assert/strict";
import { applyEdit, readAppearance } from "../scripts/appearance/token-appearance.js";
import { loadConfig } from "../scripts/storage/config.js";
import { createLayerRenderer } from "../scripts/foundry/layers.js";

const input = { frame: "a/frame.webp", overlay: "", opacity: "0.5" };
const GM = { isGM: true };
const OWNER = { isOwner: true };
const granted = () => applyEdit(loadConfig(undefined), { ...input, permission: "OWNER_ALLOWED" }, GM);

test("owner needs an explicit GM grant", () => {
  assert.throws(() => applyEdit(loadConfig(undefined), input, OWNER), /Denied/);
  assert.equal(applyEdit(loadConfig(granted()), input, OWNER).permission, "OWNER_ALLOWED");
});

test("non-owner is denied even with a grant; owner cannot change the grant", () => {
  assert.throws(() => applyEdit(loadConfig(granted()), input, {}), /Denied/);
  assert.equal(applyEdit(loadConfig(granted()), { ...input, permission: "GM_ONLY" }, OWNER).permission, "OWNER_ALLOWED");
});

test("revoking takes effect at save time", () => {
  const revoked = applyEdit(loadConfig(granted()), { ...input, permission: "GM_ONLY" }, GM);
  assert.throws(() => applyEdit(loadConfig(revoked), input, OWNER), /Denied/);
});

test("saved data round-trips, rejects non-images and keeps unreadable data", () => {
  const saved = granted();
  assert.deepEqual(readAppearance(loadConfig(saved).config), { frame: "a/frame.webp", overlay: null, opacity: 0.5 });
  assert.equal(applyEdit(loadConfig(saved), input, GM).appearanceProfiles.length, 1);
  assert.equal(readAppearance(applyEdit(loadConfig(saved), { frame: "", overlay: "" }, GM)), null);
  assert.throws(() => applyEdit(loadConfig(saved), { frame: "x.webm" }, GM), /NotImage/);
  assert.throws(() => applyEdit(loadConfig({ schemaVersion: 99 }), input, GM), /Unreadable/);
});

const fakeToken = (look) => ({
  look, w: 100, h: 200, destroyed: false, children: [{ name: "bars" }],
  document: { rotation: 30, hidden: false },
  addChildAt(c, i) { this.children.splice(i, 0, c); },
  removeChild(c) { this.children.splice(this.children.indexOf(c), 1); }
});
const sprite = () => ({ position: { set(x, y) { this.x = x; this.y = y; } }, anchor: { set() {} }, destroy() { this.destroyed = true; } });
const renderer = (loadTexture = async (p) => p) => createLayerRenderer({
  readAppearance: (doc) => doc.look, loadTexture, makeSprite: sprite, gridSize: () => 100
});
const names = (token) => token.children.map((c) => c.name);
const token = (look) => {
  const t = fakeToken();
  t.document.look = look;
  t.bars = t.children[0];
  t.children.unshift({ name: "art" });
  return t;
};
const both = { frame: "f.png", overlay: "o.png", opacity: 0.5 };

test("layers sit above earlier children and under bars, follow the document, and never duplicate", async () => {
  const r = renderer();
  const t = token(both);
  await Promise.all([r.render(t), r.render(t)]);
  await r.render(t);
  assert.deepEqual(names(t), ["art", "pta-layer:overlay", "pta-layer:frame", "bars"]);
  const layer = t.children[1];
  assert.deepEqual([layer.width, layer.height, layer.angle, layer.alpha], [100, 200, 30, 0.5]);
  t.document.hidden = true;
  r.sync(t);
  assert.equal(layer.alpha, 0.2);
  r.clear(t);
  assert.deepEqual(names(t), ["art", "bars"]);
});

test("a late load is dropped after clear or destroy; a bad file skips only its layer", async () => {
  let release;
  const slow = renderer(() => new Promise((done) => { release = done; }));
  const t = token({ frame: "f.png", opacity: 1 });
  const pending = slow.render(t);
  slow.clear(t);
  release("tex");
  await pending;
  assert.deepEqual(names(t), ["art", "bars"]);

  const partial = renderer(async (p) => { if (p === "f.png") throw new Error("404"); return p; });
  const u = token(both);
  await partial.render(u);
  assert.deepEqual(names(u), ["art", "pta-layer:overlay", "bars"]);
});

test("tokens keep independent layers", async () => {
  const r = renderer();
  const a = token(both), b = token(null);
  await r.render(a);
  await r.render(b);
  assert.deepEqual(names(b), ["art", "bars"]);
  assert.equal(a.children.length, 4);
});
