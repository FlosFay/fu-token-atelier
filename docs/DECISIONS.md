# Technical decisions (2026-12-22)

Target: Foundry VTT 14.364, Project FU 5.0.0-rc.2

| ID | Decision |
| --- | --- |
| OD-1 | Must be tested alongside ATL in an isolated world (appearance, lighting, updates, cleanup). No ATL dependency. |
| OD-2 | V14 only. No V13 support or V13-only compatibility layers. |
| OD-3 | Inactive modules may be enabled in a separate test world only: baseline, one at a time, then combinations. Testing does not imply support. |
| OD-4 | A player may edit their own unlinked Token only if the GM enables it for that Token. Actor ownership alone is not enough; native Foundry permissions are preserved. |

Pending: update mechanism for OD-4 — (A) direct Token flag updates or (B) GM-mediated validated requests. Decide after the 2-client test.

## M1 gate: BLOCKED

Waiting for reviewed V14 source and runtime evidence:

- R-01 (partial): TokenHUD / UI / FilePicker source and HUD lifecycle runtime checks
- R-02 (partial): coexistence and cleanup logs, TokenDocument before/after diffs
- R-04 (unverified): permission-check source and 2-client test matrix

Until then only platform-agnostic work proceeds (WP1–WP3 and the rule engine core are done).
`canEditToken` is the PTA policy layer only; native Foundry permission checks are not implemented yet.
