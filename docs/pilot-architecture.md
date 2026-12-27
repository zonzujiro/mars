# Pilot architecture

The React host owns registration, installed games and the active investigation. After a pass is accepted it mounts the same v5 dashboard used by the playground. Registration and the finished archive remain available without the v5 runtime.

## Ownership

| Owner                                                                   | Responsibilities                                                                                                                  |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contracts/package.ts`                                         | MARS01 envelope, metadata and media boundary checks shared by the publisher and reader                                            |
| `pack.mjs`                                                              | Read local publisher inputs, validate before signing, emit the signed package                                                     |
| `apps/pda/packages/files.ts`                                            | Verify origin on import and load, compare payloads, install in IndexedDB and create or release game media from decoded boundaries |
| `packages/contracts/link.ts` and `apps/pda/infrastructure/assembly.ts`  | LINK offer/answer envelope and bounded binary message assembly                                                                    |
| `apps/pda/infrastructure/peer.ts`                                       | WebRTC peer lifetime, signaling, backpressure, cancellation and acknowledgement                                                   |
| `apps/pda/transfer.tsx`                                                 | QR presentation, scanner and transfer status                                                                                      |
| `packages/game-domain/pilot.ts`                                         | Passes, original scans, shared evidence, reports, finish and reset                                                                |
| `apps/pda/infrastructure/progress.ts`                                   | Own the per-game progress handle, snapshot decoding, simulation namespaces and cleanup                                            |
| `apps/pda/ui/usePilot.ts`                                               | Route decisions, service worker status, notices and persistence before UI transitions                                             |
| `apps/pda/ui/screens.tsx`                                               | Player screens including the scanner, journal and investigation                                                                   |
| `apps/pda/ui/Field.tsx` and `apps/pda/prototypes/v5/pilot.js`           | Adapt the host to the v5 field instrument                                                                                         |
| `apps/pda/prototypes/v5/app.js`                                         | Mount one session and dispatch commands from the clock, pilot and browser                                                         |
| `apps/pda/prototypes/v5/session.js`                                     | Own the current immutable snapshot and publish synchronous updates                                                                |
| `apps/pda/prototypes/v5/commands.js`                                    | Route operations to command modules and return the final snapshot                                                                 |
| `apps/pda/prototypes/v5/simulation/`                                    | Character, quest, event, history, equipment, wallet and health rules plus the immutable catalog                                   |
| `apps/pda/prototypes/v5/render.js` and `views/`                         | Render the frame and individual screens from explicit inputs                                                                      |
| `apps/pda/prototypes/v5/storage.js`                                     | Local saves and display preferences, guarded during scene rehearsals                                                              |
| `apps/pda/prototypes/v5/camera.js`                                      | Camera requests, QR polling, portrait capture and track cleanup                                                                   |
| `apps/pda/prototypes/v5/simulation/eligibility.js`                      | Action restrictions before form submission and after sheet handling                                                               |
| `apps/pda/prototypes/v5/browser.js`, `gestures.js` and `mapViewport.js` | Manage browser resources, input and viewport state per mount                                                                      |

## Data flow

1. Organizer download, file and peer transfer use the same signed installer. The sector lifecycle serializes admission and rejects competing packages.
2. The player checks the callsign and legend. The host saves the faction and a participation ID after an accepted pass. Older saves use a per-game legacy namespace. Snapshots keep their flat shape so the earlier pilot can read them.
3. The v5 document receives the faction, callsign, current objective, and titles and sources of already available materials via the iframe element. It requests routes through a local event. React renders the active game screen in a portal inside the PDA. The field document and host share an origin and are trusted parts of the same app. The iframe separates DOM, styles and runtime lifetime. It provides no security isolation.
4. The camera and manual entry call the same domain transition. The game host writes progress before changing the displayed quest. Duplicate visits cannot lower the phase. Receiving evidence records possession independently of a visit.
5. Entering the simulator remounts v5 in a separate storage namespace. Returning mounts the game dashboard again. The built-in walkthroughs keep their temporary actors in memory. Tactical mode and layout preferences are device-level. Confirming completion also removes its two simulation snapshots.

## Build and verification

Run `npm test` with Node 26.15.1 and Playwright Chromium after configuring the local art export described in the README. The build uses the shared v5 bundler, explicit visual modules and the allowlist in `field.mjs`. It writes the embedded runtime to ignored `apps/pda/public/field/`. The host service worker caches the compiled field files for offline play. The playground keeps its own separate build and service worker.

The signed package still describes a two-stage investigation. Wallets, sensor readings, character lifecycle, tactical map content and role changes are simulated. They have no authority over package verification, scan credit or final reports. Migrating those mechanics to event-backed implementations will require their own contracts.

## Failure recovery

The host passes the selected simulation storage key to the iframe. The field signals readiness after its first successful draw. If loading finishes without a ready panel or startup stalls for 15 seconds, the React host keeps the investigation, scanner, journal and package library accessible. Retry remounts the field without resetting the investigation.

The progress handle compares the stored value with the last value observed by this mount before saving. If an existing record could not be read or another tab has since changed it, the player is prompted to reload. This check cannot make simultaneous localStorage writes atomic. A failed simulation cleanup is reported separately from a committed reset.

## Simulation state

Only the mount holds the session writer. Each command receives the current frozen snapshot. The command context advances a private reference to successive immutable versions. Updates copy only changed paths, so an earlier version remains valid and unchanged branches keep their identity. The session publishes the final version on success. Nested updates and asynchronous reducers are rejected. Delayed interactions dispatch a new command against the current session.

### Adding a command

- Register a player action in `commands/handlers.js`. Define shared eligibility in `simulation/eligibility.js`. Keep the ordering of these checks and sheet sequencing in `commands/actions.js`. Read fields that disappear on close in `commands/forms.js`.
- Put the handler beside related commands, for example in `commands/roster.js` or `commands/sales.js`. Call the simulation rules for gameplay changes. Use `ctx.model()` for view inputs and `ctx.ports` for browser operations.
- Use `ctx.patch` for session fields and `ctx.updatePlayer` or `ctx.replacePlayer` for the current character. These preserve the active buyer or seller reference. Use `ctx.selectActor` to switch phones. Starting a new character or round through `beginCharacter` clears the old rehearsal transaction.
- Keep navigation and frame rendering in `commands/navigation.js`. `commands/records.js` coordinates event logging, player credit and saves. Pass persistence through the injected storage adapter. A blocked first read protects any existing record from replacement until it is loaded successfully. Reload after restoring access to recover the saved session.

A failed update leaves the previous in-memory snapshot intact. DOM changes and storage writes are separate effects and cannot be rolled back by the session. Layout and tactical mode remain device preferences shared by live and rehearsal screens. Keep browser handles, timers and media out of the snapshot.

Run `node --test tests/simulation.test.mjs` for isolation and rule tests. Use `npm test` to exercise the built pilot and the mobile checks in `ux-acceptance.md` for the standalone playground.

## Regression boundaries

`npm test` builds the production host and runs the Node and Chromium suites. The architecture test parses local imports from both entry points, checks for cycles and checks layer direction. It covers static imports and literal dynamic imports. Use `node --test tests/architecture.test.mjs` to check those rules without rebuilding.

Transport acknowledgement only confirms complete receipt. The library still verifies the signed file independently. Tests use synthetic data, isolated Chromium contexts and generated camera frames. Standalone mobile checks are listed in `ux-acceptance.md`.

### Edition 2 · progression and optional synchronization

Sector serializes updates and persists the field draft before reporting success. The field clock evaluates short-lived achievement conditions each simulated second. The command boundary checks the resulting inventory, wallet and profile. The service adapter performs network I/O outside the save queue. Accepted inbox items return through the same receive function as scanner input. Completion puts the summary and any final upload batches into IndexedDB before deleting active data. Startup and reconnect retry delayed results. The local service serializes each event update in SQLite and uses the same score function as the PDA.

The Phase E field adapter mounts the original audio player through a pilot-recording DOM event on a Journal recording holder. React owns record visibility and playback credit. The embedded document owns transport controls and waveform rendering. The two build graphs remain separate. Detector writes serialize and coalesce configuration changes, refresh on visibility and every minute, and report failure separately from connection status. Disposable training peers use the normal local operation handlers and cannot connect to the event service.
