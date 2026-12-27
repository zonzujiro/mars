# M.A.R.S. mobile interaction design

## Connected faction tools

Keep the faction roster and QR actions in the existing command module. With an event service, show the last check, pending edits and a manual Синхронізувати action in the roster. Leader and deputy edits travel on the next signed sync and retry after reconnection. Removing a row does not expel that player. Preserve changes made while a request is in flight. A newly issued order appears in Tasks on receipt, with its optional map point and no discovery credit. Offline QR and service delivery use the same operation ID. A queued command is not confirmation that a player received it.

The faction scanner accepts both player IDs and signed marker reports. Keep the member name with imported pins and reject replay without duplicating pins. Accept orders with any nonblank text through 160 characters, including short grid references. A located order shows a flag on both devices. Open its location from the sent order or from the recipient’s Tasks or Journal.

At launch, show the M.A.R.S. mark on the dark display until the first usable screen is ready. Allow up to two seconds for its visible images and fonts, with no minimum splash duration. Offer reload after eight seconds if startup stalls. Keep the full offline download in the background and retain the previous working version during updates.

If the embedded instrument cannot start, retain the host investigation screens and show a retry button. Preserve the active character and game progress. Never expose playground controls as the live dashboard.

Both simulator surfaces show the action available now. Starting the clock must immediately show Пауза, and pausing it must immediately show Старт. Leaving a camera sheet cancels its pending request. A camera permission failure keeps manual code entry available.

During a trade rehearsal, switching phones keeps each actor's own history. Starting a new character or round clears the previous invoice and receipt. Restoring the trade example starts again on the seller's phone.

In v5, layout and tactical mode follow the device across live play and rehearsal. Rehearsal characters, payments and simulated discoveries stay in their own session. A delayed action for a previous character must never retire the current one.

The PDA is a Ukrainian-language, offline-first field instrument used one-handed during physical play. Optimize for a brief glance, a deliberate action and a quick return to play. Keep the interaction model consistent across roles and releases.

## Player surface

- The glass inside the PDA is the app viewport. On desktop, sidebars and version navigation belong to the playground. Keep app sheets, scrims, camera, feedback, keyboard handling and gestures inside the glass. In the installed app, hide lab chrome. Keep demo scenarios reachable separately in the browser.
- Retain four dark faction identities through typography, casing, illustration, symbols and materials. Keep action locations, meaning and minimum contrast consistent. Use words or icons alongside color. Check Ukrainian text and long callsigns.
- Normal mode keeps Стан, Мапа, Сканер and Модулі in the dock. Tactical mode uses Стан, Сканер and Модулі. Use the transfer action inside each opened Журнал item. Personal QR stays in Профіль and payment requests stay in Гаманець. STALKER styling is always enabled. Swipes follow the visible dock. Tactical Стан keeps a compact Журнал shortcut beside Гаманець. Журнал remains available in Модулі even when the player removes the shortcut.
- Default Стан shows character, current faction objective and a square wallet beside Журнал. Every widget provides information before a tap. Preserve player edits per view and faction. Change content in place, including empty states. Only an in-flow notification may shift the stack down. Keep the map optional and QR scanning in the dock. Follow the [interaction baseline](pda-interaction-baseline.md).
- Keep threats visible during navigation. Do not silently reveal hidden objectives, future steps, quest counts or secret relationships. Link history entries to the evidence, cause or receipt. Preserve separate character, wallet and discovery views of one history.

In the browser playground, continue the Stalker top bezel with thin, non-interactive side rails matched to the same manufacturer and wear. Preserve the glass dimensions and keep the casing hidden with the demo chrome in standalone mode and short landscapes.

## Normal and tactical modes

The demo sidebar offers Auto and 320 × 568, 375 × 667, 390 × 844 and 430 × 932 CSS px PDA previews. Keep the selected phone when rotating and swap its dimensions. Fit oversized previews to the available space and show the resulting scale without changing the selected layout width. Auto returns to the responsive preview.

In the tactical landscape split, align readings, assignment text, events and shortcut labels 14 CSS px from the map edge. Use 8 px between widgets and 6 px on short displays. Keep the objective visible on the smallest phone.

The desktop demo header shows PDA versions and the user flows link. Майстерня КПК in the left sidebar offers Альбомний режим when a horizontal phone preview fits. Rotate the preview in place without changing faction, display mode or screen. Skip the transition for reduced motion. The tactical split follows the PDA display dimensions. Keep this control outside the installed PDA.

Привид keeps its normal warm charcoal surfaces, cream text, amber controls and mint health in Tactical mode. Use warm gray for protection. Keep Tactical typography, layout, alerts and interactions across factions.

The compact tactical Журнал shortcut is one button with a document icon, label and chevron. Open the feed from anywhere on the row. Keep previews, playback and flipping out of this shortcut, including when the newest record is audio.

The tactical portrait map uses up to 62% of screen width in height on tall phones, with a shorter layout for compact displays. Keep the radiation exit instruction and live rate on one line where space allows. Keep shortcut heights stable across flips. On tactical Мапа and Журнал the back action and page title share the top bar with live readings, the death action and clock. Keep journal media types distinguishable with outline icons.

In tactical portrait, combine the callsign, page, layout control, death action and time in one bar. The default Стан opens with the full-width map, followed by any live warning, telemetry and sensor, assignment, recent events and shortcuts. Respect saved widget order. Use Roboto at 12 px for metadata and navigation, 13 px for labels, 15 px for readings and 16 px for assignment titles. Compact spacing on short phones and omit embedded map labels where they would clip. Keep the detail views and flip controls accessible.

On landscape phones at least 560 CSS px wide and at most 560 px tall, both modes move the dock to a 56 px right rail. Normal Стан preserves portrait widget widths, fitting wide and small cards into the available columns. On Tactical Стан the map takes 60% of the remaining width and the independently scrolling panel takes 40%. Size objective titles from the card width at 16–17 px. Compact both faces of the character widget, keep protection visible and use the sliders icon for editing. Keep missing suit and offline warnings. Removing the map gives the panel all available space. Expanding the map keeps the rail and status bar. Rotation preserves the current screen, layer, zoom and map center within the available scroll range.

Both tactical maps offer an opt-in Перевіряти GPS switch in Шари мапи. Show a compact amber pin with an exclamation mark in the GPS status position, with an accessible possible spoofing label for a reported position outside Ukraine, including Crimea within Ukraine. Never infer spoofing from denial, missing or stale fixes. Stop location updates when the map is no longer visible. Keep phone positions off the fictional map and out of logs, storage and transfers.

Модулі → Налаштування → Тактичний режим uses Roboto, amber warnings and stacked readings. In this mode Бандити follow Привид and Вільні follow Х.І.М.І.К. Keep the physical casing and faction identity. Show the active assignment as the emphasized record. New field layouts include Останні події from local history. Keep widget flips, equipment actions and the full-screen assignment.

Tactical Стан starts with an interactive full-width map. Existing field layouts keep their saved order and get the map first if missing. A saved removal stays removed. The map can be reordered, with no flip or alternate size. Use the expand arrow or Модулі → Мапа to open the same map inside the PDA. Back returns to the caller. Keep the layer, marked point, zoom and center as far as viewport bounds permit. Map gestures pan and zoom locally. The offline satellite-style terrain is synthetic, with the existing demo landmarks, no GPS placement or inferred hazard areas.

Normal Стан uses the v4 face structure, typography, spacing and continuous meters. Use a single dark surface for the character, the equipped uniform and a muted faction image for the objective. Keep amber controls and mint health. Respect the faction casing. The old instrument comparison switch is retired. Ignore its saved flag and keep player layouts available separately for normal and tactical modes.

Вільні and Х.І.М.І.К. share blue graphite panels and cyan accents across normal Стан, modules, navigation and action sheets. Бандити and Привид share warm graphite and amber. For Х.І.М.І.К., stack health and dose beside the existing uniform, with mint health and amber dose. Retain the faction artwork, saved widget order, flip controls and dock gestures. Tap the objective to navigate to the existing full quest screen. Preserve each faction’s own illustrations and casing.

In normal mode use the same faction palette for the entire dialog, including the space below short forms, and for notifications, quest progress, focus rings and press feedback. Action icons follow their labels, including outlined strokes and filled symbols. Keep map targets, warnings, health, dose and destructive actions semantically distinct. Preserve the original colors of equipment illustrations and faction casings.

## Choose a surface by the task

Manual scanner entry opens at the top of the glass and focuses the code field once. Keep the field and its value stable during keyboard resizing, including across short landscape breakpoints. Allow Enter and Перевірити to submit. Avoid repeated programmatic scrolling during keyboard animation.

One faction quest occupies a single screen without tabs. Lead with the current objective, keep relevant evidence inline, and show recorded quest events below it when available. Show the current action and its clues first, then completed steps in ascending order with evidence. Keep unrelated previews exclusively in Журнал.

Журнал is a single feed of discovered photos, recordings and documents. Show Передати через QR only inside the opened entry after its content. Keep it out of the feed. Keep quest evidence previews free of these controls. Copies of standalone notes and sample media do not count as original discoveries. Use the same seekable waveform in the journal, quest previews and document sheets. Follow the audio clock, pause on dismissal, and respect reduced motion.

The dock’s Сканер is the single player entry point for reading QR codes, including quest evidence, reports, membership invitations, IDs, payments and receipts. Keep outgoing codes with their source, including Показати звіт on the reporting step. The playground simulator is separate.

Show the payee, reason and amount before explicit payment approval. Dismissal leaves balances unchanged. Гаманець offers Запит коштів and Обмін. Wallet and trader exchange share a two-way touch selector and a review step showing the debit, fee and net credit.

In the Stalker demo, Привид and Бандити share the graphite housing. Вільні use a worn blue Х.І.М.І.К. housing with handwritten tape covering the manufacturer name. Keep the hexagon and sensor exposed. Use the current saved callsign, including after editing or switching factions. The label is decorative and never changes the player identity.

| Purpose                                                       | Interaction                                                                                           |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Brief feedback                                                | Local inline status or short announcement with no blocking dialog                                     |
| Inspect a wallet operation, damage, equipment or a map marker | Inline disclosure or bottom sheet, with context visible behind it                                     |
| Confirm a payment or consequential action                     | Scoped sheet with explicit cost or consequence and a reachable cancel action. Dismissal never commits |
| Read a document, edit a profile, use the camera               | Full-height device screen with a clear Back action                                                    |
| Death, revival or session completion                          | Dedicated state with the next permitted action                                                        |

Avoid page-centered popups. Short sheets fit content. Longer sheets scroll internally. Support drag to expand or dismiss and equivalent tap actions. Keep dismissal available when content scrolls. Do not require a gesture, sound, color, network connection or hover as the only cue.

Use platform Back to dismiss the current layer before leaving the current screen. Restore scroll and focus on return. Preserve form input during incidental redraws. Keep camera streams scoped to the active task. Respect safe areas, soft keyboards, reduced motion, visible focus and touch targets of at least 44 by 44 CSS pixels for primary actions. Simplify the choice without stripping useful context. Keep the map edge to edge with floating layers and zoom. Show journal evidence directly in stacked cards with photos, playable audio or text excerpts. Module shortcuts should convey live state or identity. Opening a wallet operation slides up a compact draggable receipt with the wallet still visible. Keep hover effects optional and pointer-specific.

Chronology cards show the action and its recorded effect before opening details. Show faction transitions with both names, transaction reasons and recorded health changes. Preserve event-time values and distinguish demo actions.
Keep a single primary card on character and quest screens. Use the saved portrait with vitals, and a faction illustration with the active objective. Progress shows completed steps and the current step only. Local tabs must support both taps and horizontal swipes. All roles share one phone frame.
Keep protection, sensor state and effect history on the character screen. Avoid tabs for single readings and taps that repeat visible details. Use the scanner viewfinder for camera input, manual entry as fallback and swipeable examples only in demo mode.

Tactical mode is a saved display preference under Налаштування and Демо v5. Preserve casing, faction presets and evidence. Use graphite, sage, condensed headings, monospaced labels and segmented meters. Keep a separate widget order per faction and restore normal Стан on exit.
Group content with type and spacing. Keep wallet rows, module shortcuts, widget editing and role actions free of individual boxes, outlines or shadows. Leave the hardware silhouette untouched.
Apply the tactical palette inside every screen and sheet. Keep outlined symbols, full-size touch targets, mint action text, underlined inputs and distinct danger states. Preserve evidence, map geometry and QR contrast.

## Interactive rehearsals

Launch Демо-сценарії from the browser workshop. Keep the chooser outside the PDA glass and state the first action for each scenario. The installed application must ignore playground scenario URLs and omit this launcher, including during rehearsal. Each URL starts synthetic actors in memory with a separate game ID. Retry with Спочатку. The shop starts with a stock item, an editable title and price and, for secrets, a separate text field. The linked path simulates receipt delivery in one browser. The disconnected path presents the receipt to the seller scanner. A payment is credited once against an outstanding invoice. QR-only payloads are readable outside the UI. Use fictional data.

Discovery opens a sheet with a journal destination and only an earned step update. Joining requires confirmation before the faction transition. Keep the casing tied to the selected faction. Use reduced-motion preferences. The radiation sequence starts at 45% and uses the simulator clock and existing damage rules.

Trading is a standalone module. Traders have no faction quest, widget for it or quest progression. Scanned materials still enter their journal. This exception follows the trader role, not the ability to sell secrets. Trader dashboards include a full-width Торгівля widget with turnover, completed sales and open invoices. Use a separate layout for traders so switching roles preserves customization. Bandits may add the widget for information and custom sales. Maintain access through Модулі even if the widget is removed. Keep the catalog and sales in Trading, balances and money requests in Wallet.

The demo links to a Ukrainian step-by-step walkthrough outside the PDA. Trading lists paid sales inline. Do not offer free item issuance or JSON export in Trading.

Normal-mode modules and walkthroughs share v4 typography, left-aligned titles and amber controls. Keep the Wallet balance card, flat amber wallet-and-arrow and opposing-arrow actions, unboxed signed payments and receipt sheet. Use multiple reconciled synthetic credits and debits in the demo. Keep tactical controls flat.

Wallet displays one digital balance, with no balance flip. Physical cash is handled by the players. Show exchange direction, fee and handover amount before confirmation. Record only the signed digital change, fee and resulting digital balance. Use condensed PDA lettering and open history rows.

Use whitespace first. Group related content at 8 px, elements at 16 px and sections at 24 px. Allow 32 px before confirmations and 20 px at screen edges, with compact exceptions on narrow or short displays.
Keep live threats independent from the dismissible in-flow stack. Collapse alerts on Стан. Log silently by default. Give each actionable or unexpected notice its own lock-screen card. Routine scans, spending, equipment, recovery and dose ticks stay in history. Notify for anomaly damage, incoming transfers, expulsion, game start, quest completion and achievements including their bonus. Keep the emission countdown and protection in one live warning, then send one all-clear. Summarize missed sensor changes once on reconnect. Preserve scroll position. Low sensor charge (10% in the simulator) and failed saves need persistent warnings. Keep all history. Swipe either way to dismiss a notification. Tap the stack, pull down from the bar or use Modules to open a floating notification overlay with full-display blur over the current PDA view. Keep the casing sharp and restore the underlying scroll position on dismissal. Individual close and Закрити всі only clear notifications.

Ordinary death uses a full-glass faction scene. Keep the recorded time of death fixed. Show the search period, the eligible destination, then the continuous 30-second revival timer. Keep demo shortcuts outside the glass. Tactical mode skips the photograph. Respect reduced motion.

Slide the notification center down from the top. Swipe up to close without clearing cards. Give scrolling priority in long lists and respect reduced motion. Keep routine base and shelter presence silent. Surface gameplay effects such as healing, protection during emissions and revival. Reserve warning styling for active hazards.

Faction leaders have an editable roster widget with direct QR invitation and a roster preview. Preserve the player layout separately. Use faction base artwork in normal mode and omit photography in tactical mode. Count only locally registered faction members.

Майстер гри uses an editable organizer widget with session status, local roster and active sensor counts and direct registration. Keep scenario controls reachable above the roster. Store this layout separately from the player and faction leader layouts.

Use labeled tap choices with an explicit selected mark for game and map options. Reuse faction selection in initialization and registration, preserving who may choose. Keep profile actions unboxed, with icon and label. Check compact widget backs, editor controls, and open sheets at 320 px.

Flipping a widget must preserve its height and the positions of adjacent widgets. Reserve room for the taller face at the current width.

The faction quest shows completed steps in order followed by the current one. Each step has one advancing scan. Optional QR clues remain readable in the Journal and only link to a revealed step. Repeat scans do not duplicate clues in the sequence. In the demo POST accepts a copy, LAB requires the original, and the final scan confirms the leader’s acceptance. Demo Journal samples do not award progress.

The main prototype starts on Стан with two completed objectives and four optional clues in the example character’s faction quest. Preserve existing quest progress. Newly initialized characters and the first-scan rehearsal start without this progress.

Lead with the in-world task. Keep the report QR a secondary icon link for the handoff.

Show complete status changes inline in chronology and equipment history. Expand grouped events only to reveal individual events. Preserve links to documents and receipts. List each credited discovery once, and each outgoing document code once. Show why an item cannot help before offering its use. Settings owns display and sound preferences. Profile and widget editing remain available directly on Стан.

Widget flips leave the status bar and tap destination unchanged. Character shows recent timed effects on its back. Wallet, Journal and dosimeter use the back for recent transactions, earlier distinct materials and radiation exposure respectively. No empty flips. Map shows the marker or faction base, equipment shows inventory and chronology shows recent events directly. Profile and achievement backs show respawn and reward information. Dedicated role and objective widgets stay single-sided. Keep the same tap destinations in tactical mode.

### Financial sheets

Use one amount-first sheet for requests, stock, exchange and organizer bonuses. Keep the currency visible, use a numeric keyboard and require a deliberate action. Enter advances to the reason or dismisses the keyboard. Keep invalid drafts editable. Use the same review layout for payment and exchange, with 32 px before confirmation. Present QR codes, profile and camera explicitly full-screen. Field IDs never choose presentation.

### Shared interactions

Use actionSheet for choices, inputSheet for editable drafts, detailSheet for evidence and confirmSheet for a commitment. The shared presentation layer owns the close control, focus, gestures, error feedback and accessible title. Preserve dedicated full-height camera, manual entry, document, profile, QR and widget editing tasks and the notification overlay. Use actionBar for shortcuts and entityPreview for participant identity. History rows open evidence or a receipt only when there is additional content. Grouped records expand inline.

Confirm before consuming equipment, removing a physical record, issuing an expulsion code, announcing an emission from the game master screen, leaving a faction, ending a character or closing a session. Show the consequence, an explicit verb and Скасувати. Cancelling has no gameplay effect. Simulator time and event injection remain separate shortcuts. A leader issues the addressed code only after confirmation. The receiver changes faction when that code is scanned.

### Permanent retirement and re-entry

Мене вбили always starts ordinary revival. Only the player retires a character via Модулі → Профіль → Завершити історію персонажа. Use a dedicated warning and continuous three-second hold. Cancel on early release, leaving the control, losing focus or hiding the app. Archive the portrait, faction, time and read-only history before leaving play. Keep the farewell atmospheric in normal mode and text-first in tactical mode.

A new identity starts as Вільні by default. The master scans its request and issues a response for that draft and session. A browser simulator shortcut emulates the response. This local prototype does not authenticate the issuer. Keep the session, sensor and consumed-code history. Start fresh inventory, finances, discoveries and quest progress. No master approval for retirement.

Farewell artwork follows the archived faction. Привид uses a misty radio forest, Х.І.М.І.К. a laboratory, Бандити a rail yard and Вільні a sunset trail. Keep a custom portrait if provided. Preserve the photo-free tactical view, casing, live labels and existing geometry. Verify with node apps/pda/prototypes/v5/farewell.test.cjs <built-v5-directory>.

## Pilot integration

After pass activation the v5 dashboard is the entry screen for P1 and installed games. Keep the neutral registration, library and finished-session archive available independently. The objective shows the current authorized instruction. Журнал and the discovery tile refer to the active pilot records. The dock remains visible while scanning, reading, reporting and sharing. Gestures on a scrollable clue map stay inside that map.

Симуляція opens a separate rehearsal with a persistent ДЕМО label and До гри exit. Exercise wallets, role changes, the simulated sensor, death and game closure there. The field status also labels simulated readings. The dashboard and rehearsal use separate character snapshots. Tactical mode and widget preferences are device settings. Rehearsal scans and payments cannot change pilot quest credit. Preserve the accepted standalone playground controls and role-based flows.

## V5 instrument

Registration, pass scanning, package management and transfer use the neutral instrument. The pass selects the faction for gameplay, archives and recovery. Keep the entry screen centered on wide displays and use the available width in compact landscape. Preserve manual code entry when the camera is unavailable.

## Single active game

Start with organizer QR, player transfer, file import and personal archive. Show the package title before registration. Allow removal with confirmation before a pass is accepted. Once registered, expose sharing and the archive without a package selector. Only explicit finish in the journal closes the event. Prefill callsign and legend for surviving characters. A pass assigns the current faction. Archive access remains independent of character lifetime.

After permanent retirement keep the journal and finish action available. Block investigation routes and new discoveries until a successor is activated. The successor receives fresh quest progress. Previously opened materials still enter the device archive on completion.

## Phase A in PDA v5

Edition 2 uses the same v5 instrument, map, dock, module navigation, layout editor, confirmation sheet and tactical mode as the pilot. Use existing panel surfaces for profile, training, scanner and journal. Recovery takes priority over navigation until rescue or revival. KPK defines gameplay outcomes and timing. Keep presentation and interactions consistent with v5.

## Phase B in PDA v5

Keep the normal dock, tactical map and confirmation sheets. Open the detector from Modules or the status readout. Use the existing scanner for manual and camera input. Show medicine results, reserve and timer there. Recovery keeps the rescue action and allows detector access without unlocking ordinary navigation. Equipment presents durability, protection by hazard, repair request and history. The compact protection reading shows anomaly resistance. Use the simulation panel for training controls and local schedule edits. While connected, hide simulated zone and speed changes but keep local settings available on training packages.

## Simulator controls

The v5 workshop simulator shows its own clock, health, dose, balance, zone, battery and alerts. A single mobile action returns to the PDA by default. Залишати відкритим keeps the panel available for repeated changes. До КПК exits the panel. Dialogs and navigation open on the PDA. Show recovery actions when dead and reset scroll at death and revival. The embedded rehearsal clock advances in its visible panel. Keep rehearsal effects separate from player progress.

### Edition 2 · offline exchange

Wallet shows the balance and a scoped payment or receipt sheet. Cancel keeps the amount. Modules exposes organizer tools and granted roles separately. Training permits synthetic grants. Journal holds discoveries and starting materials. Tasks shows faction work and the tracked assignment. Home and Map follow the selected unfinished assignment across faction changes, then the next unfinished assignment. Personal pins are private and have no checkpoint effect.

### Edition 2 · progression

Досягнення opens from Modules. Show progress, effects and unlock time. Five entries stay hidden until earned. New awards yield priority to emission warnings. Showing the results QR leaves the game running. Only the explicit journal confirmation ends it. Рейтинг shows local score components and, in connected games, the cached standings, personal row and refresh action. Device registration and synchronization diagnostics are in Settings with manual checks available in recovery. Offline packs have no mock leaderboard.

### Edition 2 · Modules

Normal mode uses eight illustrated tiles in two columns. Tactical mode uses an outline list with an extra Map entry. Both retain the profile shortcut and the original docks. Notifications, detector status and settings follow the main entries. Leader and merchant tools appear for granted roles. Settings provides package management, organizer entry where configured, and simulation only for training packs. Keep the integrated player shell free of the workshop strip. Chronology reads the field history. A new award must never redirect Tasks.

### Phase E field workflows

Keep the original v5 dock and player shell. The three extra faction identities use the registration marks, the selected player portrait and a shared v5 casing and suit asset. The task screen separates the faction assignment from acquired work. Home and the map follow the same active quest. Pan the map beneath a fixed crosshair in both modes. Залишити мітку opens a compact sliding sheet with Лут, Аномалія, Радіація and Мутант. Selection places the symbol at the crosshair and reveals the personal layer. Holding a location remains a shortcut. Pins can be reclassified, moved to the center or removed. The dashed region identifies an approximate detector zone. Only a valid calibrated GPS fix earns the position dot.

The Journal keeps one discovery feed and starting material. Expand a record for its content and individual QR. Closing an audio record pauses playback. The existing waveform follows the installed recording. Tasks, awards, chronology, event service and simulation remain outside the Journal.

Wallet opens a payment sheet. Scanning another player’s ID preselects the recipient. Display the immediate debit before confirmation. Keep the original signed payment on its receipt. Show delivery and application separately. A sale or repair scan requires confirmation before spending. Organizer publication uses a preview with device-local times. Any change to the values invalidates confirmation. A server receipt establishes publication only.

### Phase F · Live play and emergency treatment

An ordinary game runs at 1× with or without a schedule or detector. Only a local training package can accelerate play. On Стан keep the existing emission warning above the instrument readings. While the player has a reserve and can use it, place one Вколоти анабіотик action with the quantity immediately below the warning. Keep the warning and countdown visible after injection and show Анабіотик діє in both modes. Scanner and Status use the same dose and guard. No additional Journal destinations or controls. Count playback separately for each original audio record, including records with the same media.

### Phase F · Player journeys

- Keep the existing registration sequence. Offer optional offline setup guidance on organizer QR entry and Bluetooth guidance at the detector. A signed pack, local file and peer transfer still use the existing installation path.
- Follow the [v5 dossier and registration flow](profile-173.md). Offer sensor pairing after package selection, before admission. Keep portrait choice separate from faction selection. Preserve existing character IDs and old aliases. A rightward swipe on the dashboard background opens the dossier while widget, dock and map gestures keep their original behavior. Omit weapon selection in both profile and equipment.
- Route a successful field NOTE to the same Journal reader after storage commits. The reader, filters, media controls, individual sharing, starting material and finish remain in place. A new mission or valid checkpoint opens Tasks. A duplicate checkpoint leaves the current selection intact. Use the tracked step on Home and Map. Faction suggestions remain separate from acquired work.
- Долг, Воля and МСОП use the neutral worn M.A.R.S. casing with colored identification stripes and v5 equipment variants. Recruitment changes faction context independently of the player's portrait.
- Label estimated map positions and show distance only with calibration and a usable position. Display the other place names when a task and shop share coordinates. Pins do not advance tasks.
- Use the committed history in recent activity and notification details. Keep the achievement queue in Досягнення, separate from active alerts. Acknowledge individual entries or the queue. Hidden awards reveal names only after unlock.
- KPK 1.39 introduces merchant bills. Use the existing merchant surface to group items, edit local shop prices and present an amount. The existing wallet sheet shows the seller and fixed amount. Confirming creates a signed PAY. The seller scans that payment, sees the resulting balance and stops displaying the bill. A bill transfers game currency only. Older v5 SALE codes retain their earlier item behavior.
- A payment is a separate operation from a bill. Each payer can pay a given bill once. If two offline players paid independently, credit both distinct payments once and flag the extra payment. Keep the original payer on the fulfilled bill. An unrelated transfer cannot close a different bill. This last safeguard differs from the live reference's open-bill overlay.
- The original PAY receipt survives later codes. A receipt without stored bytes cannot generate a replacement. Local trader adjustments remain in Каса. Preserve the existing refusal to charge a repair on fully restored equipment pending the Phase F decision.

### Phase F · Organizer simulator (F16–F22)

Open Settings → Майстер гри and verify the organizer signing key for the installed event. The simulator uses the original faction shell, a persistent ТЕСТ indicator, live readouts and a fixed return button even after death. Keep the standalone practice pack and external workshop separate. Preserve the original Journal. Only a synthetic document is shown in rehearsal.

The same module offers optional [password entry on a personal device](organizer-173.md) after key verification. Keep the file fallback visible. Distinguish locking from deleting the encrypted copy. Running all simulator checks also refreshes the six device reports. Keep camera activation a separate action.

Entry waits for the normal save and checks its session and revision. Rehearsal runs in memory with disposable identities and signatures. Closing it or restarting resumes the saved game with normal elapsed time. Reset keeps the profile, faction, clock, schedule, handled events and calibration. It clears simulated encounters, roles, equipment, notes, quests, payments and awards. A missing save can be restored from the original run while still in this session. Unreadable or conflicting saves must never be replaced by rehearsal data.

Use Середовище for calibrated signal presets and manual strength. Час і викид advances the field clock. Стан гравця separates MED75 rescue and forced revival. Codes, trade and roles use synthetic counterparties. The 25 Phase F checks run on disposable players. Local capability checks distinguish permission, API support and actual exercise. Camera exercise requires a separate tap. Neither a cached shell nor a remembered detector proves offline launch or successful reconnection.

### F28 · Wallet amount shortcuts

Keep the four transfer increments on one line each, including +1000 at 320 px. Preserve button height and spacing between targets. Only the Wallet shortcut row uses reduced horizontal padding.

### Phase G · Field feedback and offline exchange

Status keeps the tracked task visible during dose warnings. Both modes show current health loss in clean air and prioritize the emission countdown and injection action. Map labels must leave neighboring targets tappable. Show local clock times in task and field history.

Use the existing profile and equipment sheets for weapons and suit condition. Show a supplied callsign alongside the player ID. The ID remains authoritative. Organizer card printing stays behind the event key. Preserve Journal discovery, media, individual sharing and completion. See [hazard settings](pda-balance.md).

### Phase H · KPK 1.42 roles and detector

Use the existing organizer QR sheet after scanning a player's ID. Show the role and intended recipient together. Copy shares that same signed code. If clipboard access fails, the QR remains usable. Unlike a generic role code, the existing M5 grant is tied to one player and device key.

On successful activation, open Trade or Faction Management inside the current shell. Confirm the role and show how to return through Modules. A leader sees the faction and how to invite a recruit. A replay, wrong recipient or rejected grant must never open privileged tools. Returning to ordinary player status removes both roles. Keep Journal, registration and the two navigation modes unchanged.

The detector clears a stale zone after more than six seconds. As in KPK 1.42, silence preserves the previous near-anomaly sample while another packet outside that range breaks the sequence. A disconnect also clears the zone while preserving the previous sample for reconnect during the same session.

### PDA 1.42 · Active effects, Chronology and local schedules

Keep aggregate effects in Досягнення → Сумарні бонуси. Show the active dose threshold, medicine, drink, recovery, protection, warning, repair and wear effects, including temporary science protection. Equipment continues to show combined protection including the suit.

Use the existing Хронологія page. Start with all events and let the player filter health, dose and suit history. Keep simultaneous effects distinct. Show live changes from half a point onward, update one row per cause per game minute and separate lives and days. Retain up to 200 rows. Suit history includes repairs. Old saves retain their text, without reconstructing missing effect details.

A verified organizer in a package without a service can edit this PDA’s schedule and signal thresholds. Display active or upcoming emissions from the saved schedule and keep the local save explicit. Live organizers never get training speed controls. Service publication keeps its existing preview and confirmation.

The organizer schedule status follows the running emission first, including its warning after a row is removed. Otherwise it shows the earliest unconsumed scheduled event. Keep the same v5 controls, save action and layout.

## Offline entry without a package

On the sector entry screen, keep organizer QR, player transfer and file import together. Follow them with Тренування без пакета. It opens the existing v5 player form and PDA using synthetic content. Practice has a separate local save. Reopen it from the same button after a restart. Модулі → Налаштування → Пакети ігор returns to entry. Recovery also provides an exit. Practice uses simulated signals, leaves the real detector alone and creates no event archive or results.

The bundled practice package uses the v5 terrain, three synthetic routes and existing Journal records. The tracked objective opens from the home card. Enter the checkpoint codes listed in Контрольні точки through the scanner. Final handover uses the regular trader flow. Existing practice saves keep accepted steps.

## Android system bars

Keep the entire PDA, including its faction bezel, status row and navigation dock, inside the usable Android window. Capacitor applies system bar and cutout margins to the WebView on edge-to-edge Android builds. The surrounding window stays dark. Do not hardcode a phone-specific offset or add another inset to the embedded field.

## Staging website

The site opens directly into the v5 browser playground. Start the desktop preview at 390 × 844 and fit it to smaller windows while retaining full-size touch targets. Keep phone browsers full width. Вхід у гру opens /play/ for game packages, training, registration and archive access. КПК та симулятор returns to the playground. The Android build retains its own entry screen.

The staging playground mounts LiveSector with the same Field renderer, Journal, trade, equipment, quest, health and recovery code as a packaged game. The lab supplies a synthetic player, simulated signal, controllable time and signed counterparties. A sidebar action and an in-phone action share the same queued state transition. The phone handles confirmation of bills, sales, repair quotes and faction invitations.

Keep simulator controls outside the glass. In the staging playground and standalone v5 desktop preview with the phone upright, fit the default simulator controls without scrolling from 1280 × 768. Allow scrolling for expanded tools and smaller windows. On narrow screens open them from the header, with optional pinning. The session save, device signer, tactical preference and widget layouts belong to this tab. Reload pauses the clock and clears the radio signal. Reset affects only the simulator. Real games and the independent training package remain at /play/. Do not migrate the old prototype save into the game.

## Offline field additions from KPK 1.66

Keep the v5 dock, both display modes, package entry and Journal. Use the existing Tasks screen for received orders. Order text and coordinates stay outside discoveries and scoring. The faction module owns its roster, addressed grants, outgoing orders and distribution. Players open marker sharing through map layers. A leader can remove a roster row without expelling that player. Deputies cannot appoint, revoke or expel. A roster action produces a QR for the recipient. Issuing that QR does not confirm delivery.

The map starts north-up. Heading is informational and never rotates the map. A deliberate two-finger twist rotates the terrain and reveals a north-up reset. Keep the fixed sight, four v5 categories and hold shortcut. Offer direct drag and naming of personal pins. Show the grid reference at the sight. Without geographic calibration or an explicit package scale label the grid schematic. See [map interaction and verification](map-173.md). Use the organizer screen to save a local draft of shared buildings and points. Publish the whole shared overlay as a versioned QR without replacing private pins or the underlying game package.

Default to one merchant, including the simulator. The optional field.splitShops flag retains split catalogs for existing events. Preserve historical targeted vouchers. Existing game packages assign the first explicitly faction-matched story on recruitment only if not yet started. New merchants can print reusable cards with the organizer's signature. Keep single-use stock as the default. Beacon search is only available during a connected, authorized organizer session. Show estimates only with enough signal and direction evidence.

## KPK 1.73 in the existing pilot

The field scanner stops the camera on the first decoded frame. Show the result with Сканувати ще and keep manual input available. Leave the result stable even after a reusable card's cooldown. A new scan, cancellation or leaving the panel clears the result. A recovery scan cannot keep the camera active when the rescue window closes. The closed organizer command disclosure must never start a camera. Transfer and pairing readers keep their existing protocol.

The v5 instrument owns navigation in both normal and tactical modes. Keep the scanner dock, module shortcuts, faction casing, signed packages, local continuity and developer rehearsal. KPK supplies behavior and balance. Historic reference traces retain their original versions.

- [Registration and dossier](profile-173.md) use existing identity and faction surfaces. [Appearance](appearance-173.md) is local to the device.
- [Survival balance](pda-balance.md) drives the dashboard, simulator, rescue, shop and history. Keep the recovery screen and manual scanner fallback. Show the current situation and medication on the dashboard without exposing hidden rules.
- [Trading](trade-173.md) keeps the wallet and seller modules. Confirm a payment separately from redeeming a physical card.
- [Journal and awards](journal-173.md) keep discoveries separate from copies and faction orders. [Map controls](map-173.md) extend the shared map. Start north-up and allow deliberate rotation. Device heading never rotates the map automatically.
- [Detector](sensor-173.md), [organizer access](organizer-173.md) and [event service](service-173.md) retain offline QR operation. Commands and map publication report delivery separately from local changes.
- [Package refresh](updates-173.md) respects the active release. Operator credentials and unreleased content stay outside the repository.
- In landscape, reserve a row below the status bar for the active hazard. Cards scroll below it. In tactical mode the row occupies only the card column so the map and navigation stay usable. Return the warning to the card stack in portrait.

### Asynchronous controls and timers

Start device actions in the initiating gesture. Keep expected failures in the relevant screen and surface unexpected rejections. Timers use the latest state without restarting on every render. Commit field changes only after asynchronous work finishes. Disconnect sensors on teardown, preserving an active connection during registration.

## Wallet keyboard navigation

Enter opens the selected sheet. Tab and Shift+Tab cycle inside it, including the single close button on expanded QR codes. Escape closes only the top sheet, preserves the balance, and restores focus to its opener when still present.
