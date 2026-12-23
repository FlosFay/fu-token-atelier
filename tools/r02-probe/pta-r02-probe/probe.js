// Test instrument for R-02. Client-side only: never writes to any document.
const NAME = "pta-r02-layer";
const layers = new Set(); // every layer ever created, kept on purpose to find leaks
let enabled = false;

const log = (label, data) => console.log(`PTA-R02 ${label} ${JSON.stringify(data)}`);
const own = (token) => token.children.filter((c) => c.name === NAME);

function attach(token) {
  if (!enabled || own(token).length) return;
  const square = new PIXI.Sprite(PIXI.Texture.WHITE);
  square.name = NAME;
  square.tint = 0xff33cc;
  square.width = square.height = 30;
  token.addChild(square);
  layers.add(square);
}

function detach(token) {
  for (const layer of own(token)) {
    token.removeChild(layer);
    layer.destroy();
  }
}

function report(label = "report") {
  const tokens = canvas.ready ? canvas.tokens.placeables : [];
  const alive = [...layers].filter((l) => !l.destroyed);
  const data = {
    enabled, scene: canvas.scene?.id ?? null, tokens: tokens.length,
    created: layers.size, alive: alive.length, orphaned: alive.filter((l) => !l.parent).length,
    duplicated: tokens.filter((t) => own(t).length > 1).length,
    selected: (canvas.ready ? canvas.tokens.controlled : []).map((t) => ({
      uuid: t.document.uuid, children: t.children.length, textureSrc: t.document.texture.src
    }))
  };
  log(label, data);
  return data;
}

Hooks.on("drawToken", attach);
Hooks.on("destroyToken", detach);
Hooks.on("canvasTearDown", () => setTimeout(() => report("after-teardown"), 0));
Hooks.on("canvasReady", () => setTimeout(() => report("canvas-ready"), 500));

Hooks.once("ready", () => {
  globalThis.ptaR02 = {
    on() { enabled = true; canvas.tokens.placeables.forEach(attach); return report("on"); },
    off() { canvas.tokens.placeables.forEach(detach); enabled = false; return report("off"); },
    async redraw() { for (const t of [...canvas.tokens.controlled]) await t.draw(); return report("redraw"); },
    report
  };
  log("ready", { client: game.user.id });
});
