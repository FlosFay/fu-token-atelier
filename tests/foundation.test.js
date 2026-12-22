import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, createDefaultConfig } from "../scripts/storage/config.js";
import { migrate } from "../scripts/storage/migrations.js";
import { resolveConfig } from "../scripts/core/config-resolver.js";
import { canEditToken } from "../scripts/core/permissions.js";
import * as P from "../scripts/appearance/profiles.js";

const profile = (id, extra = {}) => ({
  id, name: id, inherit: "OVERRIDE", artwork: `${id}.png`, frame: null, overlay: null,
  layerOrder: 0, opacity: 1, animationProfileId: null, ...extra
});
const rule = (id, extra = {}) => ({
  id, name: id, enabled: true, order: 0, priority: 0, cooldownMs: 0,
  executionPolicy: "ON_TRANSITION", trigger: { event: "HP_CHANGED" },
  conditions: { group: "ALL", items: [{ type: "HP_PERCENT", op: "<=", value: 50 }] },
  actions: [{ type: "CHANGE_APPEARANCE", channel: "BASE", profileId: "wounded" }], ...extra
});
const freeze = (o) => { Object.values(o).forEach((v) => v && typeof v === "object" && freeze(v)); return Object.freeze(o); };
const makePreset = () => freeze({ appearanceProfiles: [profile("wounded")], rules: [rule("r1")] });

test("no saved data gives safe defaults", () => {
  assert.deepEqual(loadConfig(undefined).config, createDefaultConfig());
});

test("a bad rule is quarantined and the others still load", () => {
  const { config, errors } = loadConfig({ schemaVersion: 1, rules: [rule("ok"), rule("bad", { trigger: { event: "NOPE" } })] });
  assert.deepEqual(config.rules.map((r) => r.id), ["ok"]);
  assert.equal(config.quarantine[0].data.id, "bad");
  assert.equal(errors.length, 1);
});

test("quarantined data survives a save and reload", () => {
  const first = loadConfig({ schemaVersion: 1, rules: [null] }).config;
  assert.equal(loadConfig(first).config.quarantine.length, 1);
});

test("unreadable data is backed up; newer data is read-only", () => {
  assert.equal(loadConfig("garbage").backup, "garbage");
  const newer = loadConfig({ schemaVersion: 99 });
  assert.equal(newer.readOnly, true);
  assert.equal(newer.backup.schemaVersion, 99);
});

test("migrations run in order without touching the input", () => {
  const input = { schemaVersion: 1, log: "" };
  const out = migrate(input, { 1: (d) => ({ ...d, log: d.log + "a" }), 2: (d) => ({ ...d, log: d.log + "b" }) }, 3);
  assert.deepEqual(out, { schemaVersion: 3, log: "ab" });
  assert.equal(input.log, "");
  assert.throws(() => migrate(input, {}, 2));
});

test("token inherits, overrides and disables without changing the preset", () => {
  const preset = makePreset();
  const inherit = resolveConfig({ preset, token: createDefaultConfig() });
  assert.equal(inherit.appearanceProfiles[0].source, "preset");
  const override = resolveConfig({ preset, token: { appearanceProfiles: [profile("wounded", { artwork: "mine.png" })] } });
  assert.equal(override.appearanceProfiles[0].artwork, "mine.png");
  const disabled = resolveConfig({ preset, token: { rules: [{ id: "r1", inherit: "DISABLED" }] } });
  assert.equal(disabled.rules.length, 0);
});

test("rules sort by order then id", () => {
  const { rules } = resolveConfig({ token: { rules: [rule("b"), rule("c", { order: -1 }), rule("a")] } });
  assert.deepEqual(rules.map((r) => r.id), ["c", "a", "b"]);
});

test("two tokens sharing a preset stay independent", () => {
  const preset = makePreset();
  const a = P.editProfile(createDefaultConfig(), preset, "wounded", { opacity: 0.5 });
  const b = createDefaultConfig();
  assert.equal(resolveConfig({ preset, token: a }).appearanceProfiles[0].opacity, 0.5);
  assert.equal(resolveConfig({ preset, token: b }).appearanceProfiles[0].opacity, 1);
});

test("create, duplicate, delete and restore", () => {
  const preset = makePreset();
  let config = P.createProfile(createDefaultConfig(), { name: "Combat" }, () => "c1");
  config = P.duplicateProfile(config, preset, "wounded", () => "c2");
  assert.deepEqual(config.appearanceProfiles.map((p) => p.name), ["Combat", "wounded (copy)"]);
  config = P.deleteProfile(config, preset, "c1").config;
  const removed = P.deleteProfile({ ...config, rules: [rule("r9")] }, preset, "wounded");
  assert.deepEqual(removed.usedBy, ["r9"]);
  assert.ok(!resolveConfig({ preset, token: removed.config }).appearanceProfiles.some((p) => p.id === "wounded"));
  const restored = P.restoreInherited(removed.config, preset, "wounded");
  assert.ok(resolveConfig({ preset, token: restored }).appearanceProfiles.some((p) => p.id === "wounded"));
});

test("invalid profile input is rejected", () => {
  assert.throws(() => P.createProfile(createDefaultConfig(), { name: "x", opacity: 2 }));
});

test("missing artwork falls back to the original", async () => {
  assert.equal(await P.resolveArtwork(profile("w"), "orig.png", async () => false), "orig.png");
  assert.equal(await P.resolveArtwork(profile("w"), "orig.png", async () => { throw new Error(); }), "orig.png");
  assert.equal(await P.resolveArtwork(profile("w"), "orig.png", async () => true), "w.png");
});

test("only the GM edits unless the token allows its owner", () => {
  assert.equal(canEditToken({ permission: "GM_ONLY" }, { isOwner: true }), false);
  assert.equal(canEditToken({ permission: "OWNER_ALLOWED" }, { isOwner: true }), true);
  assert.equal(canEditToken({ permission: "GM_ONLY" }, { isGM: true }), true);
});
