import { EVENTS } from "../constants.js";

export function createEvent(type, tokenId, { eventId, ...data } = {}) {
  if (!EVENTS.includes(type)) throw new Error(`Unknown event: ${type}`);
  if (!tokenId) throw new Error("tokenId is required");
  return { type, tokenId, eventId, data };
}

/**
 * A drop in HP is never treated as damage by itself. DAMAGE_RECEIVED is produced only when the
 * caller (a future adapter, research item R-05) passes `confirmedDamage: true`.
 */
export function eventsFromHpChange({ tokenId, before, after, confirmedDamage = false, confirmedHealing = false, eventId }) {
  const events = [];
  const id = (suffix) => (eventId === undefined ? undefined : `${eventId}:${suffix}`);
  if (before !== after) events.push(createEvent("HP_CHANGED", tokenId, { eventId: id("hp"), before, after }));
  if (confirmedDamage) events.push(createEvent("DAMAGE_RECEIVED", tokenId, { eventId: id("damage"), before, after }));
  if (confirmedHealing) events.push(createEvent("HEALING_RECEIVED", tokenId, { eventId: id("healing"), before, after }));
  return events;
}
