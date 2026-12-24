# Technical decisions (2026-12-22)

Target: Foundry VTT 14.364, Project FU 5.0.0-rc.2

| ID | Decision |
| --- | --- |
| OD-1 | Must be tested alongside ATL in an isolated world (appearance, lighting, updates, cleanup). No ATL dependency. |
| OD-2 | V14 only. No V13 support or V13-only compatibility layers. |
| OD-3 | Inactive modules may be enabled in a separate test world only: baseline, one at a time, then combinations. Testing does not imply support. |
| OD-4 | A player may edit their own unlinked Token only if the GM enables it for that Token. Actor ownership alone is not enough; native Foundry permissions are preserved. |

Update mechanism for OD-4: **A, direct Token flag updates** (approved 2026-12-23).

## M1 gate: ACCEPTED (2026-12-24)

Build 0.1.1, code commit `b96922d`: accepted for the M1 scope. M1 is not marked COMPLETE until the closeout documents are reviewed. See "M1 acceptance" at the end.

### History: gate was BLOCKED (2026-12-22)

Waiting for reviewed V14 source and runtime evidence:

- R-01 (partial): TokenHUD / UI / FilePicker source and HUD lifecycle runtime checks
- R-02 (partial): coexistence and cleanup logs, TokenDocument before/after diffs
- R-04 (unverified): permission-check source and 2-client test matrix

Until then only platform-agnostic work proceeds (WP1–WP3 and the rule engine core are done).
`canEditToken` is the PTA policy layer only; native Foundry permission checks are not implemented yet.

## Research update (second report, 2026-12-22)

- R-01: `renderTokenHUD` works on 14.364 (root is a FORM, token UUID available). `closeTokenHUD` gives a null UUID, so teardown is bound at render time (`scripts/core/hud-session.js`).
- R-02: baseline only (no PTA layer present). `texture.src`, prototype artwork and token children unchanged. Rendering, cleanup and coexistence are still unproven.
- R-04: `setFlag` with an inactive scope is rejected. Permission results need the stub in `tools/r04-probe/`.
- Still waiting: R-01 source lines, R-02 cleanup and coexistence, R-04 two-client matrix, projectfu 5.0.0-rc.2 source (RQ-04).

## R-04 probe results, run 1 (owned linked token)

| Client | write | read | unset |
| --- | --- | --- | --- |
| GM (role 4) | ok | ok | ok |
| Player, owner (role 1) | ok | ok | ok |

- Only the writing client's console was captured, so two-client sync is not proven yet.
- Flag deletion arrives in `updateToken` as `{"__$OPERATOR$__": "ForcedDeletion"}`.
- Implication: native permission lets an owning player write this flag without any PTA grant. A PTA permission check in the UI cannot stop a direct `setFlag`.
- Still to test: owned unlinked, observer, non-owner, cross-client `received` lines.

Run 2: Player (role 1) writing a linked token they do not own (`isOwner: false`) is rejected by Foundry:
`User <name> lacks permission to update Token [..] in parent Scene [..]`. The flag stays unset.

Run 3: Player (role 1) writing their own unlinked token (`linked: false`, `isOwner: true`) succeeds. GM-side receipt not captured yet.

Run 3, GM side: the GM client received the Player's write (same eventId), so Player -> GM sync works.

### Recommendation for OD-4 (approved 2026-12-23)

A: direct Token flag updates. Verified: owner writes succeed (linked and unlinked), non-owner writes are rejected, Player -> GM sync works.
Limit: the PTA per-token permission is then enforced by the module UI only; an owning player can still call `setFlag`.
Not captured: GM -> Player receipt, Observer case.

## R-02 probe run 1 (v0.0.1, Foundry 14.364)

- Layer is a child of the Token placeable: it follows movement, but does **not** follow rotation or the hidden (dimmed) state in the GM view.
- Redraw: 14 tokens, alive 14, orphaned 0, duplicated 0. After a scene switch: 2 tokens, alive 2, orphaned 0, duplicated 0.
- Not yet captured: `off` (alive 0), player view of hidden tokens, coexistence with other modules.
- Consequence: PTA must sync rotation/visibility itself. v0.0.2 does this on `refreshToken` (unverified until run).

## R-02 probe run 2 (v0.0.2) — baseline PASS

- Layer rotates with the Token, dims when hidden; a player client does not see the layer of a hidden Token.
- `off`: alive 0, orphaned 0, duplicated 0.
- Still open: coexistence with other modules (one at a time), artwork (mesh) replacement.

## R-02 coexistence: tokenmagic (user test)

- TransformFilter twist on the same Token: the PTA layer is not distorted or scaled; move/rotate/hide still work; after `off` alive 0, orphaned 0, duplicated 0.
- Inference (unverified): the filter targets the Token artwork, not children of the placeable.
- Design point: a PTA layer does not inherit other modules' effects. Fine for rings and markers; an artwork replacement would need separate verification.
- Red console errors: not reported either way.

## R-02 coexistence: visage, token-layers (user test)

- No red console errors in the coexistence tests (including tokenmagic).
- visage: layer unaffected while visage features are used. PASS.
- token-layers: no errors; the PTA square always draws above token-layers layers. PASS. Draw order between the two is not configurable yet.
- kctg-token-rings: not tested (user: no direct effect on the Token).
- ATL: not tested. Decision 1 requires it before this item closes.

## R-02 coexistence: ATL 1.1.1 (user test)

- PTA layer with ATL active: still rotates and works normally; no red errors. Layer coexistence PASS.
- ATL's own effect (`ATL.light.dim` = 20): no light seen, even in a dark scene. ATL did run `applyEffects` and update the TokenDocument, with v14 compatibility warnings (ACTIVE_EFFECT_MODES, legacy `-=dim` key).
- Cause unknown; not attributed to PTA (the probe writes no documents). Not checked: `token.document.light.dim` value, and the same test with the probe disabled.
- Do not claim ATL support on v14.

## IMPLEMENTATION DECISION — M1 CONDITIONAL RELEASE (owner, 2026-12-23, reviewed 6023b60)

- APPROVED, conditional. Target Foundry 14.364 / Project FU 5.0.0-rc.2.
- Permission: Option A (direct Token flag writes). Non-GM may edit only an owned token with an explicit GM grant. Accepted limitation: an owner can change the flag outside the PTA Editor; the policy is not a server-enforced boundary. No socket mediation in this phase.
- Scope: Token HUD entry, Editor window, Frame/Overlay module-owned layers, rotation/movement/visibility/cleanup, per-token config and permission. No artwork replacement.
- Research: R-02 accepted for Frame/Overlay scope. ATL layer coexistence PASS; ATL lighting is a separate unresolved issue (no full ATL v14 claim). KCTG Token Rings untested.
- M1 is NOT COMPLETE until the implementation and test results are reviewed. Plan and remaining checks: M1-PLAN.md.

## M1 test run 1 (build 0.1.0, user)

- Frame drew behind the Token artwork (FAIL). Move, rotate, hide, resize follow correctly (PASS).
- 0.1.1 inserts layers below the status icons/bars/label instead of at index 0. Awaiting retest.

## M1 test run 2 (build 0.1.1, user) — PASS

- Frame and Overlay draw above the Token artwork without covering the HP bar.
- Still present after F5 reload.
- Remaining: M1-PLAN items 4 (scene switch, two tokens), 5, 6, 7-11.

## M1 test run 3 (0.1.1, two clients, user) — PASS

1. GM -> Player flag sync without reload, no errors.
2. Owner without grant: no button.
3. Owner with grant: button appears without reload. (Player save -> GM update not stated explicitly.)
4. Grant revoked while the Editor was open: save refused.
5. Observer cannot open the Token HUD at all (Foundry's own permission), so no PTA entry point.

## M1 test run 4 (user) — PASS

Player save -> GM update; two tokens + scene switch; hidden frame invisible to player; one HUD button; clear; delete closes Editor; disabling the module leaves token art unchanged. M1 submitted for review.

## M1 acceptance (owner, 2026-12-24)

- Build 0.1.1, code commit `b96922d`: acceptance PASSED for the M1 scope.
- Option A (direct Token flag writes) remains the approved mechanism.
- Accepted limitation: a token owner can write the flag outside PTA; the per-token policy is not a server-enforced boundary.
- Runtime results and unit tests (34/34, mocked) are recorded separately in M1-PLAN.md.

### Known limitations / deferred verification (not passed)

- ATL lighting on V14: not working, cause unknown. ATL V14 compatibility not confirmed.
- KCTG Token Rings: untested.
- tokenmagic, visage, token-layers, ATL: probe-only coexistence tests, not the real build.
- Some APIs have no source evidence although related behaviour passed at runtime (list in M1-PLAN.md).
- Still images only, one Frame and one Overlay, no Actor Preset UI.

## M2 approval (owner, 2026-12-24)

- APPROVED: D-0 (design and roadmap revision 2), D-1, D-2, D-3, D-4, D-5 (File Picker only for players; no new external URLs; keep existing HTTPS), D-7, D-8. Wording: M2-DESIGN.md §12.
- PENDING: D-6 (duplicated token and owner grant), after G1 testing.
- Authorized work: M2.0 only. Stop for review before G1.
