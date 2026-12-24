# M.A.R.S. game domain model

Draft 0.2. V1 supports QR interaction triggers only. Other trigger types are design options for later releases. The rules below describe the domain, with no runtime, storage format or API implemented. All examples are fictional.

## What happens if I find the clue first?

Imagine finding a photograph before anyone tells you to look for the missing shift. It appears in **Журнал** immediately. Nothing on the phone hints that a particular quest exists. Later a briefing makes that quest available. The same photo can now appear under the quest, with its original discovery time. Whether it satisfies an objective depends on what the objective asks you to do.

This distinction drives the model. **What I possess, what I know it relates to, and what I have accomplished are separate facts.**

## Who owns what

| Concept | Meaning and identity | Authority |
| --- | --- | --- |
| Game | Authored scenario with a stable game ID. May be run more than once. | Organizer CRM |
| Event | One scheduled run of a game. Owns its roster, participating factions and valid passes. Replaying the scenario creates a new event. | Organizer CRM |
| Release | Immutable player content and rules for one event. A package delivers one release. Many phones can install the same release. | CRM publishes, PDA verifies and pins |
| Player | Person playing. An optional online account establishes ownership when saving. Offline play needs no login. | Player and account service |
| Character | Fictional identity with a stable ID, biography and possible history across events. Can start locally before account linking. | Player edits, organizer reviews public revisions |
| Participation | One character playing in one event. Records participation ID, event ID, character ID, callsign and assigned faction ID. Owns the progress history. | Organizer assigns faction, PDA records play |
| Faction | Stable group identity with a display name and PDA theme. Each participation has one assignment in this draft. | Organizer |
| Pass | Organizer credential for an event and faction, optionally bound to an individual registration. Its scope and reuse policy need a decision. | Organizer issues, PDA checks |

Proposed relationships

```text
Game ──< Event ──< Release ──< Quest ──< Objective
           │           ├─────< Interaction trigger ──< Rule
           │           └─────< Material ──< Asset reference >── Asset
           └──< Participation >── Character >── Player (once claimed)
                     │                 └──< Dossier revision
                     ├── one assigned faction
                     ├── one pinned release when play starts
                     └── private history → journal and quest progress → optional backup

Trigger rule, start or milestone ──< Grant >── Material
Quest ──< Conditional link >── Material
```

An arrow ending in a fork denotes many. All content references resolve inside the pinned release. Scope progress by participation and release. Use stable IDs for references, never titles, translated labels, array positions, callsigns or email addresses. Preserve historical callsign and faction even if the character changes later. Two people called Хорт must never inherit one another’s history.

The four demo themes are Привид, Х.І.М.І.К., Вільні and Бандити. Науковці is an alias for Вільні in this project. The Bandits label **Муткі** and Ghosts label **Накази** both refer to quests. A demo theme switch changes presentation only.

## Interaction triggers

An **interaction trigger** describes something the game can recognize. An **occurrence** records one recognized action during a participation. A **rule** decides what that occurrence changes. This separation lets organizers attach several independent outcomes to one clue.

For example, the physical QR at a radio identifies trigger C. Scanning it can grant a public photo to anyone and satisfy a repair objective only for someone already on that assignment. The player who arrives early keeps the photo and can return later for the objective.

### What the CRM authors and the PDA evaluates

| Concept | Required meaning |
| --- | --- |
| Trigger definition | Stable trigger ID within the release, kind and source matching criteria. V1 accepts only `qr` with an event-scoped gameplay marker ID. Each marker resolves to one trigger in a release. |
| Rule | Stable rule ID, trigger ID, eligibility conditions and explicit outcomes. Conditions can check faction, active objectives or established facts. Outcomes can grant materials, reveal quests or links, or credit an objective. |
| Occurrence | Unique action ID, participation, pinned release, trigger ID and local sequence. The PDA supplies these from the current run. The source cannot supply its own rewards. |
| Outcome | Record the responsible rule and target ID alongside the action. Each material, revealed link or quest, and objective credit is applied once per participation. Keep provenance separately from ownership. |

**V1 boundary.** Only a gameplay QR can produce an interaction occurrence. Organizer passes, installation codes and potential sharing codes belong to separate flows. Starting grants, opening a file and checking quest prerequisites still work as ordinary game rules. They require no additional trigger types.

### Supported and future sources

| Kind | When it would fire | Scope |
| --- | --- | --- |
| `qr` | Deliberate scan of a recognized gameplay marker | V1, offline |
| `beacon` | Enter the configured proximity range of a known BLE transmitter | Future. Require sustained signal and a clear exit before another entry. No exact distance assumption. |
| `zone` | Enter a geographic area with sufficient location accuracy | Future. Define boundary tolerance and re-entry. No GPS requirement for v1. |
| `gesture` | Complete a specified motion during an active interaction | Future. Evaluate locally using available motion sensors. |
| `handoff` | Accept an eligible transfer from another player | Future. Receipt stays distinct from original discovery, even if transported by QR. |
| `time` | Reach a scheduled moment or elapsed duration | Future. Define offline clock and missed-deadline behavior before enabling. |
| `quest_completed` | Another quest first transitions to complete | Future. Automatic reactions are distinct from checking an existing prerequisite. Reject circular reactions. |

Treat sensor readings as inputs to recognition. Only a recognized transition would enter game history. Wi-Fi or another radio could later supply proximity observations where supported. Notifications, sounds and vibration are feedback. Delivering them never grants progress.

### Processing one interaction offline

1. Require active play, validate the code’s purpose and event, then resolve it in the pinned release. Reject unknown or incompatible input without a journal entry. The CRM must reject unsupported trigger kinds for a v1 release. The PDA must refuse an incompatible release before activation and retain the last working installation.
2. Evaluate all rules for that trigger against the state **before** the action. If none are eligible, give a generic response and save no future credit. Never disclose which other rules were blocked.
3. Apply eligible outcomes together. Re-evaluate ordinary prerequisites and possession checks until stable. A quest activated by this action cannot also receive credit for a visit required *after* activation.
4. Commit the occurrence, outcomes and updated progress atomically before showing results. Retrying an action ID restores its result. A deliberate rescan creates a new action and can satisfy a newly eligible rule. Already awarded outcomes remain unique.

## Content and rules

| Record | Meaning |
| --- | --- |
| Asset | A local file identified by content hash, size and type. Several materials can use the same file. |
| Material | Journal item with a stable ID, player-facing title, kind, text or asset references. Text, image, audio and video are supported concepts. |
| QR marker | Physical carrier of a gameplay reference for a v1 trigger. Several printed copies of the same reference have the same game meaning. |
| Grant | A route to a material through starting content, an eligible trigger rule or a quest milestone. Each route has its own prerequisites. |
| Quest | A named story or optional task with a reveal condition and explicit completion requirements. It may exist without media. |
| Objective | One required or optional condition within a quest. Examples include earning credit from a trigger rule, opening a material or checking that another quest is complete. |
| Quest–material link | Associates one material with one quest and defines when the association can be shown. Multiple links are possible. A link alone awards no credit. |

**Proposed pilot rules**

1. A participation starts with the release’s eligible starting grants and visible quests. Reveal conditions may depend on faction, known facts and completed objectives. A hidden quest has no placeholder, counter or locked title.
2. Follow the interaction processing rules above. Repeat scans can reopen accessible materials without duplicating progress.
3. Distinguish **already possessed** from **perform after activation**. An objective requiring possession can count an earlier find. An objective requiring a fresh visit needs a qualifying scan after activation. Use local action order, independent of wall-clock changes. A QR scan alone cannot prove physical presence.
4. A story gate can require prior progress before a marker is usable. Proposed default for a premature gated scan is no grant and no stored future credit. Show a generic failure without revealing content. An ordinary free discovery on the same marker remains available. An automatic quest reward is a separate grant.
5. A revealed quest becomes complete when all its required objectives are met. Require at least one required objective per quest in the pilot. Opening an audio entry establishes that it was opened, never that the player heard or understood it. Optional discoveries must not block story progression.
6. Reject broken references, duplicate IDs, circular prerequisites with no entry point and required steps unreachable by an eligible faction before publishing. Keep organizer notes, private rosters and unreleased lore outside player packages. Client-side hiding cannot guarantee secrecy against package inspection.

## What the PDA remembers

Keep a private ordered record of meaningful actions and outcomes. Each record carries an action ID for retries, participation ID, release ID, local sequence, kind and referenced IDs. Device time is descriptive. A single scan may result in multiple grants. A repeated submission of the same action cannot advance the story again.

| View | Derived from |
| --- | --- |
| Journal | One entry per granted material, grouped by source. Keep first discovery, later sources and opening history. Starting items are separate from QR finds. |
| Quest list | Only revealed quests, with active or completed status. At finish, freeze incomplete revealed quests as unfinished. |
| Quest detail | Current objectives and granted materials whose links are visible. Distinguish available from already opened. Show a shared item in each applicable quest without copying it. |
| Unclassified finds | Granted materials with no visible quest link. Use “Без відомого зв’язку” for both independent items and links awaiting revelation. |
| Summary | Only the player’s outcomes and acquired items. No denominator, hidden branches or undiscovered titles. |

**Future sharing proposal.** A handoff uses a separate code authorizing only explicitly shareable material on a compatible release. Check the recipient’s faction and story prerequisites before granting access. A received copy counts for possession only. It cannot satisfy an original-scan requirement. A later original scan upgrades the existing entry. Transferring a complete installation package gives no progress, assignments or discoveries.

## Lifecycle and boundaries

| Transition | Rule |
| --- | --- |
| Prepare | Package installation and registration can happen in either order. A neutral interface accepts a callsign and organizer pass. The proposal assumes a signed pass verifiable with organizer trust information already available to the app. If verification must wait for the package, keep registration pending and the UI neutral. Only a verified pass assigns a faction. A mismatch leaves existing progress intact. |
| Start | Match participation and verified release to the same event. Pin the release. Interrupted downloads never replace a usable installation. Reject unknown, malformed, wrong-event and wrong-purpose codes without changing progress. |
| Play | All core actions work offline. Reopening after a crash restores committed progress. A newer CRM release cannot silently rewrite an active run. |
| Finish | Show the retained items and reclaimable space. After confirmation freeze outcomes and persist the keep list before cleanup. Keep every granted material, including unopened ones, and all assets still referenced. Resume interrupted cleanup safely. Reading retained items later cannot change results. |
| Save privately | After reconnecting, explicitly authenticate and claim the participation. Upload a versioned snapshot with a retry ID. Acknowledge only the saved revision. Preserve newer local work and flag conflicting claims for review. A history backup alone cannot restore media bytes. |
| Publish | Player submits a distinct public revision for review. Organizer approval publishes only reviewed fields. Returned revisions stay private. A pending edit leaves the last approved version visible. A private save alone never creates a public page. |

The website should receive only an approved callsign, biography, optional approved portrait, and selected event participation summaries with faction. Keep raw scans, quest branches, media, pass data, contact details and review notes private. Enforce this at the public data source. The prototype’s visitor toggle only simulates it.

## Worked acceptance scenario

Use synthetic event E1, release V1, participation P1 and quest Q1. All actions through finish occur offline.

| Action | Observable result |
| --- | --- |
| Install V1 before scanning a pass | Neutral UI. No character or quest history. |
| Register Хорт with a valid Привид pass and start | Ghost UI, starting briefing, empty scanned section. |
| Scan free marker A with photo M1 and unrelated video M2 | Both in journal. Neither mentions Q1. No total material count. |
| Open M1, restart and scan A again | Two journal entries from A, one opened. No duplicate credit. |
| Scan gated marker B too early | No reward or hint about Q1. |
| Open the briefing to activate Q1 | M1 appears as opened under Q1 and satisfies its possession objective. M2 stays unclassified. |
| Scan B again | Fresh scan completes Q1 and grants recording M3. Leave it unopened. |
| Finish, interrupt cleanup and reopen | Q1 remains complete. M3 plays. An ungranted item is removed without deleting any asset shared with M1. |
| Save privately, lose the response and retry | One saved revision. No public profile. |
| Submit biography, approve it, then edit again | Visitors see only the approved revision. No journal or pending biography is exposed. |
| Run the same scenario as E2 | New participation and progress. E1 history remains intact. E1 passes cannot register for E2. |

Additional checks for alternate paths

- Scan a marker with two rules, one revealing Q2 and one requiring Q2 to be active before a visit. The first scan reveals Q2 only. Retrying the same action after restart still gives no visit credit. A deliberate second scan completes the visit exactly once.
- Try a registration QR in the gameplay scanner. No occurrence, reward or change of faction results.
- Attempt to publish a v1 release containing a beacon trigger. Reject it. Attempt to install that incompatible release directly. The existing playable release remains intact.

- Scan a pass first without the required verification information. Install a different event’s package. Registration stays pending, no faction is shown and existing records remain unchanged. Verify against the correct event before starting.
- If sharing is enabled, try receiving M3 before meeting its story conditions. No title, grant or credit appears. In a separate run receive shareable M1 before visiting A. A possession check can succeed. Scanning A later adds original credit once and leaves one M1 entry.

## Decisions still open

| Question | Proposed starting point | Consequence |
| --- | --- | --- |
| Can one person play several characters in an event? | One active character per phone per event, with a separate participation for each role. | Switching mid-game needs explicit rules for resuming and keeping records separate. |
| How does an offline pass identify a participant? | Individual pass linked to a roster entry. | Better reconciliation than a common faction code. Offline duplicates still need a conflict policy. |
| Can early finds satisfy later goals? | Allow possession credit, require a new scan for an explicit visit. | CRM authors must select the intended condition. |
| Who can share discoveries? | Per-material opt-in, no original-scan credit. | A forwarded code may spread knowledge. Omit handoffs if that breaks the story. |
| How are characters claimed across games? | Verified account plus a separate participation claim, with organizer recovery. | Requires a recovery and dispute process before online saving ships. |

## Sources and implementation gaps

- [Pilot proposal](android-pilot.md) covers retention, offline constraints and backup alternatives. [Space reveal guidance](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) governs what players may learn. Maintain uncertainty until authorized story reveals.
- The HTML demo uses a single scan flag, label associations, and locally simulated approvals. Its simulated sharing flow explores a future option. The proposed records replace those shortcuts in a future implementation. The example above is an acceptance specification, not a passed device test.
- The existing website serves editorial content through `/api/content`. Public encyclopedia rows and private progress have different audiences. Confirm existing event identifiers and ownership before designing the CRM adapter. No new backend, package encoding or storage technology is selected here.

### Edition 2 · offline operations

The event ID scopes signed M5 operations. A PAY debits when issued. Each recipient commits the effect and operation ID together. Offline devices cannot enforce global uniqueness, attest a payer balance or learn remote revocations immediately. Target codes wherever possible. Live organizer operations require the event authority in the signed manifest and a separately provisioned Ed25519 signer. Training grants have no live authority. Journal NOTE evidence and ordered QSTEP visits remain distinct. HAND requests trader review and QRWD closes the mission.

### Progression and results

Use continuous living time for streaks and cumulative living time for score. Award 50 points per full cumulative hour, 100 per completed mission, 75 per survived emission, 100 per unlock and 20 per discovery. Deduct 25 per death plus another 25 per emission death. A rescue does not erase the death. The displayed SUM is a snapshot for sharing. The explicit finish action archives the summary. A new participation starts with fresh counters. KPK homepage blob 9470f9d191ce213ac55934fd8d09f94da941ad0e changed the wallet video since 9f9b8211edfbd48ae978cbb32b41fc88419ae016. The rules were unchanged.

### Phase E

The training story assignments follow [KPK STORY](https://github.com/vitojacksonold/kpk/blob/dfa9e584a978151524573ca643fe6a9bd22e230e/index.html#L1815-L1825). Q1 belongs to Вільні and МСОП, Q2 to Х.І.М.І.К. and Воля, Q3 to Привид, Бандити and Долг. Membership changes preserve acquired work. Completing Q2 awards currency and instructs physical pickup. A shared copy grants no visit or reward. A later original replaces its copy. Records using the same fallback recording share listening credit.

The [KPK repair handler](https://github.com/vitojacksonold/kpk/blob/dfa9e584a978151524573ca643fe6a9bd22e230e/index.html#L1459-L1466) accepts the original price for a replacement of the same type. The pilot preserves that price for damaged replacements and retains its stricter refusal at full durability. A 50% STALK quote without discounts is 1,050 ₴. Cash records zero account debit.

A base revival retains the original start and recomputes the deadline with current perks. The minimum when all three apply is 765 seconds. The schedule uses device local time. A midnight crossing preserves an active warning or exposure, and awards a completed cycle once.
