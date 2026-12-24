/** C1–C5 (docs/M2-DESIGN.md §6). Logic only: real setFlag behaviour is gate V2. */
import test from "node:test";
import assert from "node:assert/strict";
import * as now from "../scripts/appearance/token-appearance.js";
import { loadConfig as load } from "../scripts/storage/config.js";
import * as old from "./fixtures/build-0.1.1/appearance/token-appearance.js";
import { loadConfig as oldLoad } from "./fixtures/build-0.1.1/storage/config.js";
import { m1Config, m1Profile, withTransform, TRANSFORM } from "./fixtures/data.js";

const GM = { isGM: true };
const fields = (p) => ({ frame: p.frame ?? "", overlay: p.overlay ?? "", opacity: p.opacity ?? 1 });
/** Open, change nothing (or `edit`), press Save — in the current or the 0.1.1 logic. */
const saveNew = (data, edit = {}) => {
  const loaded = load(data);
  return now.applyEdit(loaded, { ...fields(now.selectProfile(loaded.config) ?? {}), ...edit }, GM);
};
const saveOld = (data, edit = {}) => {
  const loaded = oldLoad(data);
  return old.applyEdit(loaded, { ...fields(loaded.config.appearanceProfiles[0] ?? {}), ...edit }, GM);
};

test("C1: M1 data -> new -> save -> new is unchanged", () => {
  const data = m1Config({ permission: "OWNER_ALLOWED" });
  const saved = saveNew(data);
  assert.deepEqual(saved, data);
  assert.deepEqual(now.readAppearance(load(saved).config), now.readAppearance(load(data).config));
});

test("C2: M1 data -> new -> save with transform -> 0.1.1 reads and edits it", () => {
  const saved = saveNew(withTransform());
  const loaded = oldLoad(saved);
  assert.deepEqual(loaded.errors, []);
  assert.equal(old.readAppearance(loaded.config).frame, "frames/a.webp");
  assert.equal(saveOld(saved, { frame: "frames/b.webp" }).appearanceProfiles[0].frame, "frames/b.webp");
});

test("C3: transform and unknown keys survive 0.1.1 -> save -> new -> save", () => {
  const back = saveNew(saveOld(withTransform(), { frame: "frames/b.webp" }));
  const [profile] = back.appearanceProfiles;
  assert.deepEqual(profile.transform, TRANSFORM);
  assert.equal(profile.futureField, "keep");
});

test("C4: inherited and None tokens never gain a second profile", () => {
  const inherited = m1Config({ appearanceProfiles: [] });
  const none = m1Config({ appearanceProfiles: [m1Profile({ frame: null })] });
  for (const data of [inherited, none]) {
    const back = saveNew(saveOld(data));
    assert.equal(back.appearanceProfiles.length, 1);
    assert.equal(now.readAppearance(load(back).config), null);
  }
  // Known limit: pressing Save in 0.1.1 turns "inherited" (no profile) into "None" (empty profile).
  assert.equal(saveOld(inherited).appearanceProfiles.length, 1);
});

test("C5: clearing in 0.1.1 leaves transform on the profile (reset UI belongs to M2.1)", () => {
  const cleared = saveOld(withTransform(), { frame: "", overlay: "" });
  assert.equal(now.readAppearance(load(cleared).config), null);
  assert.deepEqual(now.selectProfile(load(cleared).config).transform, TRANSFORM);
});
