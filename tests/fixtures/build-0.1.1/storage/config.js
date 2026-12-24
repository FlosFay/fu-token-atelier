import { SCHEMA_VERSION, PERMISSIONS } from "../constants.js";
import { isObject, validateProfile, validateRule } from "./validate.js";
import { migrate } from "./migrations.js";

export function createDefaultConfig() {
  return {
    schemaVersion: SCHEMA_VERSION,
    permission: "GM_ONLY",
    presetRef: "actor",
    appearanceProfiles: [],
    rules: [],
    quarantine: []
  };
}

/**
 * Turn raw stored data into a safe config. Never throws and never drops data:
 * bad entries move to `quarantine`, an unreadable config is returned in `backup`.
 * `readOnly` means the data must not be written back.
 */
export function loadConfig(raw, { migrations } = {}) {
  const result = { config: createDefaultConfig(), errors: [], backup: null, readOnly: false };
  if (raw === undefined || raw === null) return result;

  const fail = (message, readOnly = false) => {
    result.errors.push(message);
    result.backup = structuredClone(raw);
    result.readOnly = readOnly;
    return result;
  };

  if (!isObject(raw) || !Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1) {
    return fail("unreadable configuration");
  }
  if (raw.schemaVersion > SCHEMA_VERSION) return fail("saved by a newer module version", true);

  let data;
  try {
    data = migrate(raw, migrations);
  } catch (err) {
    return fail(err.message, true);
  }

  const config = result.config;
  if (PERMISSIONS.includes(data.permission)) config.permission = data.permission;
  if (typeof data.presetRef === "string") config.presetRef = data.presetRef;
  if (Array.isArray(data.quarantine)) config.quarantine = structuredClone(data.quarantine);

  const take = (key, validate) => {
    const list = data[key] ?? [];
    if (!Array.isArray(list)) {
      result.errors.push(`${key} is not a list`);
      config.quarantine.push({ kind: key, data: list, reason: "not a list" });
      return;
    }
    const seen = new Set();
    for (const entry of list) {
      const errors = validate(entry);
      if (!errors.length && seen.has(entry.id)) errors.push("duplicate id");
      if (errors.length) {
        const reason = errors.join("; ");
        result.errors.push(`${key} ${entry?.id ?? "?"}: ${reason}`);
        config.quarantine.push({ kind: key, data: structuredClone(entry), reason });
      } else {
        seen.add(entry.id);
        config[key].push(structuredClone(entry));
      }
    }
  };
  take("appearanceProfiles", validateProfile);
  take("rules", validateRule);
  return result;
}
