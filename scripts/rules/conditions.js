/**
 * Snapshot: { hp: {value, max}, statuses: [id], inCombat, currentTurn, manualStates: [name] }
 * A result of `null` means "cannot tell" (data missing); the engine then keeps the previous state.
 */
import { NUMERIC_CONDITIONS } from "../constants.js";

const COMPARE = {
  "<": (a, b) => a < b, "<=": (a, b) => a <= b, "==": (a, b) => a === b,
  ">=": (a, b) => a >= b, ">": (a, b) => a > b
};

function hpNumber(type, hp) {
  if (!Number.isFinite(hp?.value)) return null;
  if (type === "HP_VALUE") return hp.value;
  return Number.isFinite(hp.max) && hp.max > 0 ? (hp.value / hp.max) * 100 : null;
}

export function evaluateCondition(c, snapshot) {
  if (NUMERIC_CONDITIONS.includes(c.type)) {
    const n = hpNumber(c.type, snapshot.hp);
    return n === null ? null : COMPARE[c.op](n, c.value);
  }
  switch (c.type) {
    case "STATUS_ACTIVE": return snapshot.statuses ? snapshot.statuses.includes(c.value) : null;
    case "STATUS_INACTIVE": return snapshot.statuses ? !snapshot.statuses.includes(c.value) : null;
    case "IN_COMBAT": return snapshot.inCombat ?? null;
    case "CURRENT_TURN": return snapshot.currentTurn ?? null;
    case "MANUAL_STATE": return snapshot.manualStates ? snapshot.manualStates.includes(c.value ?? "default") : null;
    default: return null;
  }
}

/**
 * Hysteresis: while a rule is already active, its first HP condition is replaced by
 * "has not yet crossed the exit threshold".
 */
export function evaluateRule(rule, snapshot, wasActive = false) {
  const { group, items } = rule.conditions;
  if (items.length === 0) return true;
  let hysteresisAt = -1;
  if (wasActive && rule.hysteresis) hysteresisAt = items.findIndex((c) => NUMERIC_CONDITIONS.includes(c.type));
  const results = items.map((c, i) => {
    if (i !== hysteresisAt) return evaluateCondition(c, snapshot);
    const exit = evaluateCondition({ type: c.type, op: rule.hysteresis.exitOp, value: rule.hysteresis.exitValue }, snapshot);
    return exit === null ? null : !exit;
  });
  if (group === "ALL") return results.includes(false) ? false : results.includes(null) ? null : true;
  return results.includes(true) ? true : results.includes(null) ? null : false;
}
