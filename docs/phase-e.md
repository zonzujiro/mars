# PDA v5 Phase E verification ledger

Base [PR 6](https://github.com/zonzujiro/mars-pda/pull/6) at 9075656. Mechanics reference [KPK](https://github.com/vitojacksonold/kpk/blob/dfa9e584a978151524573ca643fe6a9bd22e230e/index.html), verified Git blob 9470f9d191ce213ac55934fd8d09f94da941ad0e. The offline reference harness exercises selected transitions. It does not establish complete behavioral equivalence. The original [v5 UX baseline](pda-interaction-baseline.md) and [design](mobile-design.md) govern presentation. All browser data below is synthetic.

|Story|Implemented behavior and evidence|Remaining limits|
|---|---|---|
|E01|Reference hash and executable trace, seven faction oracle, payment loss and ID rejection reproduced before correction|No exhaustive recording of every KPK journey|
|E02|Modules, Home, separate training entry and dock. Commerce and online browser tests|Physical Back and keyboard still need device checks|
|E03|Single Journal feed, original starting text, individual records, Back, finish and cancel. Sector and commerce tests|Visual comparison with every historical archive variation remains open|
|E04|Exact signed PAY survives restart, other QR generation and ledger rollover. Browser receipt and domain tests|A legacy debit without the original bytes cannot recreate a payment|
|E05|General ID opens an addressed Wallet. Dedicated scans retain intent. Retry, confirmation and error paths|Real camera, QR distance, permission interruptions and every installation code variant need device validation|
|E06|Minute and resume refresh, serialized writes, midnight warning, exposure and end credit. Fake GATT and clock tests|Physical firmware and independent warning after disconnect unverified|
|E07|Existing optional pairing, profile editing, avatar and five previous callsigns displayed|Six consecutive photo and name changes not exercised on hardware|
|E08|Seven identities rendered in both modes with image decode checks|Additional teams reuse existing v5 casing and suit artwork. Dedicated artwork and every post-recruitment layout need review|
|E09|Validated multi-team, legacy single-team and unrestricted missions. Seven training assignments|Existing signed event packs require their own content update|
|E10|Faction assignment separate from tracked work. Home instruction, current map checkpoint and task progress. Q2 as Привид browser case|Optional narrative and issuer depend on pack content|
|E11|Ordered acquisition, signed HAND and QRWD, shop and recipient checks, physical kit instruction. Exchange tests|Full Q1–Q3 handoffs with physical cameras pending|
|E12|Opened-only sharing, copy label, original upgrade, fallback media identity, pause and seek. Copy archive retention|No exhaustive historical archive migration matrix|
|E13|Health and dose deltas, gear, mission, membership, payments and unlocks feed history|Not every legacy notice is represented by a structured event|
|E14|GPS freshness, calibration, approximate mapped detector zones, independent layers, hold or center placement, type, move and delete|No live calibration or field distance measurement|
|E15|Actual health, radiation and reserve changes. Survival rate, lethal order and exposure tests|Physical alert recognition and timing pending|
|E16|Equipment quote, discount, cash and account amounts. Wrong type, replacement, replay tests|Existing full-suit refusal differs from KPK. Damaged replacements keep original price|
|E17|One recovery start and perk-adjusted deadline, including midnight. Recovery keeps refresh and ID|Power loss, clock changes and long suspended sessions need field trials|
|E18|Wallet sheet, ID, balance, latest twenty, receipts, open warning and late status. Compact and landscape screenshots|Glove and hardware keyboard trials pending|
|E19|Shop catalog, scoped sale confirmation and repeat, handoff, repair and local cash controls|Real trader throughput and stale customer camera scans need rehearsal|
|E20|ID validation, explicit JOIN, same-faction refusal, temporary key import and sign-out|Offline revocation and production operator access remain open|
|E21|Signed organizer publication, preview, revision and release checks, server readback and second-browser application|Pilot client sync every 120 seconds alive or 30 dead also retrieves configuration. KPK config polling is 300 seconds. Publication does not prove detector receipt|
|E22|Immediate dispatch, periodic retry, manual sync, late application and dispute after 26 later transactions|Local pilot returns all relevant PAY statuses. Review volume and retention before deployment|
|E23|Earned and locked groups, progress, combined bonuses, hidden entries, unread indication and history. Results tests|No separate full set of bespoke award artwork. Physical alert priority and muted-device checks remain open|
|E24|Personal score, top twenty and own row, cached timestamp, live summary QR, explicit finish and deferred submission|Tie and visibility defaults are pilot choices|
|E25|Training-only actions, disposable peers, inventory, discovery, quest reward, transfer, achievement, ranking and reset confirmation. Browser and domain tests|Synthetic ranking. No actual event service connection|
|E26|Run npm test, pinned reference harness, v5 mobile checks, debug APK signature check and offline browser smoke. Independent review checked changed paths|Each batch is browser or synthetic evidence only|
|E27|Field protocol below|Open until equipment, observations and operator decisions are available|

## Field verification

Use two Android phones, the signed training pack, a wearable, beacons and a calibrated map. Record model, Android and WebView versions, firmware, package release and clock offset. Compare QR issuance and receipt after interruption, detector expiry after signal loss, reconnection, the rolling warning window, independent warning while disconnected, shelter, recovery, map accuracy, cold restart, failed update and offline finish. Keep timestamps and observed outputs for each device. Do not infer field readiness from APK assembly.

The local pilot leaves disputed settlement, replacement phones, credential revocation, retention and ranking policy to the organizer. No production deployment or real player data was used.

## Candidate checks

The local run passed 84 tests and all 22 v5 mobile invocations. The first revival run timed out waiting for 00:29. The complete rerun passed all three widths without a timeout change. Independent review repeated the exact midnight control and inspected updated payment and Journal screenshots. The pinned KPK harness passed. The offline production preview imported a pack, equipped a suit, reloaded and rejected replay. Android debug assembly and apksigner verification passed. ADB listed no attached devices.
