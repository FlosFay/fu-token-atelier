/** Quick Rule Wizard logic: three ready-made choices that always produce a valid rule. */
import { validateRule } from "../storage/validate.js";

const BASE = { enabled: true, order: 0, priority: 10, cooldownMs: 0, executionPolicy: "ON_TRANSITION" };

const TEMPLATES = {
  /** "At X% HP or lower, use this appearance." `recoverMargin` adds hysteresis. */
  hpAppearance: ({ percent, profileId, recoverMargin = 0 }) => ({
    trigger: { event: "HP_CHANGED" },
    conditions: { group: "ALL", items: [{ type: "HP_PERCENT", op: "<=", value: percent }] },
    actions: [{ type: "CHANGE_APPEARANCE", channel: "BASE", profileId }],
    hysteresis: recoverMargin > 0 ? { exitOp: ">", exitValue: percent + recoverMargin } : null,
    // A lower threshold must win over a higher one (Critical over Wounded).
    priority: 100 - percent
  }),
  /** "While this status is on, show this overlay." */
  statusOverlay: ({ statusId, overlayId }) => ({
    trigger: { event: "STATUS_APPLIED", filter: { statusId } },
    conditions: { group: "ALL", items: [{ type: "STATUS_ACTIVE", value: statusId }] },
    actions: [{ type: "ENABLE_OVERLAY", channel: "PERSISTENT", overlayId }]
  }),
  /** "On confirmed damage, play this reaction." */
  damageReaction: ({ animationId, cooldownMs = 0 }) => ({
    trigger: { event: "DAMAGE_RECEIVED" },
    conditions: { group: "ALL", items: [] },
    actions: [{ type: "PLAY_ANIMATION", channel: "REACTION", animationId }],
    cooldownMs
  })
};

export const QUICK_TEMPLATES = Object.keys(TEMPLATES);

export function buildQuickRule(template, { id, name, order = 0, ...choices }) {
  const make = TEMPLATES[template];
  if (!make) throw new Error(`Unknown template: ${template}`);
  const rule = { ...BASE, ...make(choices), id, name, order, inherit: "OVERRIDE" };
  const errors = validateRule(rule);
  if (errors.length) throw new Error(errors.join("; "));
  return rule;
}
