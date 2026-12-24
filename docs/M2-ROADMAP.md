# M2 Roadmap (revision 2 — approved 2026-12-24; D-6 pending)

## Execution order

**M2.0 → G1 → M2.1 → M2.2 → M2.3 → M2.4**, then M2.5 only with separate approval.

- **M2.0 is mandatory.** It is the safety net for every later milestone and cannot be skipped.
- **G1** is a short smoke-test gate, not a milestone.
- **M2.1 before the data architecture:** it changes drawing and the Editor but not where data lives, so it can be rolled back to 0.1.1 safely; it settles the profile shape (`transform`) that presets will later store; and M2.2 depends on gate V1, which is not yet verified.

Every step is reviewed on its own and keeps the M1 checklist (M1-PLAN.md) passing.

## M2.0 — Safety net (mandatory)
- **Scope:** committed tests for HUD, Editor, flags and hook wiring with hand-written Foundry fakes; compatibility fixtures for C1–C5 (M2-DESIGN §6); fix T1 (Editor and renderer pick the same profile).
- **Depends on:** design approval (given). Implemented; awaiting review: M2.0-REPORT.md.
- **Files:** `tests/`, `scripts/foundry/editor.js`, `scripts/appearance/token-appearance.js`.
- **Acceptance:** behaviour unchanged; tests fail on a duplicated HUD button, a save without a grant, or lost unknown fields.
- **Tests:** unit; short smoke test in Foundry.
- **Risks:** fakes drift from Foundry.

## G1 — Early compatibility smoke test (before M2.1)
- **Scope:** real build, isolated world, one module at a time: tokenmagic, visage, token-layers, ATL (layer only). For each: frame and overlay visible, draw order, move/rotate, redraw after reload, no red errors. One look at a hex or gridless scene. Observe whether a duplicated token keeps the grant (D-6).
- **Why early:** a module that redraws or reorders token children would invalidate the renderer's insertion rule before more is built on it.
- **Not included:** ATL lighting, KCTG, performance, combinations (M2.4).
- **Exit:** results table. A renderer-level conflict stops M2.1 for an owner decision.

## M2.1 — Adjust and preview
- **Scope:** `transform`, HTML preview, field errors, missing-image warning, path rules of D-5 if approved.
- **Depends on:** M2.0, G1, D-3.
- **Files:** `storage/validate.js`, `appearance/token-appearance.js`, `foundry/layers.js`, `foundry/editor.js`, `styles/`, `lang/`.
- **Acceptance:** M1 tokens look identical untouched; adjustments follow move/rotate/resize/hide; nothing changes before Save; C1–C3 and C5 pass, C3 also in Foundry (V2).
- **Tests:** unit (defaults, clamping, offset maths, path rules); manual.
- **Risks:** offset with rotation; preview differs from canvas; rollback shows unscaled layers.

## M2.2 — Library storage and inheritance
- **Scope:** world setting, `resolveAppearance`, three token modes, global default, redraw on library change (with the fallbacks of §3).
- **Depends on:** M2.1; D-1, D-2; **gate V1 before implementation**.
- **Files:** new `appearance/resolve.js`, `storage/library.js`, `foundry/settings.js`; `main.js`, `editor.js`, `flags.js`.
- **Acceptance:** M1 custom and cleared tokens unchanged; inherited tokens update on GM and player; a player cannot write the library; C4 passes.
- **Tests:** unit (fallback chain, bad library data kept); two-client manual.
- **Risks:** propagation differs from assumption; redraw cost with many tokens.

## M2.3 — Preset management and actor assignment
- **Scope:** restricted window: create, duplicate, edit, delete, assign, "save token look as preset".
- **Depends on:** M2.2; **blocked until gate V3 passes**.
- **Files:** new `foundry/preset-manager.js`; `appearance/profiles.js`, `lang/`, `styles/`.
- **Acceptance:** linked and unlinked tokens of an assigned actor inherit; duplicate actor does not; delete falls back to global and reports assignments; players see no management UI.
- **Tests:** unit (library operations); two-client manual.
- **Risks:** actor identity; concurrent GM edits.

## M2.4 — Hardening
- **Scope:** repeat G1 modules and combinations with the finished build, duplication and grant behaviour, performance with many tokens.
- **Depends on:** M2.3.
- **Files:** `docs/`; fixes as separate reviewed changes.
- **Acceptance:** results table; no claim beyond it.
- **Risks:** ATL lighting unresolved; KCTG untested.

## M2.5 — Rules with manual states (separate approval)
- **Scope:** overlay registry, token `state` flag, stateless rule evaluation, compose over static appearance, one quick-rule template.
- **Depends on:** M2.3; D-4, D-7, D-8; gate V4.
- **Files:** `rules/` (reuse), new `foundry/state.js`, `layers.js`, `editor.js`.
- **Acceptance:** set and clear give the same result on all clients, survive reload, clean up with the token, write no artwork.
- **Tests:** unit (composition, no engine memory); two-client manual including simultaneous writes.
- **Risks:** direct flag writes by owners; rule authoring complexity.

## Deferred
HP/status rules (Project FU research), reactions and animation (handoff M3), per-field inheritance, extra layers (schema v2), video, asset library and external sources, artwork replacement, socket-mediated permissions, shared design tokens from `claude/shared-source-phase1`.

## Owner decisions
D-0 to D-5, D-7 and D-8 are approved; D-6 is pending until after G1 (M2-DESIGN.md §12). Each milestone still stops for review. Gates: V0 (G1) before M2.1, V2 before releasing M2.1, V1 before M2.2, V3 before M2.3, V4 before M2.5.
