import * as C from "../constants.js";

export const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
const isPath = (v) => v === null || isText(v);

/** An entry that only switches inheritance (INHERIT / DISABLED) needs no body. */
export const isReference = (e) => isObject(e) && (e.inherit === "INHERIT" || e.inherit === "DISABLED");

function checkHead(e, errors) {
  if (!isObject(e)) return errors.push("not an object");
  if (!isText(e.id)) errors.push("id is required");
  if (e.inherit !== undefined && !C.INHERIT_MODES.includes(e.inherit)) errors.push("unknown inherit mode");
}

export function validateProfile(p) {
  const errors = [];
  checkHead(p, errors);
  if (errors.length || isReference(p)) return errors;
  if (!isText(p.name)) errors.push("name is required");
  for (const key of ["artwork", "frame", "overlay", "animationProfileId"]) {
    if (!isPath(p[key])) errors.push(`${key} must be text or null`);
  }
  if (!isNumber(p.layerOrder)) errors.push("layerOrder must be a number");
  if (!isNumber(p.opacity) || p.opacity < 0 || p.opacity > 1) errors.push("opacity must be 0..1");
  return errors;
}

function checkCondition(c, errors) {
  if (!isObject(c)) return errors.push("condition is not an object");
  if (C.NUMERIC_CONDITIONS.includes(c.type)) {
    if (!C.COMPARATORS.includes(c.op)) errors.push(`${c.type}: unknown operator`);
    if (!isNumber(c.value)) errors.push(`${c.type}: value must be a number`);
  } else if (C.STATUS_CONDITIONS.includes(c.type)) {
    if (!isText(c.value)) errors.push(`${c.type}: status id is required`);
  } else if (!C.FLAG_CONDITIONS.includes(c.type)) {
    errors.push("unknown condition type");
  }
}

export function validateRule(r) {
  const errors = [];
  checkHead(r, errors);
  if (errors.length || isReference(r)) return errors;
  if (!isText(r.name)) errors.push("name is required");
  if (typeof r.enabled !== "boolean") errors.push("enabled must be true or false");
  if (!C.EVENTS.includes(r.trigger?.event)) errors.push("unknown trigger event");
  if (!C.CONDITION_GROUPS.includes(r.conditions?.group)) errors.push("unknown condition group");
  if (!Array.isArray(r.conditions?.items)) errors.push("conditions.items must be a list");
  else r.conditions.items.forEach((c) => checkCondition(c, errors));
  if (!Array.isArray(r.actions) || r.actions.length === 0) errors.push("at least one action is required");
  else for (const a of r.actions) {
    if (!C.ACTIONS.includes(a?.type)) errors.push("unknown action type");
    if (a?.channel !== undefined && !C.CHANNELS.includes(a.channel)) errors.push("unknown channel");
    const target = C.ACTION_TARGET[a?.type];
    if (target && !isText(a[target])) errors.push(`${a.type}: ${target} is required`);
    const channel = a?.channel ?? C.DEFAULT_CHANNEL[a?.type];
    if (C.DEFAULT_CHANNEL[a?.type] === "BASE" && channel !== "BASE") errors.push(`${a.type} must use BASE`);
    if (C.DEFAULT_CHANNEL[a?.type] !== "BASE" && channel === "BASE") errors.push(`${a.type} cannot use BASE`);
    // A lasting visual with no condition could never be removed again.
    if (channel && channel !== "REACTION" && r.conditions?.items?.length === 0) {
      errors.push(`${a.type}: a lasting visual needs at least one condition`);
    }
  }
  if (r.hysteresis != null &&
      !(C.COMPARATORS.includes(r.hysteresis.exitOp) && isNumber(r.hysteresis.exitValue))) {
    errors.push("invalid hysteresis");
  }
  for (const key of ["priority", "order", "cooldownMs"]) {
    if (!isNumber(r[key])) errors.push(`${key} must be a number`);
  }
  if (!C.EXECUTION_POLICIES.includes(r.executionPolicy)) errors.push("unknown execution policy");
  return errors;
}
