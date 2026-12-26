# Pilot and v5 refactoring plan

Continue on `codex/pilot-refactor`. The host already owns signed games and progress. The embedded and standalone instruments share immutable simulation rules and command handlers. This pass separates the remaining cross-cutting responsibilities at the transfer, storage, camera and rendering boundaries. Preserve Ukrainian copy, visual structure, wire format, storage keys and the distinction between simulated and real progress.

## Ordered work and exit checks

1. **Record the baseline.** Inspect the existing tests and owner modules. Run the production build and pilot suite. Retain the existing mobile and tactical checks as compatibility tests. Use synthetic records only.
2. **Separate peer transfer.** Move the LINK envelope and bounded payload assembly out of React. Let a per-transfer connection own signaling, timers, backpressure, acknowledgements and teardown. Keep QR display, camera and status copy with the UI. Test wrong message types, nonce mismatch, media rejection, size and chunk limits, exact completion and cancellation. Verify transfer with browser contexts using actual peer connections.
3. **Centralize simulation persistence.** Inject a storage adapter at mount. Preserve game namespaces, shared display preferences and the rehearsal write guard. Keep storage warnings in the browser adapter. Test blocked reads and writes, recovery, malformed JSON and isolation. Check profile saves and layout failure paths.
4. **Separate camera lifetime.** Move acquisition, QR polling, portrait capture and cancellation into a mount-scoped controller. Keep sheet ownership in the browser module. Test a late permission result after close and a replacement stream. Exercise portrait editing and manual fallback in browser checks.
5. **Separate rendering and eligibility.** Move page markup out of frame effects. Move character and round eligibility into pure rules while preserving the ordering of validation, closing, toast and redraw. Test finished, inactive and pre-start action exceptions.
6. **Enforce architecture.** Check local import cycles and dependency direction in the normal test command. Guard domain rules against browser dependencies and command modules against direct storage access. Update the owner map and document how to run checks.
7. **Verify integration.** Run production pilot tests, standalone mobile and tactical suites, inspect open overlays and exercise Android packaging. Get an independent read-only review, address findings and rerun affected checks. Record outcomes here.

## Scope and evidence

A passing build cannot establish phone compatibility. Physical-device testing, publishing, signing real event packs and converting simulated systems to live services are outside this local code refactor. Keep browser and storage effects explicit. Do not claim transactional rollback of external effects.

## Execution record

| Step | Outcome |
| --- | --- |
| 1 | The baseline offline check counted the outgoing frame's navigation during remount. It now waits for live tactical mode before counting. Two isolated repeats passed against the baseline build. |
| 2 | Extracted the signaling contract, bounded assembly and peer controller. Verified all 600,003 synthetic bytes across two Chromium contexts. A separate UI test feeds rendered QR codes to simulated cameras, transfers a signed synthetic package and verifies registration without a transferred callsign. |
| 3 | Added an injected storage adapter, routed tactical mode through it and protected existing records after temporary read denial. Tests cover failure, recovery, isolation and preference persistence. |
| 4 | Added a camera controller and tests for denied permission, late streams, replacement and cleanup. Checked portrait editing and manual input in the standalone suite. |
| 5 | Separated page markup and two eligibility gates. Both simulator surfaces render the same current controls. Tested immediate Start and Pause changes in the embedded page. |
| 6 | Added import graph and layer checks to the default suite. Updated [the owner map](pilot-architecture.md). |
| 7 | The production build and all 32 tests passed. All 27 standalone checks passed including mobile and tactical modes. Inspected the simulator, journal detail and open confirmation overlays. Android debug assembly and archive integrity passed. Independent review identified storage, rendering and cancellation issues. Corrections passed focused review. |

The development test server timed out during startup under concurrent load. Waiting for navigation commit alone did not fix the missed mount. The test server now limits dependency discovery to the pilot entry, disables file watching and records failed and pending requests on startup errors. All 32 checks passed twice more alongside standalone keyboard, rotation and map tests. The original cause of the intermittent slowdown remains unconfirmed.

### Reproduction

Use Node 26.15.1 and the project's Chromium installation. Run `npm test` for both host modes and the command, protocol and architecture checks. For the standalone build use the asset preparation and browser checks in [UX acceptance](ux-acceptance.md). With the Android SDK and JDK available, run `npm run android`. These results describe local tests only.
