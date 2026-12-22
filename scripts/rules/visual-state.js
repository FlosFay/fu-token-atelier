import { DEFAULT_CHANNEL } from "../constants.js";

export const channelOf = (action) => action.channel ?? DEFAULT_CHANNEL[action.type];

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byPriority = (a, b) => (b.priority - a.priority) || (a.order - b.order) || byId(a, b);

export const emptyVisualState = () => ({ base: null, frame: null, layers: [] });

/**
 * Rebuilt from scratch out of the active rules, so removing one rule can only remove its own part.
 * @param rules effective rules  @param active Map<ruleId, activationSequence>
 */
export function composeVisualState(rules, active, policy = "PRIORITY") {
  const ranked = rules.filter((r) => r.enabled && active.has(r.id)).sort(
    policy === "LAST_ACTIVATED"
      ? (a, b) => (active.get(b.id) - active.get(a.id)) || byPriority(a, b)
      : byPriority);

  const state = emptyVisualState();
  const suppressed = new Set();
  for (const rule of ranked) {
    rule.actions.forEach((action, index) => {
      const channel = channelOf(action);
      if (channel === "REACTION") return;
      if (channel === "BASE") {
        state.base ??= { profileId: action.profileId ?? null, ownerRuleId: rule.id };
      } else if (action.type === "CHANGE_FRAME") {
        state.frame ??= { frame: action.frame, ownerRuleId: rule.id };
      } else if (action.type === "DISABLE_OVERLAY") {
        suppressed.add(action.overlayId);
      } else {
        state.layers.push({
          key: `${rule.id}:${index}`, ownerRuleId: rule.id, type: action.type,
          targetId: action.overlayId ?? action.effectId ?? action.animationId,
          layerOrder: action.layerOrder ?? 0
        });
      }
    });
  }
  state.layers = state.layers
    .filter((l) => !(l.type === "ENABLE_OVERLAY" && suppressed.has(l.targetId)))
    .sort((a, b) => (a.layerOrder - b.layerOrder) || (a.key < b.key ? -1 : 1));
  return state;
}

/** What a renderer has to change to get from one state to the next. */
export function diffVisualState(previous, next) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const before = new Map(previous.layers.map((l) => [l.key, l]));
  const after = new Map(next.layers.map((l) => [l.key, l]));
  return {
    baseChanged: previous.base?.profileId !== next.base?.profileId,
    frameChanged: previous.frame?.frame !== next.frame?.frame,
    added: next.layers.filter((l) => !same(l, before.get(l.key))),
    removed: previous.layers.filter((l) => !same(l, after.get(l.key)))
  };
}
