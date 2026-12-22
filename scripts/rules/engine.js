import { MOMENTARY_EVENTS } from "../constants.js";
import { evaluateRule } from "./conditions.js";
import { channelOf, composeVisualState, diffVisualState, emptyVisualState } from "./visual-state.js";

const HISTORY_LIMIT = 200;

/**
 * One engine serves many tokens; every token has its own memory.
 * Lasting visuals follow the conditions on EVERY event (so a removed status clears its aura
 * even though the rule's trigger was STATUS_APPLIED). Reactions fire only on their trigger.
 */
export function createRuleEngine({ now = () => Date.now() } = {}) {
  const tokens = new Map();
  let sequence = 0;

  const memory = (tokenId) => {
    if (!tokens.has(tokenId)) {
      tokens.set(tokenId, {
        active: new Map(), fired: new Set(), lastFired: new Map(), seen: new Set(), visual: emptyVisualState()
      });
    }
    return tokens.get(tokenId);
  };

  const triggers = (rule, event) =>
    rule.trigger.event === event.type &&
    (!rule.trigger.filter?.statusId || rule.trigger.filter.statusId === event.data?.statusId);

  function process(event, { rules, snapshot, policy = "PRIORITY" }) {
    const { tokenId, eventId } = event;
    const result = { duplicate: false, visual: emptyVisualState(), diff: null, reactions: [], errors: [] };

    if (event.type === "TOKEN_REMOVED") {
      const previous = tokens.get(tokenId)?.visual ?? emptyVisualState();
      result.diff = diffVisualState(previous, result.visual);
      tokens.delete(tokenId);
      return result;
    }

    const m = memory(tokenId);
    if (eventId !== undefined) {
      if (m.seen.has(eventId)) return { ...result, duplicate: true, visual: m.visual };
      m.seen.add(eventId);
      if (m.seen.size > HISTORY_LIMIT) m.seen.delete(m.seen.values().next().value);
    }

    sequence += 1;
    for (const rule of rules) {
      try {
        if (!rule.enabled) { m.active.delete(rule.id); continue; }
        const wasActive = m.active.has(rule.id);
        const value = evaluateRule(rule, snapshot, wasActive);
        const isActive = value ?? wasActive;
        if (!isActive) m.active.delete(rule.id);
        else if (!wasActive) m.active.set(rule.id, sequence);

        const reactions = rule.actions.filter((a) => channelOf(a) === "REACTION");
        if (!reactions.length || value !== true || !triggers(rule, event)) continue;
        if (rule.executionPolicy === "ONCE" && m.fired.has(rule.id)) continue;
        if (rule.executionPolicy === "ON_TRANSITION" && wasActive && !MOMENTARY_EVENTS.includes(event.type)) continue;
        const time = now();
        if (m.lastFired.has(rule.id) && time - m.lastFired.get(rule.id) < rule.cooldownMs) continue;
        m.lastFired.set(rule.id, time);
        m.fired.add(rule.id);
        for (const action of reactions) {
          result.reactions.push({ ownerRuleId: rule.id, priority: rule.priority, action: structuredClone(action) });
        }
      } catch (err) {
        m.active.delete(rule.id);
        result.errors.push({ ruleId: rule?.id, message: err.message });
      }
    }

    // Forget rules that were deleted or disabled for this token.
    const known = new Set(rules.map((r) => r.id));
    for (const id of m.active.keys()) if (!known.has(id)) m.active.delete(id);

    const next = composeVisualState(rules.filter((r) => r && Array.isArray(r.actions)), m.active, policy);
    result.diff = diffVisualState(m.visual, next);
    result.visual = m.visual = next;
    result.reactions.sort((a, b) => b.priority - a.priority);
    return result;
  }

  return { process, forget: (tokenId) => tokens.delete(tokenId), clear: () => tokens.clear() };
}
