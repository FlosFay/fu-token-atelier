/** Decision only. Enforcing it against real documents waits for research item R-04. */
export function canEditToken(config, { isGM = false, isOwner = false } = {}) {
  if (isGM) return true;
  return isOwner && config?.permission === "OWNER_ALLOWED";
}
