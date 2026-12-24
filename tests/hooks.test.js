import test from "node:test";
import assert from "node:assert/strict";
import { installFoundry, tick } from "./fixtures/foundry-fakes.js";
import { m1Config, m1Profile } from "./fixtures/data.js";

const world = installFoundry();
await import("../scripts/main.js");
const { openEditor } = await import("../scripts/foundry/editor.js");

const place = (flags = m1Config()) => {
  const token = world.makeToken(world.makeDoc({ flags }));
  world.tokens.push(token);
  return token;
};

test("every hook the module needs is registered once", () => {
  const counts = Object.fromEntries(Object.entries(world.hooks).map(([k, v]) => [k, v.length]));
  assert.deepEqual(counts, {
    drawToken: 1, refreshToken: 1, destroyToken: 1, updateToken: 1,
    canvasTearDown: 1, renderTokenHUD: 1, closeTokenHUD: 1
  });
});

test("draw adds layers once; refresh follows the document", async () => {
  const token = place();
  world.call("drawToken", token);
  world.call("drawToken", token);
  await tick();
  assert.deepEqual(world.layerNames(token), ["pta-layer:frame"]);
  token.document.rotation = 45;
  token.document.hidden = true;
  world.call("refreshToken", token);
  assert.equal(token.children[0].angle, 45);
  assert.equal(token.children[0].alpha, 0.4);
});

test("a change to our flag redraws; other changes do not", async () => {
  const token = place();
  token.document.stored = m1Config({ appearanceProfiles: [m1Profile({ overlay: "o.webp" })] });
  world.call("updateToken", token.document, { x: 5 });
  await tick();
  assert.deepEqual(world.layerNames(token), []);
  world.call("updateToken", token.document, { flags: { "prismatic-token-atelier": {} } });
  await tick();
  assert.deepEqual(world.layerNames(token), ["pta-layer:overlay", "pta-layer:frame"]);
});

test("destroy removes layers and closes the Editor, but not for a drag preview", async () => {
  const token = place();
  world.call("drawToken", token);
  await openEditor(token.document);
  await tick();
  const app = world.apps.at(-1);
  world.call("destroyToken", world.makeToken(token.document, { isPreview: true }));
  assert.ok(!app.closed);
  world.call("destroyToken", token);
  assert.ok(app.closed);
  assert.deepEqual(world.layerNames(token), []);
});

test("scene teardown closes every Editor", async () => {
  await openEditor(place().document);
  await openEditor(place().document);
  await tick();
  world.call("canvasTearDown");
  assert.ok(world.apps.every((app) => app.closed));
});
