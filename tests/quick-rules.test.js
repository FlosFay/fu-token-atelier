import { test } from "node:test";
import assert from "node:assert/strict";
import { buildQuickRule } from "../scripts/rules/quick-rules.js";
import { createRuleEngine } from "../scripts/rules/engine.js";
import { createEvent } from "../scripts/events/events.js";

test("quick rules reproduce the handoff example", () => {
  const rules = [
    buildQuickRule("hpAppearance", { id: "w", name: "Wounded", percent: 50, profileId: "wounded", recoverMargin: 5 }),
    buildQuickRule("hpAppearance", { id: "c", name: "Critical", percent: 25, profileId: "critical" }),
    buildQuickRule("statusOverlay", { id: "p", name: "Poison", statusId: "poison", overlayId: "aura" }),
    buildQuickRule("damageReaction", { id: "h", name: "Hit", animationId: "hit" })
  ];
  const engine = createRuleEngine();
  const run = (type, value, statuses = []) =>
    engine.process(createEvent(type, "A"), { rules, snapshot: { hp: { value, max: 100 }, statuses } });
  assert.equal(run("HP_CHANGED", 40, ["poison"]).visual.base.profileId, "wounded");
  assert.equal(run("HP_CHANGED", 20, ["poison"]).visual.base.profileId, "critical");
  assert.equal(run("DAMAGE_RECEIVED", 20, ["poison"]).reactions.length, 1);
  const healed = run("HP_CHANGED", 90);
  assert.equal(healed.visual.base, null);
  assert.deepEqual(healed.visual.layers, []);
});

test("incomplete choices are rejected", () => {
  assert.throws(() => buildQuickRule("statusOverlay", { id: "x", name: "x", overlayId: "a" }));
  assert.throws(() => buildQuickRule("nope", { id: "x", name: "x" }));
});
