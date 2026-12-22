import { test } from "node:test";
import assert from "node:assert/strict";
import { createRuleEngine } from "../scripts/rules/engine.js";
import { evaluateRule } from "../scripts/rules/conditions.js";
import { createEvent, eventsFromHpChange } from "../scripts/events/events.js";
import { validateRule } from "../scripts/storage/validate.js";

const rule = (id, extra = {}) => ({
  id, name: id, enabled: true, order: 0, priority: 0, cooldownMs: 0, executionPolicy: "ON_TRANSITION",
  trigger: { event: "HP_CHANGED" },
  conditions: { group: "ALL", items: [] },
  actions: [{ type: "PLAY_ANIMATION", animationId: "hit" }], ...extra
});
const hpAtMost = (value) => ({ group: "ALL", items: [{ type: "HP_PERCENT", op: "<=", value }] });
const look = (id, profileId, percent, priority) => rule(id, {
  priority, conditions: hpAtMost(percent), actions: [{ type: "CHANGE_APPEARANCE", profileId }]
});
const wounded = { ...look("wounded", "w", 50, 10), hysteresis: { exitOp: ">", exitValue: 55 } };
const critical = look("critical", "c", 25, 20);
const poison = rule("poison", {
  trigger: { event: "STATUS_APPLIED", filter: { statusId: "poison" } },
  conditions: { group: "ALL", items: [{ type: "STATUS_ACTIVE", value: "poison" }] },
  actions: [{ type: "ENABLE_OVERLAY", overlayId: "poison-aura" }]
});
const hit = rule("hit", { trigger: { event: "DAMAGE_RECEIVED" } });
const snap = (hp, statuses = []) => ({ hp: { value: hp, max: 100 }, statuses, inCombat: false, currentTurn: false });
const run = (engine, type, snapshot, rules, extra = {}, token = "A") =>
  engine.process(createEvent(type, token, extra), { rules, snapshot });

test("all test rules are valid", () => {
  for (const r of [wounded, critical, poison, hit]) assert.deepEqual(validateRule(r), [], r.id);
});

test("HP thresholds pick the highest priority appearance and recover", () => {
  const engine = createRuleEngine();
  const base = (hp) => run(engine, "HP_CHANGED", snap(hp), [wounded, critical]).visual.base?.profileId ?? null;
  assert.equal(base(100), null);
  assert.equal(base(50), "w");
  assert.equal(base(20), "c");
  assert.equal(base(53), "w"); // inside the hysteresis band
  assert.equal(base(56), null);
  assert.equal(base(53), null); // entry threshold applies again
});

test("removing poison removes only the poison layer", () => {
  const engine = createRuleEngine();
  const rules = [wounded, poison];
  const on = run(engine, "STATUS_APPLIED", snap(40, ["poison"]), rules, { statusId: "poison" });
  assert.equal(on.visual.layers.length, 1);
  const off = run(engine, "STATUS_REMOVED", snap(40), rules, { statusId: "poison" });
  assert.deepEqual(off.visual.layers, []);
  assert.equal(off.visual.base.profileId, "w");
  assert.equal(off.diff.removed.length, 1);
  assert.equal(off.diff.baseChanged, false);
});

test("damage reactions need a confirmed damage event and repeat per hit", () => {
  const unconfirmed = eventsFromHpChange({ tokenId: "A", before: 80, after: 60 });
  assert.deepEqual(unconfirmed.map((e) => e.type), ["HP_CHANGED"]);
  const engine = createRuleEngine();
  assert.equal(run(engine, "HP_CHANGED", snap(60), [hit]).reactions.length, 0);
  assert.equal(run(engine, "DAMAGE_RECEIVED", snap(60), [hit]).reactions.length, 1);
  assert.equal(run(engine, "DAMAGE_RECEIVED", snap(50), [hit]).reactions.length, 1);
});

test("state reactions fire once per transition", () => {
  const engine = createRuleEngine();
  const low = rule("low", { conditions: hpAtMost(50) });
  const count = (hp) => run(engine, "HP_CHANGED", snap(hp), [low]).reactions.length;
  assert.deepEqual([count(40), count(30), count(80), count(40)], [1, 0, 0, 1]);
});

test("duplicate event ids are ignored", () => {
  const engine = createRuleEngine();
  assert.equal(run(engine, "DAMAGE_RECEIVED", snap(60), [hit], { eventId: "e1" }).reactions.length, 1);
  assert.equal(run(engine, "DAMAGE_RECEIVED", snap(60), [hit], { eventId: "e1" }).duplicate, true);
});

test("cooldown and ONCE limit reactions", () => {
  let time = 0;
  const engine = createRuleEngine({ now: () => time });
  const cooled = { ...hit, cooldownMs: 1000 };
  const fire = (r) => run(engine, "DAMAGE_RECEIVED", snap(60), [r]).reactions.length;
  assert.equal(fire(cooled), 1);
  time = 999; assert.equal(fire(cooled), 0);
  time = 1000; assert.equal(fire(cooled), 1);
  const once = { ...hit, id: "once", executionPolicy: "ONCE" };
  assert.deepEqual([fire(once), fire(once)], [1, 0]);
});

test("conflict policy: priority or last activated, with stable ties", () => {
  const combat = rule("combat", {
    conditions: { group: "ALL", items: [{ type: "IN_COMBAT" }] },
    actions: [{ type: "CHANGE_APPEARANCE", profileId: "fight" }]
  });
  for (const [policy, expected] of [["PRIORITY", "w"], ["LAST_ACTIVATED", "fight"]]) {
    const engine = createRuleEngine();
    const rules = [wounded, combat];
    engine.process(createEvent("HP_CHANGED", "A"), { rules, snapshot: snap(40), policy });
    const out = engine.process(createEvent("COMBAT_STARTED", "A"), { rules, snapshot: { ...snap(40), inCombat: true }, policy });
    assert.equal(out.visual.base.profileId, expected);
  }
  const tie = [look("z", "Z", 90, 1), look("a", "A", 90, 1)];
  assert.equal(run(createRuleEngine(), "HP_CHANGED", snap(10), tie).visual.base.profileId, "A");
});

test("tokens are independent and removal clears state", () => {
  const engine = createRuleEngine();
  run(engine, "HP_CHANGED", snap(10), [critical], {}, "A");
  assert.equal(run(engine, "HP_CHANGED", snap(90), [critical], {}, "B").visual.base, null);
  assert.equal(run(engine, "TOKEN_REMOVED", snap(10), [critical], {}, "A").diff.baseChanged, true);
});

test("disabling or deleting a rule withdraws its visual", () => {
  const engine = createRuleEngine();
  run(engine, "HP_CHANGED", snap(10), [critical]);
  assert.equal(run(engine, "HP_CHANGED", snap(10), [{ ...critical, enabled: false }]).visual.base, null);
});

test("missing data keeps the last state; a broken rule does not stop the others", () => {
  const engine = createRuleEngine();
  run(engine, "HP_CHANGED", snap(10), [critical]);
  const unknown = run(engine, "STATUS_APPLIED", { statuses: [] }, [critical]);
  assert.equal(unknown.visual.base.profileId, "c");
  const broken = { id: "broken", enabled: true, actions: [], trigger: { event: "HP_CHANGED" } };
  const out = run(engine, "HP_CHANGED", snap(10), [broken, critical]);
  assert.equal(out.errors.length, 1);
  assert.equal(out.visual.base.profileId, "c");
});

test("ANY group, overlay suppression and lasting visuals without conditions", () => {
  const any = { group: "ANY", items: [{ type: "HP_VALUE", op: "==", value: 0 }, { type: "STATUS_ACTIVE", value: "ko" }] };
  assert.equal(evaluateRule({ conditions: any }, snap(5, ["ko"])), true);
  const hide = rule("hide", { conditions: hpAtMost(100), actions: [{ type: "DISABLE_OVERLAY", overlayId: "poison-aura" }] });
  const out = run(createRuleEngine(), "HP_CHANGED", snap(50, ["poison"]), [poison, hide]);
  assert.deepEqual(out.visual.layers, []);
  assert.ok(validateRule({ ...poison, conditions: { group: "ALL", items: [] } }).length > 0);
});
