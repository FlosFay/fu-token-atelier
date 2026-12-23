import { MODULE_ID } from "./constants.js";
import { readAppearance } from "./appearance/token-appearance.js";
import { createLayerRenderer } from "./foundry/layers.js";
import { readToken } from "./foundry/flags.js";
import { registerHud } from "./foundry/hud.js";
import { closeEditor, closeAllEditors } from "./foundry/editor.js";

const renderer = createLayerRenderer({
  readAppearance: (doc) => readAppearance(readToken(doc).config),
  loadTexture: async (path) => {
    const texture = await PIXI.Assets.load(path);
    if (!texture) throw new Error("image did not load");
    return texture;
  },
  makeSprite: (texture) => new PIXI.Sprite(texture),
  gridSize: () => canvas.grid.size,
  warn: (path, err) => console.warn(`${MODULE_ID} | cannot load ${path}`, err)
});

const draw = (token) => renderer.render(token).catch((err) => console.error(`${MODULE_ID} |`, err));

Hooks.on("drawToken", draw);
Hooks.on("refreshToken", (token) => renderer.sync(token));
Hooks.on("destroyToken", (token) => {
  renderer.clear(token);
  if (!token.isPreview) closeEditor(token.document);
});
Hooks.on("updateToken", (doc, changes) => {
  if (!changes.flags?.[MODULE_ID]) return;
  const token = canvas.tokens?.placeables.find((p) => p.document === doc);
  if (token) draw(token);
});
Hooks.on("canvasTearDown", closeAllEditors);
registerHud();
