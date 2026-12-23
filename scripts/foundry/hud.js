import { canEditToken } from "../core/permissions.js";
import { createHudSession } from "../core/hud-session.js";
import { readToken, actorRights } from "./flags.js";
import { openEditor } from "./editor.js";

const sessions = new WeakMap(); // HUD app instance -> session (the UUID is gone on close)

function attach({ app, element }) {
  const doc = app.document;
  if (!doc || !canEditToken(readToken(doc).config, actorRights(doc))) return null;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "control-icon pta-hud-button";
  button.dataset.tooltip = game.i18n.localize("PTA.Editor.Title");
  button.innerHTML = '<i class="fa-solid fa-gem"></i>';
  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    openEditor(doc);
  };
  button.addEventListener("click", onClick);
  (element.querySelector(".col.left") ?? element).append(button);
  return () => {
    button.removeEventListener("click", onClick);
    button.remove();
  };
}

export function registerHud() {
  Hooks.on("renderTokenHUD", (app, element) => {
    if (!sessions.has(app)) sessions.set(app, createHudSession(attach));
    sessions.get(app).open({ app, element });
  });
  Hooks.on("closeTokenHUD", (app) => sessions.get(app)?.close());
}
