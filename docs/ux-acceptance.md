# Mobile UX acceptance

Block the field bundle in the production preview. Check that the fallback shows the objective, offers retry and still allows scanner, journal and package access. Complete a scan, restore the bundle and retry with a malformed simulation snapshot. Check that the investigation remains advanced and the unreadable simulation is preserved. See `tests/recovery.test.mjs`.

On the embedded simulation page, toggle Старт and Пауза without navigating away and check the button after each click. Verify the live tactical navigation only after the rehearsal frame has been replaced. In package transfer, check both QR directions, receipt and independent verification on the receiving device. The synthetic Chromium camera test exercises that flow without measuring phone camera or radio performance.

During a trade rehearsal, check the seller invoice, buyer scan, payment and receipt in both relay modes. After restoring the example, verify that the seller can start a fresh handoff. The command tests also cover replacing a character or starting a new round after payment.

For v5 session changes, run `node --test tests/simulation.test.mjs` and `npm test` before the standalone checks. Check that capturing a portrait keeps the editor open until save, organizer statistics list event categories with counts, and returning from rehearsal preserves the live investigation. Check both mobile modes.

Run these checks whenever a player surface, shared component or its styles change. Cover every consumer of a shared interaction. Keep tests and screenshots synthetic.

## Automated checks

From the repository root, use Node 26.15.1, Playwright with Chromium, and a fresh build from the current source. See [v5 build instructions](../apps/pda/prototypes/v5/README.md) for the demo assets. Set CHROME when Chromium is installed outside Playwright's standard location and PREVIEW to a writable screenshot path prefix outside Git.

    node apps/pda/prototypes/v5/build.mjs /path/to/MARS-demo
    node apps/pda/prototypes/v5/mobile.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/keyboard.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/instruments.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/chem-home.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/field-map.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/field-portrait.test.cjs /path/to/MARS-demo/v5-demo
    node apps/pda/prototypes/v5/rotation.test.cjs /path/to/MARS-demo/v5-demo

The second command also accepts the public HTTPS URL for deployment verification. The suite covers all four factions, narrow portrait phones, landscape and the desktop simulator. It checks open surfaces, viewport containment, hit targets, overflow, focus and navigation. Extend it when adding a surface type. The original regression is opening Аномалія from Персонаж and dimming the entire playground.

Run test.cjs, roles.cjs, lifecycle.cjs, field.test.cjs and exchange.cjs in the same directory with the same argument for shared changes. Test offline reopening on HTTPS. If a prerequisite is unavailable, record the missing check and avoid claiming it passed.

    node apps/pda/prototypes/v5/interaction.test.cjs /path/to/MARS-demo/v5-demo

Compare the same layout before and during a warning and after a discovery. Check that the warning shifts the stack without changing widget sizes. Remove Journal, reopen it through Modules and check that returning restores the previous screen. Verify that saved legacy switch values cannot disable STALKER or add Обмін to the dock.

## Visual and manual checks

1. Inspect initial, open and dismissed states. Capture at least one populated interaction per changed screen. Check faction identity, legibility, hierarchy, clipping and the continued visibility of the simulator outside the glass.
2. Exercise tap and gesture alternatives, browser or Android Back, focus restoration, scroll retention, keyboard-only operation and reduced motion. Verify overlays cannot activate the underlying PDA. Check that canceling a transaction has no side effects.
3. Test empty and dense data, long Ukrainian strings, repeated events, errors, denied camera access, disconnection and recovery. Test persistent hazards while a different module is open. Check permission boundaries for each role.
4. On actual installed Android and iOS builds, inspect the soft keyboard, safe areas, text enlargement, camera lifecycle, background resume, offline operation and real touch gestures. Check contrast in sunlight and reach with gloves. Record remaining hardware checks separately.
5. Report which scenarios passed, which were simulated, known gaps and any change to accepted behavior. Preserve gameplay and data when correcting presentation.

Repeat instruments.test.cjs with tactical as the argument after the demo path to check the saved tactical display.
Run mobile.test.cjs with tactical after the path as well. Inspect forms, sheets, icons and action colors in each role.
Run node apps/pda/prototypes/v5/tactical.test.cjs with the demo path to check all role screens and wallet sheet styling.

Run `node apps/pda/prototypes/v5/surfaces.test.cjs <built-v5-directory>` for both modes at 320, 390 and 430 px. Inspect widget backs, module actions and open sheets with PREVIEW set to a screenshot path prefix. Verify that active options remain legible and that compact widgets fit.

Run node apps/pda/prototypes/v5/flows.test.cjs <built-v5-directory> for commit and cancellation in both modes at three widths. Check equipment quantities, health, physical records, membership and session state. Run field.test.cjs for addressed expulsion across two PDAs. Inspect the open confirmation, including the drag handle and cancel hit areas. The simulator may inject an emission immediately. The game-master action must show the consequence before starting the timer.

Run node apps/pda/prototypes/v5/legacy.test.cjs <built-v5-directory> for cancelled and completed holds, archive after reload, tactical fallback, mismatched activation, two-PDA QR return and sensor continuity. Run revival.test.cjs separately for ordinary deaths.

## Integrated pilot

Run `PREVIEW=.local/pilot- npm test` with Node 26.15.1, Playwright Chromium and the media described in the README. Inspect the home, simulation, map, rejected scan, finish confirmation, QR, modules and report captures. The service worker test uses a production build on localhost with Chromium offline emulation. The import test uses a disposable publisher, browser-only verification key substitution and synthetic inputs. Check camera permission recovery, Back, installed launch and transfer on physical devices separately.

## Pilot entry regression

Run `PREVIEW=.local/ui5- npm test` and inspect entry, pass, library, fallback, share and report images. Check 320×568, 390×844, 844×390 and wide desktop registration. Verify a blank callsign keeps scanning disabled, denied camera access leaves manual entry available and Back restores the form. Test P1 and a signed imported game through completion and reopen the archive offline.

## Event handoff

Verify no registration before import. Test invalid downloads, concurrent admission, removal before registration, denied camera, manual HTTPS entry and peer receipt. Finish via journal confirmation and open archived media offline. Check unopened content is absent. Verify identity and legend persist without investigation credit. After permanent retirement check blank registration. Test malformed simulation recovery and repeat on physical phones.

## Phase A in PDA v5

Run tests/sector.test.mjs with PREVIEW set to a writable screenshot prefix. Check the shared field before and after reload, tactical mode via Modules, cancellation and confirmation of death, recovery after reload, failed scan and valid rescue. Check that timer updates preserve scroll and that recovery blocks ordinary navigation.

## Phase B

Run npm test with PREVIEW set. Review the Sector screenshots of equipment, connection failure, synthetic connection, recovery and local schedule controls. Run the reference trace on a pinned local copy using node tests/kpk-reference.cjs. Use a real wearable and an Android phone to repeat service discovery, configuration writes, lost signal, overlapping beacons, screen lock, Bluetooth cycling, midnight, reconnect after restart and independent alarms with the phone offline. Record APK and browser results separately. A simulated GATT peripheral does not establish physical compatibility.

## Simulator regressions

Run `node apps/pda/prototypes/v5/simulator.test.cjs /path/to/MARS-demo/v5-demo` with PREVIEW set. Verify one-tap return and pinned operation, time progression and pause, readouts after each action, bonus and QR sheets, bases and recovery at 320, 390 and 1366 pixels. In tests/pilot.test.mjs verify that the clock visible in the embedded simulator advances and radiation leaves the rehearsal controls accessible.

## Playground scenarios

Run `node apps/pda/prototypes/v5/scenes.test.cjs /path/to/MARS-demo/v5-demo`. Open the browser workshop, choose Демо-сценарії and check that closing the chooser returns to the workshop. Verify that all four demos can start independently and exit without modifying the saved player. The embedded simulator and offline app must contain no scenario launcher.

### Exchange and navigation

Run tests/commerce.test.mjs with PREVIEW and inspect the open payment sheet and marker labels. Test cancellation, scanning on a second installation and replay after restart. Run tests/exchange.test.mjs for catalog, role, quest and position boundaries. Field acceptance still needs two physical cameras, a calibrated map and real fixes.

### Results and local service

Check tests/results.test.mjs, tests/service.test.mjs and tests/online.test.mjs. Verify the 460-point example, hidden entries, one-time timestamps, shared ranks, replay across channels, disputed claims, rejection while dead, restart and queued final uploads. Inspect PREVIEW screenshots for the payment sheet at 320×568 and 844×390, map, results QR and connected journal. Keep physical camera and radio validation separate.

### Edition 2 · Modules

Check the integrated normal and tactical launchers at 390 px plus compact portrait and landscape. Verify the correct dock, no workshop strip, reachable Settings and no simulation action in live games. Test offline score, connected score refresh, actual personal standing, role routes, detector, task selection and a Journal free from tasks, rankings and registration. Verify Back from finish confirmation returns to Journal.

### Phase E verification

Run npm test with PREVIEW set to a private screenshot path prefix. Inspect the seven team previews in both modes, receipt, compact and rotated payment sheets, task, pin, Journal copy, recording, publication preview and training actions. Confirm the payment survives restart and Back dismisses the current layer. Exercise the original mobile regression list and inspect each result individually. Run node tests/kpk-reference.cjs with the pinned local reference HTML while isolated from its backend. See [Phase E evidence](phase-e.md) for limitations.

### Phase F · Gameplay regression

- Run `node tests/kpk-reference.cjs <snapshot>` with the offline 1.37 snapshot (commit 3ecfdb89e43529691c471ab9141ce8d5c95a5acb) and deployed 1.39 snapshot. The harness verifies the HTML blob, blocks external traffic and drives the regular game clock. Compare 1/5/6-second gaps, clock reversal, two drinks five minutes apart and the exact midnight boundary with tests/phase-f.test.mjs and the E06 tests.
- A 23:59 emission ending at midnight resets without survival credit. Longer active emissions continue. The phone checks the new day's schedule on its next simulated step. A wearable can already show a next-day warning. Its packet retains the first eight eligible rows in configured order, including a row exactly at its end.
- Run tests/sector.test.mjs with PREVIEW. Inspect injection-normal, injection-tactical and protected. Verify one action in reach below the warning, one dose consumed and uninterrupted countdown. Check no action before warning, after use or when dead. Inspect the Journal and finish images and cancel via Back.
- Run tests/pilot.test.mjs and tests/commerce.test.mjs with PREVIEW. Check empty Journal, received material, record, share, playback, seek, pause on close, finish and completed archive. Play N2 then N4. Opening N4 alone must leave one listening credit. Playback must grant the second credit and the listening award even with shared fallback audio.
- Browser checks use synthetic game content and simulated GATT. A physical detector trial is separate.

### Phase F · Batch 2 verification

Use synthetic phones, local packages and the browser harness. Keep the website, CRM and event backend out of this run. Run the offline reference harness against KPK 1.39 HTML blob `0c001aef1d014d40a8a6c64de565cf1825af2037`. The billing case checks a 600 ₴ invoice, an unchanged health value, no transfer bonus, replay rejection and a trader starting at 400 ₴ receiving 600 ₴ once.

- F08–F09 · Check onboarding, interrupted installation, rejection, reload, optional detector guidance and camera denial. In the Sector test change and remove the profile photo and rename six times. In commerce scan a NOTE twice and play two originals sharing media. Check the received copy separately. Back closes the reader before leaving Journal.
- F10–F12 · Inspect active task and faction context, skipped then accepted checkpoints, pins, movement and reload. Test calibration, stale GPS, a mapped base and ambiguous shelter. Inspect normal and tactical Modules for all seven teams, a signed invitation, departure and persisted identity.
- F13 · Inspect the award queue after playback. Compare the actual health gain with history. Check that no award replaces an active warning or handoff.
- F14–F15 · Inspect cart, buyer sheet, paid state, narrow and rotated payment sheets and reopened receipt. Replay the same signed receipt. Test a second payer separately. Check the previous merchant confirmation is invalid after switching shops, losing the role or scanning another customer.
- Keep production offline smoke, camera simulations, browser screenshots and physical trials separate. Physical GPS, camera and Bluetooth behavior require field verification.

### Phase F · Organizer rehearsal

Run `PREVIEW=.local/f3- node --test tests/lab.test.mjs` after building. Inspect lab, reset and dead captures. Include a key with a mismatched secret, storage failure, a delayed sign-out, a saved quest and payment, cancellation and reset, a missing save and a reload. Compare the saved run before and during rehearsal and check normal elapsed time after return. Ensure death still permits exit. Check standalone practice, field Journal and tactical navigation separately.

Check all 27 simulator cases twice, individual reruns, cancellation and an unavailable renderer. Verify an addressed transfer and replay, both sides of a bill, all three quest handoffs, all catalog items and both repair methods. Check the [six device reports and password flow](organizer-173.md), including a wrong password and finishing an event. Try camera denial, missing material, offline mode and unsupported reconnect. Native Bluetooth and real airplane-mode cold starts require physical trials.

### F28 · Interrupted journeys

At 320×568, 390×844 and 844×390, check each Wallet shortcut for wrapped or clipped digits. Open the original payment receipt after an emission and reload. Decode the reopened image, compare it with the original transfer and redeem twice offline. Check one credit. Keep the integrated cold-start test separate from receipt access after a development reload. In tactical mode, deny camera access during a warning and reach the single-use injection on Status. Save separate death captures for live recovery and the organizer simulator.

For map rotation, complete the pan before resizing and check exact restoration on return. See [release evidence](phase-f-release.md) and [physical trials](phase-f-field-trials.md).

### Phase G · Field feedback and offline exchange

At 320×568, 844×390 and 390×844 open shelter 3 beside Q2, then return to the map. Accumulate dose, leave the zone and check the continuing health loss, tracked task and emergency injection in both modes. Compare field history times with the game clock.

Decode the downloaded organizer PNG. Verify a test serial without consuming stock, reject a forged card and replay a real card on the same PDA. Check legacy stock codes. Reopen a receipt offline from the production cache and scan twice on the receiving PDA. Check callsigns alongside IDs and older ID-only codes. Physical camera, wearable and two-phone trials remain separate.

### Phase H · KPK 1.42 roles and detector

Use the KPK 1.42 HTML snapshot with Git blob a2edd585391b2dd379f92edbd8c7bd8c7ede3ac5 for tests/kpk-reference.cjs. Verify merchant then leader activation, retained trader privileges, replay rejection and removal. Confirm that signal timeout clears the zone and the next near reading completes contact. Test a full disconnect separately in tests/wearable.test.mjs.

Run tests/commerce.test.mjs with PREVIEW. Inspect role-grant, merchant-open and leader-open. Deny clipboard access and retry, compare the copied payload with the signed grant, and verify the scanner opens the appropriate role tools directly. Repeat on physical phones before claiming optical or system clipboard coverage.

### PDA 1.42 · Active effects, Chronology and local schedules

In normal and tactical mode inspect combined bonuses, including a science kit expiring. Check dose and health filters during simultaneous damage and recovery. In one minute in a medium anomaly with a fresh science suit and no perks, expect 42.5 health and 7.5 durability lost in two separate rows. Cross a minute, a death and a day boundary and verify that amounts are separate.

Use an offline package signed with a synthetic event key. An invalid organizer key must not expose settings. Save a local schedule with a valid key and check its time, local-only confirmation and absence of training speed controls. Open and leave rehearsal and check that the live save survives. See [the 1.42 comparison](pda-142.md).

In tactical training, start an emission with no saved rows. Open local settings and verify a countdown rather than an empty schedule message. Check that the scanner and emergency injection remain reachable. For the first observed shelter tick after a gap, run the [1.42 comparison](pda-142.md) and the phase-f and wearable tests.

### Android window regression

On Android 15 or later, check gesture and three-button navigation with both system bars visible. On entry, normal and tactical home, check the full callsign plate, status actions and every dock label. Rotate both ways around the cutout, then open and dismiss the scanner keyboard. Require no overlap, double padding or lost taps after resume.

### Staging simulator

Run `npm run build:stage` and `node tests/stage.cjs`. Set PREVIEW to a screenshot path prefix. Check the same character through direct PDA scans, sidebar changes, signed handoffs, cancellations, recovery and reset. Confirm that standby, tactical and landscape use the integrated renderer, mobile controls can stay pinned, and the training save at /play/ remains unchanged. Run against the deployed URL using STAGE_URL.

## KPK 1.66 offline additions

Run npm run build:stage, node --test tests/offline-166.test.mjs and the command-ui, map-pins and stage scripts in tests with PREVIEW set. Verify upgrade from an existing simulator session, recruitment and replay, addressed deputy authority, an order with location, the fixed crosshair, pin drag and the shared map revision. At narrow widths inspect the order QR, roster, draft editor and quantity controls. On hardware check the torch, compass permissions, beacon search and return to live exposure, and scan the densest deputy and shared-map QR across two phones.

### Connected faction checks

Run `node --test tests/faction-sync.test.mjs tests/offline-166.test.mjs tests/service.test.mjs`. In a connected synthetic event, inspect the roster with no signal, pending edits, a failed manual sync and reconnection. Check concurrent edits from a deputy and leader, receipt of a QR order before network delivery, revoked permissions and an unrelated enrolled player. Check a roster removal separately from expulsion.

In `tests/command-ui.cjs`, check short orders, blank input, the sent-order map shortcut and flag, then invalid, valid and repeated marker reports through Сканувати ID. Inspect the narrow-screen result and the open order QR.

## KPK 1.73 regression pass

Run `tests/scanner-173.test.mjs` with Node 26.15.1. Present the same synthetic reusable card through a canvas video for longer than ten seconds. Confirm a single redemption, a stopped stream, an explicit retry and a distinct second redemption. In `tests/sector.test.mjs`, retry and cancel an invalid rescue code, reopen, complete a rescue and expire a later rescue window with the scanner open. Only expanding the organizer disclosure can start another scan.

Use Node 26.15.1. Run npm run build:stage, then node --test tests/*.test.mjs. Set PREVIEW to a local screenshot prefix and run tests/stage.cjs, tests/command-ui.cjs and tests/map-pins.cjs with Node. Include the standalone mobile checks above and apps/pda/prototypes/v5/appearance.test.cjs with a fresh demo. Review open dialogs, camera denial, stale credentials, publication retry and offline recovery. Check [detector behavior](sensor-173.md) on phones before making radio or background reliability claims.

Use tests/kpk-173.test.mjs for exposure at 90 and 91 seconds, missed emissions, midnight, six hours, lethal dose, rescue and repair tariffs. Check the preceding live state after leaving rehearsal. Verify the death screen offers both eligible kits and only organizer commands after the window. Confirm a second use fails and no duplicate reward arrives on reconnection. A device capability report is distinct from exercising that device.

Run tests/profile.test.mjs with PREVIEW set. Inspect warning-landscape and warning-tactical after scrolling with an active detector signal. The warning must sit above the scroll area, clear of the map and navigation. Rotate back to portrait and open the detector to check that no detached warning remains.
