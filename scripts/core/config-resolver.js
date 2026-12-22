/**
 * Effective config = Global -> Actor Preset -> Token. Pure: inputs are never mutated.
 * Where the global layer is stored is still open (decision D-01), so it is just an argument.
 */
function mergeList(layers) {
  const merged = new Map();
  for (const [source, list] of layers) {
    for (const entry of list ?? []) {
      const mode = entry.inherit ?? "OVERRIDE";
      if (mode === "INHERIT") continue;
      const key = entry.sourceId ?? entry.id;
      if (mode === "DISABLED") merged.delete(key);
      else merged.set(key, { ...structuredClone(entry), id: key, source });
    }
  }
  return [...merged.values()];
}

export function resolveConfig({ global = null, preset = null, token = null } = {}) {
  const layers = (key) => [["global", global?.[key]], ["preset", preset?.[key]], ["token", token?.[key]]];
  return {
    permission: token?.permission ?? "GM_ONLY",
    appearanceProfiles: mergeList(layers("appearanceProfiles")),
    rules: mergeList(layers("rules")).sort((a, b) =>
      (a.order - b.order) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  };
}
