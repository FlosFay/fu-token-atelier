import { test } from "node:test";
import assert from "node:assert/strict";
import { createHudSession } from "../scripts/core/hud-session.js";

test("close releases what open attached, without needing any argument", () => {
  const calls = [];
  const session = createHudSession((id) => { calls.push(`on ${id}`); return () => calls.push(`off ${id}`); });
  session.open("a");
  session.open("b");
  session.close();
  session.close();
  assert.deepEqual(calls, ["on a", "off a", "on b", "off b"]);
});
