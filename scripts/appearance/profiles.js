import { validateProfile } from "../storage/validate.js";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export const createId = () =>
  Array.from({ length: 16 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

const DEFAULTS = {
  artwork: null, frame: null, overlay: null,
  layerOrder: 0, opacity: 1, animationProfileId: null
};

function checked(profile) {
  const errors = validateProfile(profile);
  if (errors.length) throw new Error(errors.join("; "));
  return profile;
}
const find = (list, id) => (list ?? []).find((p) => (p.sourceId ?? p.id) === id);
const put = (config, profile) => {
  const key = profile.sourceId ?? profile.id;
  const list = config.appearanceProfiles;
  const index = list.findIndex((p) => (p.sourceId ?? p.id) === key);
  const next = index < 0 ? [...list, profile] : list.with(index, profile);
  return { ...config, appearanceProfiles: next };
};

export function createProfile(config, fields, newId = createId) {
  const profile = checked({ ...DEFAULTS, ...fields, id: newId(), inherit: "OVERRIDE" });
  return put(config, profile);
}

/** Editing an inherited profile copies it into the token; the preset stays untouched. */
export function editProfile(config, preset, id, changes) {
  const own = find(config.appearanceProfiles, id);
  const inherited = find(preset?.appearanceProfiles, id);
  // A missing inherit mode means OVERRIDE, the same as in selectProfile and the config merge.
  const base = own && (own.inherit ?? "OVERRIDE") === "OVERRIDE" ? own : inherited;
  if (!base) throw new Error(`Unknown profile: ${id}`);
  const next = { ...base, ...changes, id, inherit: "OVERRIDE" };
  if (inherited) next.sourceId = id;
  return put(config, checked(next));
}

export function duplicateProfile(config, preset, id, newId = createId) {
  const own = find(config.appearanceProfiles, id);
  const base = own?.inherit === "OVERRIDE" ? own : find(preset?.appearanceProfiles, id);
  if (!base) throw new Error(`Unknown profile: ${id}`);
  const { sourceId, id: _id, inherit, ...body } = base;
  return createProfile(config, { ...body, name: `${base.name} (copy)` }, newId);
}

/** Inherited profiles are disabled for this token only; token-owned ones are removed. */
export function deleteProfile(config, preset, id) {
  const usedBy = (config.rules ?? [])
    .filter((r) => r.actions?.some((a) => a.profileId === id))
    .map((r) => r.id);
  const next = find(preset?.appearanceProfiles, id)
    ? put(config, { id, sourceId: id, inherit: "DISABLED" })
    : { ...config, appearanceProfiles: config.appearanceProfiles.filter((p) => p.id !== id) };
  return { config: next, usedBy };
}

/** Drop the token's override or disable entry so the preset value applies again. */
export function restoreInherited(config, preset, id) {
  if (!find(preset?.appearanceProfiles, id)) throw new Error(`Nothing to inherit: ${id}`);
  return { ...config, appearanceProfiles: config.appearanceProfiles.filter((p) => (p.sourceId ?? p.id) !== id) };
}

/** `exists` is supplied by the caller, so no Foundry file API is assumed here. */
export async function resolveArtwork(profile, originalArtwork, exists) {
  if (!profile?.artwork) return originalArtwork;
  try {
    return (await exists(profile.artwork)) ? profile.artwork : originalArtwork;
  } catch {
    return originalArtwork;
  }
}
