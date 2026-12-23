# M1 implementation plan (conditional release)

Status: build 0.1.0 written, tested with mocks only. **Not yet run in Foundry. M1 not complete.**

## Built
| Part | File |
|---|---|
| Edit rules and permission check at save time | `scripts/appearance/token-appearance.js` |
| Layers (child of the token; rotation, size, hidden sync; cleanup) | `scripts/foundry/layers.js` |
| Flag storage `flags.prismatic-token-atelier.config` | `scripts/foundry/flags.js` |
| Token HUD button, Editor | `scripts/foundry/hud.js`, `editor.js` |
| Hook wiring | `scripts/main.js` |

Limits: still images only; one Frame and one Overlay per token; one shared opacity; no Actor preset / global inheritance in the UI yet; square grid assumed for size; no scale or offset control.

## APIs used without source or runtime evidence
`PIXI.Assets.load`, `foundry.applications.api.ApplicationV2` and `foundry.applications.apps.FilePicker` namespace paths, `.col.left` in the HUD template (falls back to the HUD root), `TokenDocument.lockRotation`, `token.w/h`, layer order (inserted before `token.effects/bars/tooltip/nameplate`, else on top).

## Test checklist (isolated test world)
Remove `tools/r04-probe` (same module id) and disable `pta-r02-probe` first.

1. Module loads with no red error.
2. GM: HUD shows the gem button; Editor opens; pick a Frame and Overlay; Save.
3. Layers appear above the artwork and below bars/nameplate. Move, rotate, resize, hide.
4. F5 reload and scene switch: layers return, not duplicated. Two tokens stay independent.
5. Clear images + Save removes layers. Deleting a token closes its Editor.
6. HUD lifecycle: open/close repeatedly and switch tokens; one button only.
7. GM -> Player sync: GM saves, the player client updates without reload.
8. Policy: owner without grant sees no button; with grant can edit; revoke while the player's Editor is open, then Save is refused.
9. Observer (not owner): no button, even when the grant is on.
10. Hidden token: player sees no layer.
11. Disable the module: original artwork and token data are unchanged.
