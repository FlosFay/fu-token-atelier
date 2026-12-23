# M2 Design Proposal — Prismatic Token Atelier (revision 2)

Status: **proposal, not approved.** Nothing here is implemented. Sections are separated into confirmed facts (§1), proposed design (§2–§10), assumptions and verification gates (§11), and owner approval (§12).

## 1. Confirmed facts

**F-source** — 14.364 `foundry.mjs` extracts supplied by the owner (not stored in this repository):

| ID | Fact | Source |
| --- | --- | --- |
| F1 | `draw()` destroys all children of a placeable, then fires `draw<Document>`; `destroy<Document>` fires before PIXI destroy | `PlaceableObject`, lines 54311–55930 |
| F2 | A hidden placeable is not visible to a non-GM who is not its author | `PlaceableObject#isVisible` |
| F3 | `ApplicationV2` supports actions, form config and tabs | lines 29918–32097 |
| F4 | `FilePicker.implementation`, `type`, `current`, `callback`, static `browse(source, target, options)`; browsing returns early without `FILES_BROWSE` | lines 32710–33869 |

**F-docs** — official API pages, Version 14. The pages show **14.371**, newer than the 14.364 target, so each still needs a runtime check.

| ID | Fact | Source |
| --- | --- | --- |
| F5 | `game.settings.register / registerMenu / get / set`; a `world` setting applies to everyone | [ClientSettings](https://foundryvtt.com/api/classes/foundry.helpers.ClientSettings.html) |
| F6 | A setting may define `onChange`, run when its value changes (parameters and which clients run it are not described) | [SettingConfig](https://foundryvtt.com/api/interfaces/foundry.types.SettingConfig.html) |
| F7 | `SETTINGS_MODIFY`: `defaultRole` 3 (Assistant GM), `requiredRoles` [4] (Gamemaster) | [USER_PERMISSIONS](https://foundryvtt.com/api/variables/CONST.USER_PERMISSIONS.html) |
| F8 | `Setting` is a document; its update events occur for all connected clients. The page does not state who may write one | [Setting](https://foundryvtt.com/api/classes/foundry.documents.Setting.html) |
| F9 | A token has `actorId`, `actorLink`, `delta`, `flags`; `token.actor` is the world actor when linked and a synthetic actor built from the delta when unlinked | [BaseToken](https://foundryvtt.com/api/classes/foundry.documents.BaseToken.html), [TokenDocument](https://foundryvtt.com/api/classes/foundry.documents.TokenDocument.html) |

**F-runtime** — owner tests on 14.364 (M1): token flag writes sync GM ↔ player and redraw without reload; a non-owner write is rejected; layers survive reload and scene switch.

**F-code** — run in Node against the Build 0.1.1 code (logic only, not Foundry): see §6.

## 2. Proposed architecture

```
 world setting: library ──┐
   (global, presets,      ├─► resolveAppearance ─► static appearance ─┐
    assignments)          │                                           ├─► compose ─► LayerRenderer
 token flag: config ──────┘                                           │
 token flag: state (M2.5) ─► evaluate rules (no local memory) ────────┘
```

Extend the M1 files, no rewrite. Pure logic stays free of Foundry. The renderer receives one resolved description and writes no documents. Rules never write artwork.

## 3. Configuration ownership and world settings (D-1)

| Data | Proposed home | Written by |
| --- | --- | --- |
| Global default, presets, actor → preset assignment | World setting `library` (`config: false`) | Users with `SETTINGS_MODIFY` |
| Token appearance | Token flag, as today | GM, or owner with grant |

```json
{ "schemaVersion": 1, "global": null,
  "presets": { "<id>": { "name": "…", "appearance": {} } },
  "assignments": { "<actorId>": "<presetId>" } }
```

| Question | Answer | Evidence level |
| --- | --- | --- |
| Which API and permission govern writes? | `game.settings.set`; the capability is `SETTINGS_MODIFY`, held by default from Assistant GM up | API F5, F7. That the server enforces it for module settings: **assumption** |
| Can others get it? | Role permissions are configurable, so a world could lower it below Assistant GM. The library would then be writable by those roles | **Inference** from F7 |
| Can players read it? | Expected yes: a world setting applies to everyone | **Assumption** (gate V1). Never store secrets in it |
| How do updates reach other clients? | Expected: the Setting document update reaches all clients and `onChange` runs on each | F6 and F8 separately; the combination is **assumption** (V1) |
| Can a client redraw afterwards? | Redrawing every placeable already works in M1 (`canvas.tokens.placeables` + renderer). Only the trigger is unproven | Runtime + V1 |

**Fallback if propagation does not behave as expected**, tried in order:
1. Listen to the document hook for settings (`updateSetting` / `createSetting`, names unverified).
2. Module socket message "library changed" (needs `"socket": true`; the sender does not receive its own message).
3. No live update: clients pick up the library on the next scene draw or reload, stated in the UI. This always works because `drawToken` reads current data.

If V1 fails in a way fallbacks 1–2 cannot fix, M2.2 stops for an owner decision.

**Why a world setting:** an actor flag is writable by the actor's owner, and one preset affects every token of that actor, including tokens the GM never granted. **Costs:** assignments do not travel with actor export or compendiums; concurrent edits to one setting are last-write-wins. **Alternative:** actor flags (portable, weaker control). The resolver takes plain objects, so the choice does not change the logic.

"GM only" in the preset UI means the UI is restricted; the real boundary is Foundry's `SETTINGS_MODIFY` (if V1 confirms it). This adds a new data owner and does not change the M1 token permission model.

## 4. Inheritance and fallback

**Changed in revision 2:** no `INHERIT` or `DISABLED` entries are written to token data (§6 shows Build 0.1.1 cannot handle them safely). The three modes use shapes 0.1.1 already writes:

| UI mode | Stored in the token flag | Result |
| --- | --- | --- |
| Use inherited | `appearanceProfiles: []` (or no flag) | actor preset → global → nothing |
| Custom | one `OVERRIDE` profile with images | that appearance |
| None | one `OVERRIDE` profile with `frame` and `overlay` null | nothing |

- Switching from Custom to Use inherited discards the token's custom values (confirm in the UI).
- Whole appearance is inherited, not single fields (D-2).
- Missing preset → global. A missing image skips that layer only; it does not pull the inherited one.
- M1 data needs no rewrite. A token cleared in M1 is "None".
- A new `resolveAppearance` does this. `resolveConfig` stays for rule lists only (audit T3).
- In Build 0.1.1 an inherited token shows nothing (0.1.1 has no library).

## 5. Visual customization

Optional profile field; absent means exactly M1:

```json
"transform": { "frame":   { "scale": 1, "x": 0, "y": 0, "opacity": 1 },
               "overlay": { "scale": 1, "x": 0, "y": 0, "opacity": 1 } }
```

`x`, `y` are fractions of token size; offsets rotate with the token (D-3). Effective opacity = profile × layer × hidden factor. Scale 0.1–3, offset −1..1, clamped on read. An invalid `transform` falls back to defaults without quarantining the profile. Layer order is unchanged.

## 6. Backward compatibility with Build 0.1.1

Results from running the 0.1.1 logic in Node:

| Input | 0.1.1 behaviour |
| --- | --- |
| Profile with `transform` (incl. unknown nested keys), edit and save | **Preserved** (the profile object is copied whole). Not drawn: layers show unscaled |
| Same, "Clear images" and save | `transform` **remains** and would apply to the next image in the new version |
| `transform` of the wrong type | Accepted and kept (not validated) |
| Profile with `inherit: "DISABLED"` or `"INHERIT"`, then save | **Adds a second profile**; the Editor shows the first, the renderer draws the second |
| Unknown top-level key | Not in the loaded config |
| `schemaVersion: 2` | Treated as newer: draws **nothing**, save refused, stored data untouched |

Answers:
- **Opening** never writes. **Saving in the new Editor** must copy the existing profile and nested unknown keys (spread, not rebuild).
- **Returning to 0.1.1:** custom frames still show, without adjustments; inherited tokens show nothing; editing keeps `transform`.
- **Migration:** not needed for an optional field. Not verified: how a real `setFlag` merges the saved object (assumption: arrays are replaced whole).
- **Future versioning:** stay on version 1 while changes are additive and safe under the table above. A breaking change (e.g. a `layers[]` list) bumps to 2 with a migration; rollback to 0.1.1 then shows nothing but loses nothing. Back up the world before such an upgrade.

**Required compatibility tests** (automated on fixtures, then once in Foundry):

| ID | Steps | Pass |
| --- | --- | --- |
| C1 | M1 data → new → save → reload new | Same look; no extra profiles; grant unchanged |
| C2 | M1 data → new → save with `transform` → 0.1.1 | 0.1.1 shows the images unscaled, no errors, can edit |
| C3 | New data with `transform` and an unknown nested key → 0.1.1 → save → new | `transform` and the key identical |
| C4 | Inherited and None tokens → 0.1.1 → save → new | One profile at most; mode as expected |
| C5 | 0.1.1 clear on a `transform` token → new | The new Editor shows the leftover adjustment and offers reset |

If C3 fails in Foundry, `transform` moves to its own flag key (`flags.<id>.adjust`), which 0.1.1 never writes.

## 7. Asset validation and paths

| Level | Question | Method | Limit |
| --- | --- | --- | --- |
| Format | Does the string look like an allowed image path? | Text and extension check | A renamed or broken file passes; extension-less URLs fail |
| Existence | Is there such a file? | `FilePicker.browse` (F4) | Needs `FILES_BROWSE`; not for external URLs |
| Loading | Can this client decode it? | Preview `<img>`; canvas uses `PIXI.Assets.load` | An `<img>` can load where a WebGL texture cannot (e.g. cross-origin rules) |
| Accessibility | Can **every** client load it? | Cannot be checked from one client | Renderer skips the layer and warns there |

**D-5, "local path" (proposed definition)** — a relative path as returned by the server file picker: no URL scheme (`http:`, `https:`, `data:`, `blob:`, `file:`), not starting with `//` or `/`, no backslash, no `..` segment, allowed image extension.

| Case | Non-GM in Editor | GM in Editor |
| --- | --- | --- |
| Local path | accept | accept |
| `http(s)` URL | reject; an unchanged value already set may be kept | accept with a notice that every client contacts that host |
| Other scheme, `..`, wrong extension | reject with a field error | same |

Hosting that serves uploads as `https` URLs (S3 storage, some hosting services) would be blocked for players by this rule; the owner should know before approving (D-5).

**This is not a security boundary.** An owner can write any string to the token flag outside PTA. The restriction only prevents mistakes in the Editor. Paths are only used as image sources and input values, never inserted as HTML.

## 8. Editor UX

One window: mode selector (inherited / custom / none), preview, frame, overlay, collapsed "Adjust", GM grant checkbox, Reset and Save. Fields are editable only in Custom. The preview is HTML inside the window, changes nothing before Save, and is an approximation. Errors appear beside the field. Presets are managed in a separate restricted window (`registerMenu`).

## 9. Actor identity for preset assignment

Proposed key: the token's stored **`actorId`** (the world actor it was created from), not `token.actor.id` or its UUID.

| Case | Behaviour |
| --- | --- |
| Linked token | `actorId` = world actor |
| Unlinked token | `actorId` = base world actor; the synthetic actor has a per-token UUID and is **not** used (that `actorId` is the base actor is assumption V3) |
| Prototype token | No role in assignment; tokens inherit through `actorId`. Whether prototype flags copy to placed tokens is assumption V3 |
| Compendium actor | Assignable only after import to the world; the import has its own id (V3) |
| Duplicated actor | New id, not assigned; falls back to global. The manager may offer "copy assignment" later |
| Deleted or missing actor, or no `actorId` | Global default |
| Actor re-created with the same id (keep-id import) | Old assignment applies again |

Ids are unique only within one world; assignments do not move between worlds. **M2.3 is blocked until V3 passes.**

## 10. Rules and shared state (M2.5, design only)

The current engine keeps `active`, `fired` and hysteresis memory in each client. **It cannot by itself give the same result on all clients or survive a reload.**

| Option | Persistence | Write permission | Sync | Cleanup | Concurrent writes |
| --- | --- | --- | --- | --- | --- |
| **Token flag `state`** | With the token | Foundry document permission (owner or GM) | Verified path (`updateToken`) | Deleted with the token; copied with a duplicate | Per token; separate keys reduce clashes |
| World setting store | Yes | `SETTINGS_MODIFY`; players cannot trigger | V1 | Orphans after token deletion | One shared object, last write wins |
| Socket messages | None; late joiners miss them | None enforced | Needs live clients | Manual | No authority without a GM relay |

**Recommendation:** token flag `state: { manual: { "<name>": true } }`, kept apart from `config`.
- Each client **derives** the visuals from replicated data: evaluate every rule against the current snapshot (`evaluateRule` + `composeVisualState`), not from engine memory, on `drawToken` and `updateToken`.
- Clearing removes the key (`unsetFlag`); reload shows the same state.
- M2.5 limits: `PRIORITY` policy only; no hysteresis, `ONCE`, cooldown or reactions.
- Object keys merge independently (assumption V4).
- Who may trigger in the UI is D-7. As with appearance, an owner can write the flag directly.
- Also needed first: an overlay registry, because rules use `overlayId` and nothing maps it to an image (D-4).

## 11. Assumptions and verification gates

| Gate | Verify on 14.364 (two clients) | Blocks |
| --- | --- | --- |
| V0 | Early smoke test with the real build (roadmap G1) | M2.1 |
| V1 | World setting: player read, player write rejected, `onChange` on both clients, redraw after it, behaviour if role permission is lowered | M2.2 |
| V2 | Real `setFlag` results for C2–C4 (arrays replaced, nested keys kept) | M2.1 release |
| V3 | `actorId` on linked/unlinked tokens; prototype flags; compendium import; duplication | M2.3 |
| V4 | Two clients writing different `state` keys; `unsetFlag` of one key | M2.5 |

Also unconfirmed (not gating): `lockRotation`, hex/gridless sizing, `FilePicker` Browse reported separately, Project FU 5.0.0-rc.2 data paths (deferred work only). ATL lighting remains unresolved.

## 12. Owner Approval Required

| ID | Decision | Recommendation |
| --- | --- | --- |
| D-0 | Approve this design and the roadmap order | — |
| D-1 | Presets and assignments in a world setting or actor flags | World setting, subject to V1 |
| D-2 | Inherit whole appearance or per field | Whole |
| D-3 | Offsets rotate with the token | Yes |
| D-4 | Overlay registry before rules | Yes, inside M2.5 |
| D-5 | Players limited to local paths in the Editor (§7, including the hosting caveat) | Yes, as input hygiene only |
| D-6 | Duplicated token keeps the owner grant | Decide after G1 observation |
| D-7 | Who may set manual states | GM and granted owners |
| D-8 | Shared state in token flags | Yes, needed only for M2.5 |

**Blockers:** M2.3 by V3. M2.2 by V1. M2.5 by separate approval, V4 and D-4/D-7/D-8.
