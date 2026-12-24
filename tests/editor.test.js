import test from "node:test";
import assert from "node:assert/strict";
import { installFoundry, tick } from "./fixtures/foundry-fakes.js";
import { m1Config, m1Profile, withTransform, TRANSFORM } from "./fixtures/data.js";
import { readAppearance } from "../scripts/appearance/token-appearance.js";
import { loadConfig } from "../scripts/storage/config.js";

const world = installFoundry();
const { openEditor, closeAllEditors } = await import("../scripts/foundry/editor.js");

const open = async (doc) => { await openEditor(doc); await tick(); return world.apps.at(-1); };

test("T1: the Editor shows the same profile the renderer draws", async () => {
  const flags = m1Config({
    appearanceProfiles: [{ id: "old", inherit: "DISABLED" }, m1Profile({ frame: "frames/drawn.webp", opacity: 0.4 })]
  });
  const app = await open(world.makeDoc({ flags }));
  assert.equal(app.field("frame").value, readAppearance(loadConfig(flags).config).frame);
  assert.equal(app.field("opacity").value, 0.4);
});

test("a profile without an inherit mode can be shown and saved", async () => {
  const { inherit, ...bare } = m1Profile();
  const doc = world.makeDoc({ flags: m1Config({ appearanceProfiles: [bare] }) });
  const app = await open(doc);
  app.field("frame").value = "frames/new.webp";
  await app.click("[data-action=save]");
  assert.equal(doc.stored.appearanceProfiles.length, 1);
  assert.equal(doc.stored.appearanceProfiles[0].frame, "frames/new.webp");
});

test("saving keeps unknown fields and nested data", async () => {
  const doc = world.makeDoc({ flags: withTransform() });
  const app = await open(doc);
  await app.click("[data-action=save]");
  const [profile] = doc.stored.appearanceProfiles;
  assert.deepEqual(profile.transform, TRANSFORM);
  assert.equal(profile.futureField, "keep");
});

test("browse writes the chosen path; clear empties both fields; nothing is written before Save", async () => {
  const doc = world.makeDoc({ flags: m1Config() });
  const app = await open(doc);
  await app.click("[data-target=overlay]");
  world.pickers.at(-1).options.callback("overlays/o.webp");
  assert.equal(app.field("overlay").value, "overlays/o.webp");
  await app.click("[data-action=clearImages]");
  assert.equal(app.field("frame").value + app.field("overlay").value, "");
  assert.equal(doc.writes, 0);
});

test("an invalid path is refused and nothing is written", async () => {
  const doc = world.makeDoc({ flags: m1Config() });
  const app = await open(doc);
  app.field("frame").value = "movie.webm";
  await app.click("[data-action=save]");
  assert.equal(doc.writes, 0);
  assert.deepEqual(world.notes.at(-1), ["error", "PTA.Error.NotImage"]);
});

test("a grant revoked while the window is open blocks Save", async () => {
  game.user.isGM = false;
  const doc = world.makeDoc({ flags: m1Config({ permission: "OWNER_ALLOWED" }) });
  const app = await open(doc);
  assert.equal(app.field("allowOwner"), null);
  doc.stored.permission = "GM_ONLY";
  app.field("frame").value = "frames/b.webp";
  await app.click("[data-action=save]");
  assert.equal(doc.writes, 0);
  assert.deepEqual(world.notes.at(-1), ["error", "PTA.Error.Denied"]);
  game.user.isGM = true;
});

test("unauthorized or unreadable tokens do not open a window", async () => {
  const before = world.apps.length;
  game.user.isGM = false;
  await openEditor(world.makeDoc({ flags: m1Config() }));
  game.user.isGM = true;
  await openEditor(world.makeDoc({ flags: { schemaVersion: 99 } }));
  assert.equal(world.apps.length, before);
});

test("one window per token; closing all closes every window", async () => {
  const doc = world.makeDoc({ flags: m1Config() });
  const first = await open(doc);
  const count = world.apps.length;
  await open(doc);
  assert.equal(world.apps.length, count);
  closeAllEditors();
  assert.ok(first.closed);
});
