/**
 * Draws module-owned Frame/Overlay sprites as children of the Token placeable.
 * The token's own artwork and document data are never touched.
 * Dependencies are injected so the logic can be tested without Foundry.
 */
export const LAYER_PREFIX = "pta-layer:";
const ORDER = ["overlay", "frame"]; // later entries draw on top

export function createLayerRenderer({ readAppearance, loadTexture, makeSprite, gridSize, warn = () => {} }) {
  const generation = new WeakMap(); // per token: a newer render cancels an older one
  const own = (token) => token.children.filter((c) => c.name?.startsWith(LAYER_PREFIX));

  function clear(token) {
    generation.set(token, (generation.get(token) ?? 0) + 1);
    for (const layer of own(token)) {
      token.removeChild(layer);
      layer.destroy();
    }
  }

  /**
   * Just under the token's status icons, bars and label; on top if none of them is found.
   * Index 0 put the layer behind the artwork in Foundry 14.364.
   */
  function insertionIndex(token) {
    const found = [token.effects, token.bars, token.tooltip, token.nameplate]
      .map((child) => token.children.indexOf(child))
      .filter((i) => i >= 0);
    return found.length ? Math.min(...found) : token.children.length;
  }

  /** A child of the placeable follows position only, so copy rotation, size and hidden state. */
  function sync(token) {
    const doc = token.document;
    const w = token.w ?? doc.width * gridSize();
    const h = token.h ?? doc.height * gridSize();
    for (const layer of own(token)) {
      layer.position.set(w / 2, h / 2);
      layer.width = w;
      layer.height = h;
      layer.angle = doc.lockRotation ? 0 : doc.rotation;
      layer.alpha = layer.ptaOpacity * (doc.hidden ? 0.4 : 1);
    }
  }

  async function render(token) {
    clear(token);
    const ticket = generation.get(token);
    const look = readAppearance(token.document);
    if (!look) return;
    const wanted = ORDER.filter((kind) => look[kind]);
    const textures = await Promise.all(wanted.map(async (kind) => {
      try {
        return await loadTexture(look[kind]);
      } catch (err) {
        warn(look[kind], err);
        return null;
      }
    }));
    if (token.destroyed || generation.get(token) !== ticket) return;
    let index = insertionIndex(token);
    wanted.forEach((kind, i) => {
      if (!textures[i]) return;
      const sprite = makeSprite(textures[i]);
      sprite.name = LAYER_PREFIX + kind;
      sprite.anchor.set(0.5, 0.5);
      sprite.eventMode = "none";
      sprite.ptaOpacity = look.opacity;
      token.addChildAt(sprite, index++);
    });
    sync(token);
  }

  return { render, sync, clear };
}
