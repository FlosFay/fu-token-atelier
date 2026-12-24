# M2 Repository Audit — Prismatic Token Atelier

Audited: `main` at `1b8a589` (M1 COMPLETE, Build 0.1.1). Method: read the source; unit tests 34/34 (Node, mocked). No code was changed and nothing was run in Foundry for this audit.

## 1. Implemented and integrated in Foundry

Runtime results are the owner's M1 tests (M1-PLAN.md).

| Feature | Files |
| --- | --- |
| Token HUD button, per-app setup/teardown | `scripts/foundry/hud.js`, `scripts/core/hud-session.js` |
| Editor (frame, overlay, one opacity, GM grant, clear, save) | `scripts/foundry/editor.js` |
| Frame/overlay layers, rotation/size/hidden sync, cleanup | `scripts/foundry/layers.js`, `scripts/main.js` |
| Token flag read/write | `scripts/foundry/flags.js` |
| Permission check at save time | `scripts/core/permissions.js`, `scripts/appearance/token-appearance.js` |
| Validation, quarantine, read-only for newer data (on token data) | `scripts/storage/config.js`, `validate.js` |
| English / Thai strings, editor style | `lang/`, `styles/pta.css` |

## 2. Implemented, not integrated into Foundry

No Foundry-facing file imports these; they are exercised only by unit tests.

| Logic | File | Missing for integration |
| --- | --- | --- |
| Global → Preset → Token merge | `core/config-resolver.js` (`resolveConfig`) | Storage for global and preset data; UI |
| Profile edit/duplicate/delete/restore against a preset | `appearance/profiles.js` (only `createProfile`/`editProfile` with `preset = null` are used) | Preset storage and UI |
| Artwork fallback | `profiles.js` (`resolveArtwork`) | Artwork replacement is out of scope |
| Rule engine, conditions, hysteresis, priority | `rules/engine.js`, `conditions.js` | Event sources, snapshot builder, renderer mapping |
| Visual state and diff | `rules/visual-state.js` | A consumer |
| Quick rule templates | `rules/quick-rules.js` | UI |
| Event shapes, HP change to events | `events/events.js` | Foundry/system adapter |
| Schema migration runner | `storage/migrations.js` | No migrations exist (schema v1) |

## 3. Partially implemented

| Item | What exists | What is missing |
| --- | --- | --- |
| Appearance profile | Schema has `artwork`, `layerOrder`, `animationProfileId` | None of the three is used by the renderer; no scale/offset |
| `presetRef` | Stored, default `"actor"` | Never read |
| Rules in token data | `loadConfig` validates `rules[]` | Nothing evaluates them in Foundry |
| Overlay / effect / animation actions | Rules refer to `overlayId`, `effectId`, `animationId` | No registry defines what an ID draws. Profiles store overlays as **paths**, rules refer to **IDs** |
| Missing asset handling | Layer is skipped, `console.warn` | No feedback to the user |

## 4. Planned, not implemented

Actor presets and global defaults in Foundry; preset management UI; scale/offset/alignment; preview; extra layers; rule editor; Foundry and Project FU event adapters; animation/reactions (handoff M3); Project FU integration (handoff M4); asset library and external file sources.

## 5. Unknown / requires verification

| Item | Why it matters |
| --- | --- |
| World setting write enforcement, player read, change propagation (documented default permission: Assistant GM, M2-DESIGN §1) | Preset ownership design (gate V1) |
| Whether actor/prototype-token flags copy to newly placed tokens as expected | Preset and permission behaviour |
| Actor reference for unlinked tokens (`actor.id` vs synthetic actor) | Preset assignment key |
| `TokenDocument.lockRotation`, `.col.left`, `FilePicker` Browse | No source or separate runtime evidence |
| Project FU 5.0.0-rc.2 HP/status data paths and damage signal | Any system-driven rule |
| Behaviour on hex and gridless scenes | Size uses `token.w/h`; only the reported tests were run |
| Coexistence of the real build with tokenmagic, visage, token-layers, ATL | Tested with the R-02 probe only |

## 6. Storage as it is today

`TokenDocument.flags["prismatic-token-atelier"].config`:

```json
{ "schemaVersion": 1, "permission": "GM_ONLY", "presetRef": "actor",
  "appearanceProfiles": [ { "id": "<random>", "inherit": "OVERRIDE", "name": "Token appearance",
    "artwork": null, "frame": "path", "overlay": null, "layerOrder": 0, "opacity": 1, "animationProfileId": null } ],
  "rules": [], "quarantine": [] }
```

No world settings and no actor flags are used.

Two behaviours that constrain M2, both reproduced in Node during this audit:

1. **"Clear images" keeps the profile** (`frame: null, overlay: null, inherit: "OVERRIDE"`). Under inheritance, a cleared M1 token is an explicit "show nothing", not "inherit".
2. **`loadConfig` returns only known top-level keys.** A new top-level key would be ignored by the current reader. New fields should live inside a profile (profile objects are copied whole).

## 7. Technical debt

| # | Debt | Where | Effect |
| --- | --- | --- | --- |
| T1 | **Fixed in M2.0** (0.1.2). Was: Editor shows `appearanceProfiles[0]`; renderer picks the first profile not DISABLED/INHERIT | `editor.js` `_renderHTML`, `token-appearance.js` `own()` | Can disagree once inherit entries exist |
| T2 | No "selected profile" concept | schema | Needed before a token can hold more than one |
| T3 | `resolveConfig` merges by `sourceId ?? id`; the M1 profile has a random id and no `sourceId` | `config-resolver.js` | Used as is, a token profile would be **added beside** a preset profile, not override it |
| T4 | HUD, Editor, flags and hook wiring have no committed tests | `scripts/foundry/`, `main.js` | Only `layers.js` is covered; the rest was checked with a throwaway mock |
| T5 | Redraw only on the token's own flag change | `main.js` | Preset/global/actor changes would not repaint |
| T6 | Engine memory (hysteresis, activation order, ONCE) is per client and lost on reload | `engine.js` | Clients can diverge |
| T7 | Image check is by file extension only | `token-appearance.js` | Extension-less or wildcard paths are rejected; a broken file is accepted |
| T8 | Duplicating a token copies its flags, including the owner grant | Foundry document copy (assumed, not tested) | Grant may spread unnoticed |
| T9 | Saving over a `DISABLED` or `INHERIT` profile adds a second profile (reproduced in Node) | `token-appearance.js` `applyEdit` | Build 0.1.1 cannot safely handle such entries; M2 must not write them (M2-DESIGN §4, §6) |

## 8. Dependencies and conflicts

- Runtime dependencies: none. No Project FU, ATL or Sequencer code is referenced.
- Unmerged branch `claude/shared-source-phase1` (`fcee496`) adds `shared.config.json`, `shared.lock.json`, `styles/shared/tokens.css`. It branched from `e2eee25`, before `module.json` and `styles/pta.css` existed. No file overlap; adopting it needs a `module.json` styles entry and a decision on `pta.css` colours. Its visual test is recorded as not passed.
- `tools/r04-probe` uses the real module id and must never be installed with the build.
