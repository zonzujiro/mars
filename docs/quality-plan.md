# Automated quality delivery

Deliver in order from current upstream master. Each numbered change gets its own PR.
Record the base, candidate, checks, independent Judge findings and resolution in each PR.
Run impact and affected checks with synthetic data, both suites for shared or uncertain scope.
Require a fresh read-only Judge verdict on the final candidate after corrections, then merge
only that revision. Check the resulting master before branching again. No deployments.
Keep policies executable. A failing negative control must identify the intended defect.
Never trade coverage for a green result. Measure warnings separately from blocking errors.

| PR | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1 | Pin TypeScript, enable clean strict flags, include all owned PDA TypeScript, verify actual compiler and file coverage | Reject pin drift and uncovered source. Check Node 24 and 26. |
| 2 | Pin Oxlint and matching type engine. Separate blocking and advisory rules. Check config, suppressions, ignored paths and empty inputs | Inject invalid TS, JS and comments in disposable fixtures. Record pre-existing findings without allowing growth. |
| 3 | Correct hook ordering, dependencies and async ownership in camera, packages, storage and sessions | Enforce promise and hook rules. Probe denied permissions, stale callbacks, teardown and rejection paths. |
| 4 | Enable implicit returns, unused locals and parameters, index signature access checks | Exercise malformed commands, valid repairs, missions, lab and screens. No unused exceptions. |
| 5 | Add Prettier and EditorConfig for owned code, docs and styles. Exclude generated assets | Check staged content and PR changes, verify idempotence and unchanged generated output. |
| 6 | Enable exact optional properties | Test absence versus explicit values through persistence, serialization and UI. |
| 7 | Enable checked indexing | Guard external fields and missing elements. Test truncated input, empty collections and sensor limits. No assertion sweep. |
| 8 | Validate unknown input at package, QR, save, receipt, sensor, map and service boundaries | Run versioned producer/consumer fixtures, invalid input, round trips, migration and recovery. Enforce unsafe value rules. |
| 9 | Extend AST architecture graph to all owned modules, private imports, cycles, orphans, adapters and test boundaries | Report examined files. Inject cycles, forbidden globals and hidden imports outside the entry graph. |
| 10 | Distinguish identifiers, units and lifecycle states at real consumers | Compile valid calls and reject swapped IDs, units and incomplete transitions for expected diagnostics. |
| 11 | Add JS lint and incremental checking for website, Worker bindings and organizer code | Verify public and organizer contracts, writer freshness, synthetic migration/restore and all three Worker dry runs. |
| 12 | Trace startup dependencies and offline assets, measure compressed and raw sizes and enforce calibrated budgets | Reject missing assets and excess growth. Separate synthetic and actual media. Test offline reopening. |
| 13 | Check UI reuse, theme ownership, semantics, ARIA, keyboard, focus and responsive controls | Negative fixtures and browser checks against mobile design and UX acceptance, including overlays. |
| 14 | Isolate components and record deterministic visual baselines for entry, character, PDA, inventory, map, detector, trade, scanner, death, organizer and failures | Exercise both modes, landscape, long strings and dialogs. Review screenshots manually. Separate device evidence. |
| 15 | Add generated domain invariants, critical branch coverage, test inventory and mutation rehearsals | Replay seeds, interrupt persistence, repeat receipts and reject focused, skipped or empty suites. Verify clean controls. |
| 16 | Add targeted offline, lifecycle, transaction and ownership guards plus maintainability audits | Report scope, versions, timings, evidence, skipped checks, budgets and advisory findings. Rehearse policy changes and run full integration. |

Keep fast staged checks local, use the shared contribution runner for PR verification
and reserve full integration for cross-application changes and checkpoints. Review release
assets and physical BLE, camera and compass behavior separately on appropriate hardware.
