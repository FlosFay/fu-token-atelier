import { SCHEMA_VERSION } from "../constants.js";

/** Key = version being upgraded FROM. Empty while the schema is still at v1. */
export const MIGRATIONS = {};

export function migrate(data, migrations = MIGRATIONS, target = SCHEMA_VERSION) {
  let current = structuredClone(data);
  while (current.schemaVersion < target) {
    const step = migrations[current.schemaVersion];
    if (!step) throw new Error(`No migration from schema v${current.schemaVersion}`);
    const next = step(current);
    current = { ...next, schemaVersion: current.schemaVersion + 1 };
  }
  return current;
}
