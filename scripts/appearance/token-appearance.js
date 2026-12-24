/** Per-token Frame/Overlay settings (M1). Pure: no Foundry API, inputs are never mutated. */
import { createProfile, editProfile } from "./profiles.js";
import { canEditToken } from "../core/permissions.js";
import { PERMISSIONS } from "../constants.js";

const IMAGE = /\.(png|webp|jpe?g|gif|svg|avif)(\?.*)?$/i;
export const isImagePath = (path) => typeof path === "string" && IMAGE.test(path.trim());

/** The one profile the renderer draws and the Editor edits (audit T1). */
export const selectProfile = (config) =>
  config.appearanceProfiles.find((p) => p.inherit !== "DISABLED" && p.inherit !== "INHERIT");

/** What should be drawn for this config, or null when there is nothing to draw. */
export function readAppearance(config) {
  const p = selectProfile(config);
  if (!p) return null;
  const frame = isImagePath(p.frame) ? p.frame.trim() : null;
  const overlay = isImagePath(p.overlay) ? p.overlay.trim() : null;
  return frame || overlay ? { frame, overlay, opacity: p.opacity } : null;
}

/**
 * Apply editor input to the latest stored config. `loaded` is the result of loadConfig.
 * The permission check runs here, at save time, so a revoked grant takes effect at once.
 */
export function applyEdit(loaded, input, { isGM = false, isOwner = false } = {}) {
  if (loaded.readOnly || loaded.backup) throw new Error("PTA.Error.Unreadable");
  const stored = loaded.config;
  if (!canEditToken(stored, { isGM, isOwner })) throw new Error("PTA.Error.Denied");

  const path = (value) => {
    const text = (value ?? "").trim();
    if (!text) return null;
    if (!isImagePath(text)) throw new Error("PTA.Error.NotImage");
    return text;
  };
  const number = Number(input.opacity);
  const fields = {
    frame: path(input.frame),
    overlay: path(input.overlay),
    opacity: Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : 1
  };
  const current = selectProfile(stored);
  const next = current
    ? editProfile(stored, null, current.id, fields)
    : createProfile(stored, { name: "Token appearance", ...fields });
  if (isGM && PERMISSIONS.includes(input.permission)) return { ...next, permission: input.permission };
  return next;
}
