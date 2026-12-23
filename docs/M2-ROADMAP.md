# M2 Roadmap (proposal)

Each milestone is reviewed on its own: unit tests plus a manual test in an isolated world. All keep the M1 checklist (M1-PLAN.md) passing.

Order: **2.0 → 2.1 → 2.2 → 2.3 → 2.4**. 2.5 is a separate later gate. 2.1 comes first because it gives visible value without changing where data lives.

## M2.0 — Safety net
- **Scope:** commit tests for HUD, Editor, flags and hook wiring with fake Foundry objects; fix T1 (editor and renderer pick the same profile).
- **Depends on:** nothing.
- **Files:** `tests/`, `scripts/foundry/editor.js`, `scripts/appearance/token-appearance.js`.
- **Acceptance:** existing behaviour unchanged; new tests fail if a HUD button duplicates or a player saves without a grant.
- **Tests:** unit; short smoke test in Foundry.
- **Risks:** fakes can drift from Foundry. Dev-only dependency is not proposed; hand-written fakes.

## M2.1 — Adjust and preview
- **Scope:** `transform` (scale, offset, opacity per layer), HTML preview, field errors, warning for a missing image.
- **Depends on:** 2.0; decision D-3.
- **Files:** `storage/validate.js`, `appearance/token-appearance.js`, `foundry/layers.js`, `foundry/editor.js`, `styles/`, `lang/`.
- **Acceptance:** M1 tokens look identical without edits; adjustments follow move/rotate/resize/hide; preview changes nothing until Save; 0.1.1 → new → 0.1.1 keeps data.
- **Tests:** unit (clamping, defaults, offset maths); manual on square, plus a look at hex and gridless (report, not claim).
- **Risks:** offset + rotation maths; preview differs from canvas.

## M2.2 — Library storage and inheritance
- **Scope:** world setting, `resolveAppearance`, three token modes in the Editor, global default, repaint when the library changes.
- **Depends on:** 2.1; decisions D-1, D-2. Verify first: world-setting write permission and change propagation.
- **Files:** new `appearance/resolve.js`, new `storage/library.js`, new `foundry/settings.js`, `main.js`, `editor.js`, `flags.js`.
- **Acceptance:** M1 custom and cleared tokens unchanged; inherited tokens update on GM and player without reload; player cannot write the library.
- **Tests:** unit (fallback chain, bad library data kept); two-client manual.
- **Risks:** repaint cost with many tokens; old M1 cleared tokens showing "None" may surprise (documented).

## M2.3 — Preset management and actor assignment
- **Scope:** GM window: create, duplicate, edit, delete, assign to actor, "save token look as preset".
- **Depends on:** 2.2; verify actor identity for unlinked tokens.
- **Files:** new `foundry/preset-manager.js`, `appearance/profiles.js` (reuse), `lang/`, `styles/`.
- **Acceptance:** linked and unlinked tokens of an assigned actor inherit; delete falls back to global and reports assignments; players see no management UI.
- **Tests:** unit (library operations); two-client manual.
- **Risks:** compendium actors and duplicated actors; concurrent GM edits.

## M2.4 — Real-build coexistence and hardening
- **Scope:** run tokenmagic, visage, token-layers, ATL one at a time with the real build; token duplication and the owner grant (T8, D-6); performance check.
- **Depends on:** 2.3.
- **Files:** `docs/` (fixes only if found, as separate reviewed changes).
- **Acceptance:** a results table per module; no claim beyond it.
- **Risks:** ATL lighting stays unresolved; KCTG untested unless the owner wants it.

## M2.5 — Rules, manual trigger only (separate approval)
- **Scope:** overlay registry, compose rule state over static appearance, `MANUAL_TRIGGER`, quick-rule UI for one template.
- **Depends on:** 2.3; decision D-4.
- **Files:** `rules/` (reuse), new `foundry/rules-adapter.js`, `layers.js` (ordered layer list), `editor.js`.
- **Acceptance:** trigger shows and clears the same result on all clients, survives reload, writes no artwork.
- **Tests:** unit (composition); two-client manual.
- **Risks:** per-client engine state. A manual state must be stored somewhere shared — design in this milestone.

## Deferred
HP/status rules (needs Project FU research), reactions and animation (handoff M3), per-field inheritance, extra layers (schema v2), video assets, asset library and external sources, artwork replacement, socket-mediated permissions, shared design tokens from `claude/shared-source-phase1`.

## Decisions needed from the owner

| ID | Question | Recommendation |
| --- | --- | --- |
| D-1 | Presets and assignments in a world setting or actor flags? | World setting |
| D-2 | Inherit whole appearance or per field? | Whole |
| D-3 | Do offsets rotate with the token? | Yes |
| D-4 | Overlay registry before rules? | Yes, in 2.5 |
| D-5 | Limit non-GM editor paths to local files? | Yes (UI only) |
| D-6 | Should a duplicated token keep the owner grant? | Decide after testing |
