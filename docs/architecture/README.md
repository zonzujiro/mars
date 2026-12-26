# M.A.R.S. pilot architecture

This guide describes the implementation in pilot 1.3. Use it to trace a player action, decide where a change belongs and identify the tests affected by it. The [game domain](../game-domain.md) describes a wider proposed system. The current pilot runs locally without a CRM, player account service or organizer backend.

## Start here

| Question                                  | Read                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| Which module owns this behavior?          | [Module and command guide](../pilot-architecture.md)                          |
| What can be saved, imported or shared?    | [Data contracts](../data-contracts.md)                                        |
| How do I build, deploy and test a phone?  | [Release and field testing](../release-and-testing.md)                        |
| Which interactions must survive a change? | [Mobile design](../mobile-design.md) and [UX acceptance](../ux-acceptance.md) |
| Why were these boundaries introduced?     | [Refactoring plan and results](../refactoring-plan.md)                        |

## Runtime and trust boundaries

```mermaid
flowchart TD
  web[HTTPS web app] --> host[React host]
  android[Capacitor Android WebView] --> host
  host --> library[Game library]
  library --> files[Package verification and installation]
  files --> db[(IndexedDB)]
  library --> transfer[QR pairing and WebRTC]
  host --> pilot[Active investigation]
  pilot --> rules[Pure investigation rules]
  pilot --> progress[(Per-game localStorage)]
  pilot -->|Display data and React portal| field[v5 field iframe]
  field -->|Navigation requests| pilot
  field --> commands[Command handlers]
  commands --> simulation[Simulation rules]
  commands --> snapshot[Immutable session]
  commands --> local[(Simulation records and preferences)]
  commands --> frame[Frame rendering and browser effects]
```

The host chooses the active game and owns the participant's investigation. P1 is available only to resume existing saves. Imported games use verified metadata and media. Both routes pass through the same registration, discovery and evidence rules. The Android app bundles the web output inside the APK. Its local data is independent of a browser installation.

The field is a same-origin document. It isolates styles, DOM lifetime and simulation state. Both documents are trusted application code. A player with device access can inspect local files and storage. Signature verification establishes package origin and integrity. It provides no secrecy for answers, no proof of presence and no identity assurance for a callsign.

### Two kinds of state

| Observable behavior                                                       | Authority                                | Effect                                                            |
| ------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------- |
| Pass, physical marker, shared material, report, confirmed finish          | Host and `packages/game-domain/pilot.ts` | Updates the selected game's investigation after a successful save |
| Character condition, inventory, credits, role, faction actions and sensor | v5 simulation                            | Updates the current local simulation record                       |
| Scripted walkthroughs                                                     | Scene handlers                           | Temporary actors in memory                                        |
| Layout and tactical mode                                                  | Device preferences                       | Follow the device across live and simulation screens              |
| Installed signed file                                                     | Package library                          | Available to open and transfer separately from player progress    |

A game session has a field state and a separate rehearsal state. The **ДЕМО** banner identifies the rehearsal. The simulated instrument can show the host's current task, but its commands cannot grant a host scan or submit a real report. The host sends the field a projection of available information. It keeps the full imported manifest and answers outside that interface.

## Startup, navigation and recovery

1. `apps/pda/src.tsx` mounts `Library` from `apps/pda/games.tsx`. It restores the selected game. Imported bytes are verified on load before creating object URLs for the map and recording. Switching games releases obsolete URLs.
2. `apps/pda/ui/usePilot.ts` opens the selected progress handle. Without a pass, the player sees registration. A finished run returns to package acquisition. An active participant gets the field instrument.
3. `apps/pda/ui/Field.tsx` supplies the frame's mode, storage key, faction, callsign, game code, task, available materials and host route. `apps/pda/prototypes/v5/pilot.js` connects that information to the instrument and creates the portal target.
4. After initialization and the initial draw, the field marks its panel ready and signals the host. The host mounts investigation screens inside the panel. A field navigation event requests a host route. Switching to or from rehearsal replaces the frame, keeping the host's progress handle alive.
5. A completed load without a ready panel or a 15-second startup timeout leaves the host screens available. The player can use the scanner, journal and library, then retry. The fallback handles startup failure. It does not monitor every later render exception.

## Trace a marker scan

```mermaid
sequenceDiagram
  participant Player
  participant UI as Camera or manual input
  participant Host as usePilot
  participant Rules as packages/game-domain/pilot
  participant Store as Progress handle
  Player->>UI: Scan or enter code
  UI->>Host: read(value)
  alt Package acquisition before registration
    Host->>Host: Verify the signed download, file or peer transfer
  else Investigation code
    Host->>Rules: interact(run, game, value, call)
    alt Rejected
      Rules-->>Host: Player-facing error
    else Accepted
      Rules-->>Host: Next run and event
      Host->>Store: Persist if previous value still matches
      alt Saved
        Host-->>Player: Show updated task or evidence
      else Storage denied or record changed
        Host-->>Player: Keep current progress and explain recovery
      end
    end
  end
```

A copied document can open a journal item without earning scan credit. Physical visits advance phase monotonically. Reports on imported investigations require both original scans and a valid response. Finishing retains the archive. Confirmation removes the package, investigation and rehearsal. See the [state transitions](../data-contracts.md).

## Trace a simulation command

The field mount owns dispatch, the clock and browser resources. A button, timer or gesture requests an operation in `apps/pda/prototypes/v5/commands.js`. The action layer checks eligibility, reads form fields before dismissal, then calls the relevant registered handler. The handler can compose pure rules, request browser effects and produce a new state.

- `session.js` admits one synchronous update at a time. Published snapshots are recursively frozen. Unchanged branches retain their identities.
- `commands/transition.js` advances a per-command reference across frozen snapshots. Updating the active actor also updates the matching buyer or seller. Switching phones selects an existing actor. Starting a different round or character clears the outstanding trade.
- `views/` builds markup from explicit inputs. `render.js` coordinates frame effects. Simulation controls for the embedded and standalone screens use the same current model.
- `browser.js`, `camera.js`, `gestures.js` and `mapViewport.js` own short-lived resources. A cancelled camera request must release a late stream. A delayed action re-enters through dispatch so it can check the current actor.
- A failed command leaves the last published snapshot available. DOM operations and storage writes already performed are separate effects. Handlers that require durable acceptance must check the save result before committing the corresponding UI transition.

## Build graph and offline delivery

`field.mjs` compiles the field from source and copies only named public media from the local export. `prepare.mjs` generates pilot icons and an offline QR sheet. TypeScript checks the host, Vite emits the host and field under `dist/`, then the offline build hashes file contents and canonical cache paths to produce `sw.js`.

The web service worker precaches the app shell and public assets. It normalizes index document paths to directory URLs on installation and fetch. This matters on Cloudflare Pages, which redirects an explicit index document. Chromium can reject a cached redirected response during iframe navigation. Query strings select scenarios while the cached HTML is shared. Activation removes older pilot caches. Existing tabs can keep an older worker active until they close.

Android uses Capacitor's packaged assets, with the same field code and independent storage. The standalone v5 playground has a separate build and cache. Publishing the pilot should upload only `dist/` to the pilot project.

## Change review checklist

| Change                      | Owners to inspect                                        | Minimum regression evidence                                                                  |
| --------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| New discovery condition     | Domain, host selector, reader and journal                | First scan, duplicate, out-of-order, copied material, reload and wrong game                  |
| Package format or media     | Contract, publisher, verifier, library and transfer      | Synthetic publish/import, invalid metadata, media rendering, conflict and concurrent install |
| New simulated action        | Eligibility, registry, handler, simulation rule and view | Immutable prior state, invalid actor, inactive device, both trade actors where relevant      |
| New screen or frame message | Host route, field adapter, portal and fallback           | Active and finished routes, remount, blocked bundle and open sheet screenshots               |
| New asset or release        | Field allowlist, host build, cache and Android sync      | Production offline cold start, canonical field navigation and APK contents                   |

Run `node --test tests/architecture.test.mjs` for dependency rules and `npm test` for the integrated build. The graph check walks local static imports and literal dynamic imports from both entry points. It does not inspect every runtime message, dynamically computed URL or behavior of an external service. Keep browser and device checks alongside it.

## V5 presentation

`apps/pda/ui/Instrument.tsx` renders registration, library, transfer, archive and recovery independently of field startup. The host loads `apps/pda/pilot.css`. Both the host and the embedded field load `apps/pda/ui/panels.css` because React portals render into a separate document. The transfer sender also embeds these rules. Keep visual changes here independent of package validation and persisted state.

## Between events

`apps/pda/packages/lifecycle.ts` serializes package changes across tabs with Web Locks. Migration archives completed games and preserves other unfinished saves without listing them. Reimporting the same signed file can resume a retained save.

The finish transaction writes a character snapshot, copies opened entries and deletes the package atomically in IndexedDB. A cleanup receipt allows the next launch to finish removing investigation and simulation records from localStorage after an interruption. Invalid character data is quarantined. Archive media belongs to this installation and survives retirement. Uninstalling or clearing site storage can erase it.
