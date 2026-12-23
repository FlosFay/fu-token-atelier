import { MODULE_ID } from "../constants.js";
import { loadConfig } from "../storage/config.js";
import { applyEdit } from "../appearance/token-appearance.js";

export const FLAG_KEY = "config";

export const readToken = (doc) => loadConfig(doc.getFlag(MODULE_ID, FLAG_KEY));

export const actorRights = (doc) => ({ isGM: game.user.isGM, isOwner: doc.isOwner });

/** Direct flag write (approved option A). Foundry's own document permission still applies. */
export async function saveToken(doc, input) {
  const next = applyEdit(readToken(doc), input, actorRights(doc));
  await doc.setFlag(MODULE_ID, FLAG_KEY, next);
}
