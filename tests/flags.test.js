import test from "node:test";
import assert from "node:assert/strict";
import { installFoundry } from "./fixtures/foundry-fakes.js";
import { m1Config } from "./fixtures/data.js";

const world = installFoundry();
const { readToken, saveToken } = await import("../scripts/foundry/flags.js");

const input = { frame: "frames/z.webp", overlay: "", opacity: "1", permission: "OWNER_ALLOWED" };
const granted = () => m1Config({ permission: "OWNER_ALLOWED" });

test("who may write", async () => {
  const cases = [
    ["GM, no grant", true, false, m1Config(), true],
    ["owner, no data", false, true, undefined, false],
    ["owner, no grant", false, true, m1Config(), false],
    ["owner, grant", false, true, granted(), true],
    ["non-owner, grant", false, false, granted(), false]
  ];
  for (const [name, isGM, isOwner, flags, allowed] of cases) {
    game.user.isGM = isGM;
    const doc = world.makeDoc({ isOwner, flags });
    if (allowed) await saveToken(doc, input);
    else await assert.rejects(saveToken(doc, input), /Denied/, name);
    assert.equal(doc.writes, allowed ? 1 : 0, name);
  }
});

test("a player's input cannot change the grant", async () => {
  game.user.isGM = false;
  const doc = world.makeDoc({ flags: granted() });
  await saveToken(doc, { ...input, permission: "GM_ONLY" });
  assert.equal(doc.stored.permission, "OWNER_ALLOWED");
  game.user.isGM = true;
});

test("newer or broken data is never overwritten", async () => {
  for (const flags of [{ schemaVersion: 2, keep: true }, "garbage"]) {
    const doc = world.makeDoc({ flags });
    await assert.rejects(saveToken(doc, input), /Unreadable/);
    assert.deepEqual(doc.stored, flags);
  }
});

test("quarantined entries survive a save", async () => {
  const doc = world.makeDoc({ flags: m1Config({ rules: [{ id: "bad" }] }) });
  await saveToken(doc, input);
  assert.equal(doc.stored.quarantine[0].data.id, "bad");
  assert.equal(readToken(doc).config.quarantine.length, 1);
});
