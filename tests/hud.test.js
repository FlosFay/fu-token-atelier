import test from "node:test";
import assert from "node:assert/strict";
import { installFoundry, element, tick } from "./fixtures/foundry-fakes.js";
import { m1Config } from "./fixtures/data.js";

const world = installFoundry();
const { registerHud } = await import("../scripts/foundry/hud.js");
registerHud();

const hud = () => {
  const root = element("form");
  root.append(element("div", { class: "col left" }));
  return root;
};
const buttons = (root) => root.querySelectorAll(".pta-hud-button");

test("re-rendering the HUD never duplicates the button or its listener", async () => {
  const app = { document: world.makeDoc() };
  const root = hud();
  for (let i = 0; i < 3; i++) world.call("renderTokenHUD", app, root);
  assert.equal(buttons(root).length, 1);
  assert.equal(buttons(root)[0].listeners.click.length, 1);
  assert.equal(buttons(root)[0].parent.className, "col left");
  buttons(root)[0].dispatch("click");
  await tick();
  assert.equal(world.apps.length, 1);
});

test("close removes the button even though the document is already gone", () => {
  const app = { document: world.makeDoc() };
  const root = hud();
  world.call("renderTokenHUD", app, root);
  const [button] = buttons(root);
  app.document = undefined;
  world.call("closeTokenHUD", app);
  assert.equal(buttons(root).length, 0);
  assert.equal(button.listeners.click.length, 0);
});

test("without the template column the button goes on the HUD root", () => {
  const root = element("form");
  world.call("renderTokenHUD", { document: world.makeDoc() }, root);
  assert.equal(buttons(root)[0].parent, root);
});

test("only the GM or a granted owner gets the button", () => {
  const granted = m1Config({ permission: "OWNER_ALLOWED" });
  const cases = [
    [false, true, undefined, 0], [false, true, m1Config(), 0],
    [false, true, granted, 1], [false, false, granted, 0], [true, false, undefined, 1]
  ];
  for (const [isGM, isOwner, flags, expected] of cases) {
    game.user.isGM = isGM;
    const root = hud();
    world.call("renderTokenHUD", { document: world.makeDoc({ isOwner, flags }) }, root);
    assert.equal(buttons(root).length, expected, JSON.stringify({ isGM, isOwner }));
  }
  game.user.isGM = true;
});
