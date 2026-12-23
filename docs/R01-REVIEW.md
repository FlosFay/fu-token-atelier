# R-01 source review (Foundry 14.364, `/scripts/foundry.mjs`)

Line numbers refer to the installed build. Foundry source itself is not stored in this repo.

| Class | Lines |
| --- | --- |
| `ApplicationV2` | 29918-32097 |
| `HandlebarsApplicationMixin` | 32132-32417 |
| `FilePicker` | 32710-33869 |
| `TokenHUD` | 97568-97947 |

## Confirmed from source
- `TokenHUD extends HandlebarsApplicationMixin(BasePlaceableHUD)`; its single part is `root: true`, template `templates/hud/token-hud.hbs`.
- Application hooks are called once per class in the inheritance chain, e.g. `renderTokenHUD(app, element, context, options)` and `closeTokenHUD(app, options)`.
- `close` runs `_tearDown` first (element removed), then fires the hook. Do not read `app.element` in a close handler.
- On re-render a root part keeps the outer element and replaces its children. Listeners added to the outer element would stack; attach them to the injected control.
- `FilePicker`: use `FilePicker.implementation`; constructor options `current`, `type`, `callback`, `field`; `callback(path, picker)`. Static `browse(source, target, options)` lists files.

## Design consequences
- Pair HUD setup and teardown by the `app` instance, never by token UUID (matches the runtime finding).

## Not covered yet
- `BasePlaceableHUD` (why the UUID is gone on close) and `Token` / `PlaceableObject` rendering and destroy paths (needed for R-02). Run `tools/find-source-macro.js`.

# R-02 source findings (`PlaceableObject` 54311-55930, `BasePlaceableHUD` 97068-97473)

- `draw()` calls `_clear()`, which removes and destroys **all** children. A PTA layer must be re-added on `drawToken`, and no reference or ticker may outlive the destroyed layer.
- `draw()` also closes the HUD when it is bound to that object.
- `destroy()` fires `destroyToken` (`destroy{documentName}`) before the PIXI destroy.
- Incremental updates fire `refreshToken(object, flags)`.
- HUD close: `_onClose` clears the bound object before `closeTokenHUD` runs. This explains the null UUID.
- The `Token` class itself was not captured, so artwork (mesh) replacement is still unverified.
