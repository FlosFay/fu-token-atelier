# M1 implementation plan (conditional release)

Status: **M1 COMPLETE**. Acceptance passed: Build 0.1.1 (code commit `b96922d`) and the closeout documents were reviewed (2026-12-24). Known limitations below remain.

## Built
| Part | File |
|---|---|
| Edit rules and permission check at save time | `scripts/appearance/token-appearance.js` |
| Layers (child of the token; rotation, size, hidden sync; cleanup) | `scripts/foundry/layers.js` |
| Flag storage `flags.prismatic-token-atelier.config` | `scripts/foundry/flags.js` |
| Token HUD button, Editor | `scripts/foundry/hud.js`, `editor.js` |
| Hook wiring | `scripts/main.js` |

Limits: still images only; one Frame and one Overlay per token; one shared opacity; no Actor preset / global inheritance in the UI yet; square grid assumed for size; no scale or offset control.

## Foundry runtime results (manual, by the project owner, isolated test world, 14.364, GM + player clients)

| Area | Result | Notes |
| --- | --- | --- |
| Layer order | PASS (0.1.1) | Above the token artwork, HP bar not covered. 0.1.0 failed: drawn behind the artwork. |
| Move, rotate, hide, resize | PASS | Reported on 0.1.0; 0.1.1 changed only the layer order. |
| F5 reload | PASS | |
| Scene switch, two tokens | PASS | No swapped or duplicated images. |
| Cleanup | PASS | Clear + Save removes layers; deleting a token closes its Editor. |
| HUD lifecycle | PASS | One button after repeated open/close. |
| GM -> Player sync | PASS | No reload, no errors reported. |
| Player -> GM sync | PASS | |
| Permission grant / revoke | PASS | No button without grant; revoke while the Editor is open blocks Save. |
| Observer | PASS | Foundry itself does not let an Observer open the Token HUD. |
| Hidden token | PASS | Player does not see the layers. |
| Module disabled | PASS | Token artwork unchanged, layers gone. Document data was not diffed. |

## Unit tests (Node, mocked data; separate from the runtime results)
34/34 pass. They do not exercise Foundry.

## APIs without source evidence
The related behaviour passed at runtime, which is not source confirmation: `PIXI.Assets.load`, `foundry.applications.api.ApplicationV2`, `token.w/h`, ordering through `token.effects/bars/tooltip/nameplate`.
No source and no separate runtime report: `foundry.applications.apps.FilePicker` (Browse button), `.col.left` in the HUD template (falls back to the HUD root), `TokenDocument.lockRotation`.

## Known limitations / deferred verification
- ATL lighting does not work on V14 in testing; cause unknown. ATL V14 compatibility is not confirmed.
- KCTG Token Rings untested.
- tokenmagic, visage, token-layers and ATL were tested with the R-02 probe only, not with the real build.
- Still images only; one Frame and one Overlay per token; one shared opacity; no Actor Preset UI; no scale or offset control; square grid assumed.
- An owner can write the token flag outside PTA (approved option A).
