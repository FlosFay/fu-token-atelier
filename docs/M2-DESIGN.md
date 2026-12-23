# M2 Design Proposal — Prismatic Token Atelier

Status: **proposal, awaiting owner review.** Nothing here is implemented. Items marked (D-n) need an owner decision.

## 1. Evidence: facts and assumptions

**Source facts** (14.364 `foundry.mjs` extracts supplied by the owner; not stored in this repository):

| Fact | Source |
| --- | --- |
| `draw()` destroys all children of a placeable, then fires `draw<Document>`; `destroy<Document>` fires before PIXI destroy | `PlaceableObject`, lines 54311–55930 |
| A hidden placeable is not visible to a non-GM who is not its author | `PlaceableObject#isVisible` |
| `ApplicationV2` supports actions, a form config, and tabs (`static TABS`, `changeTab`) | lines 29918–32097 |
| `FilePicker.implementation`, `type`, `current`, `callback` | lines 32710–33869 |

**Official API pages** (Version 14; the site showed 14.371, newer than the 14.364 target):

- [`ClientSettings`](https://foundryvtt.com/api/classes/foundry.helpers.ClientSettings.html): `register`, `registerMenu` (with `restricted` for GM), `get`, `set`; `world` scope applies to everyone.
- [`Actor`](https://foundryvtt.com/api/classes/foundry.documents.Actor.html) and [`TokenDocument`](https://foundryvtt.com/api/classes/foundry.documents.TokenDocument.html): `getFlag`/`setFlag`; `token.actor` is the world actor for linked tokens and a synthetic actor for unlinked ones.

**Assumptions (not confirmed):** world settings are writable only by GM-level users; `updateSetting`/setting `onChange` reaches every client; `updateActor` can drive repaint; prototype-token flags copy to placed tokens. Each is a test item in the milestone that needs it.

## 2. Architecture

```
          sources (documents)                    pure logic                     Foundry adapter
 world setting: library ─┐
   (global, presets,     ├─► resolveAppearance ─► static appearance ─┐
    actor assignments)   │                                           ├─► compose ─► LayerRenderer ─► PIXI children
 token flag: config ─────┘                                           │
 events/snapshot ──────────► RuleEngine ─────► rule visual state ────┘
                                (M2.5)
```

Principles: extend the M1 files, no rewrite; pure logic stays free of Foundry; the renderer receives one resolved description and writes no documents; rules never write documents.

## 3. Configuration ownership (D-1, replaces old open item D-01)

| Data | Proposed home | Who writes |
| --- | --- | --- |
| Global default, presets, actor → preset assignment | World setting `library` (`config: false`) | GM |
| Token mode and custom appearance | Token flag (as today) | GM, or owner with grant |

```json
{ "schemaVersion": 1, "global": null,
  "presets": { "<id>": { "name": "…", "appearance": { } } },
  "assignments": { "<actorId>": "<presetId>" } }
```

**Why:** an actor flag is writable by the actor's owner, and a preset affects every token of that actor, including tokens the GM never granted. A world setting keeps presets under GM control without sockets or a new permission model.
**Cost:** assignments do not travel with an actor export or compendium, and one setting holds all presets (concurrent GM edits: last write wins).
**Alternative:** actor flags — portable, but weaker control. `resolveAppearance` takes plain objects, so this choice does not affect the logic.

## 4. Inheritance and fallback

Each token has one of three modes, mapped to the existing `inherit` values:

| UI | Stored | Result |
| --- | --- | --- |
| Use inherited | no own profile, or `INHERIT` | actor preset → global default → nothing |
| Custom | `OVERRIDE` | token's own appearance |
| None | `DISABLED` (or M1 cleared profile) | nothing |

- **Whole appearance** is inherited, not single fields (D-2). Per-field mixing can come later.
- A missing preset (deleted, bad id) falls back to global. A missing image skips that layer only (M1 behaviour); it does **not** pull the inherited image.
- **M1 data:** a saved profile is "Custom" and renders as today. A cleared one stays "None"; the Editor offers "Use inherited". Nothing is rewritten on load.
- `resolveAppearance` is a small new function. `resolveConfig` is kept for rule lists; it is not used for appearance because of audit T3.
- Presets: create, duplicate, rename, edit, delete (GM). Delete shows the number of assigned actors and removes the assignments.

## 5. Visual customization

Add an optional field to the profile; absent means exactly M1:

```json
"transform": { "frame":   { "scale": 1, "x": 0, "y": 0, "opacity": 1 },
               "overlay": { "scale": 1, "x": 0, "y": 0, "opacity": 1 } }
```

- `x`, `y` are fractions of token size, so they survive resizing. Proposed: offsets rotate with the token (D-3).
- Effective opacity = `profile.opacity × transform.opacity × hidden factor`.
- Ranges: scale 0.1–3, offset −1..1, clamped on load and save.
- Order stays overlay below frame, both under status icons/bars/label.
- Future layers: the renderer takes an ordered list internally; storage gets a `layers[]` field only when a real need appears (that step would be schema v2 with a migration).

## 6. Asset management

- Keep the path string returned by the FilePicker; never copy or move files.
- Still images only, as in M1. Video is deferred.
- Validation: extension check (M1) plus an actual load in the preview; show the error beside the field.
- Missing asset at render: skip the layer; warn the GM once per path.
- Organization (favourites, asset library, external browser from handoff OQ-05): deferred.

## 7. Editor UX

One window, no tabs for the first step:

```
[ Token name ]
Appearance: (•) Use inherited: "Guard preset"  ( ) Custom  ( ) None
┌ preview ┐   Frame   [path……] [browse]
│ token + │   Overlay [path……] [browse]
│ layers  │   ▸ Adjust (scale / position / opacity)   ← collapsed
└─────────┘   [ ] Allow owner to edit                 ← GM only
                                   [Reset] [Save]
```

- Fields are editable only in Custom mode.
- **Preview is HTML inside the window** (token image with positioned images), so nothing on the canvas or in documents changes before Save. It is an approximation: no lighting or other modules' effects.
- Closing discards changes. Errors appear next to the field and as a notification on save.
- Preset management is a separate GM-only window (`registerMenu`, `restricted`).

## 8. Rules and dynamic appearance (M2.5+)

- Static appearance is the base. The rule state is a temporary layer on top, computed on each client, never saved to the token.

| Visual state | Effect on the static appearance |
| --- | --- |
| `base.profileId` | replaces it with that preset/profile |
| `frame` | replaces the frame |
| `layers` `ENABLE_OVERLAY` | adds an overlay; `DISABLE_OVERLAY` suppresses it |

- When a rule stops matching, the static result returns by recomposition; there is nothing to restore.
- Needed first: an **overlay registry** (ID → path, order) so `overlayId` means something (D-4).
- First event source: `MANUAL_TRIGGER` only, which needs no system knowledge. HP and status come later through an isolated adapter, after research confirms Project FU paths.
- Divergence between clients (audit T6): start with `PRIORITY` policy, no hysteresis-dependent or `ONCE` behaviour in the UI, until shared state is designed.
- `PLAY_ANIMATION` / `SHOW_EFFECT` stay unmapped until handoff M3.

## 9. Permissions and security

- Unchanged model (option A). Token mode and custom appearance follow the M1 check; presets, global default and assignments are GM only.
- A granted player may switch their token between inherited, custom and none.
- Accepted limit stays: an owner can write the token flag outside PTA. Readers must therefore keep validating and clamping everything.
- Paths are only ever assigned to image sources and input values, never inserted as HTML. An owner can point a path at an external URL, which other clients would load (D-5: restrict non-GM to local paths in the Editor? This would not stop direct writes).
- Copying a token copies its grant (audit T8): test, then decide (D-6).

## 10. Storage and migration

- Token data stays `schemaVersion: 1`; `transform` is an optional addition that Build 0.1.1 ignores and preserves on edit. **Verify with a test before release.**
- The library setting has its own `schemaVersion`, loaded with the same never-throw, never-drop approach as `loadConfig`.
- No bulk migration and no write on load.

## 11. Compatibility strategy

- Foundry calls stay in `scripts/foundry/` and `main.js`; each new API is listed with its evidence level.
- Own only `pta-layer:` children and the `prismatic-token-atelier` flag/setting namespace; never edit token or actor artwork.
- No hard dependency on any system or module. Future integrations plug in as event adapters that emit the existing event shape; no public API is promised yet.
- Module compatibility is claimed only after a test with the real build. ATL lighting stays an unresolved limitation.
