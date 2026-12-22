# M.A.R.S. v5 playtest review

## What was tested

The published playground was exercised in Chromium at 390 × 844 using four synthetic characters. Each run started with initialization, selected a permission set, scanned medicine twice, received a shared document, scanned a laboratory document, reported to headquarters, returned to Стан, encountered radiation and an emission, died, revived, opened the profile, left the faction where applicable, and ended with a simulated organizer-confirmed death and archive review. The initial balance was 750 ₴ and both medicine scans granted items in every run. All four runs advanced through the same three steps. This confirms a working demonstration and also exposes missing rule checks.

The leader generated invitation, report and expulsion codes. The trader created a custom information sale and used simulated settlement. The organizer edited the achievement reward. Separate two-browser tests exercise the invoice and receipt exchange, replay of an already paid request, and document sharing through generated camera frames. No physical sensor, field network or physical camera was used. There is no real game-end procedure to test.

## Immediate design change

In the original trader test, the first character tile began at y=583 and the dock at y=780. The five default optional widgets duplicated major destinations. The revised Стан keeps character status first, displays hazards and one expandable update summary, and defaults to just the active faction assignment. The role-specific action and personal chronology are direct links. Other widgets remain optional. The initial v5 preset is migrated by exact array match because the original version stored no customization flag. An intentionally restored identical arrangement cannot be distinguished from the initial preset.

## Gameplay findings, ordered by consequence

| Priority | Flow | Observation and next acceptance check |
|---|---|---|
| P0 | Death | die clears the zone and storm and stops the clock. Відродитися works on the spot. Show the search phase, eligible bases, arrival and continuous revival timer. Test leaving the base mid-countdown. Preserve ordinary-death history. Separate physical loot from digital possessions. |
| P0 | Emission | A three-minute countdown kills immediately outside a shelter. Published rules and the wearable draft disagree. Choose the rule set per event before changing the simulation. Verify a base, a shelter, exposure, late arrival and reconnect during the event. |
| P0 | Character authority | No pairing, charge, last contact, reconnect, missed-event replay or actual wearable authority. A dialog or sale screen pauses the demo. Test suspended PDA, lost connection and resuming with a newer sensor state. |
| P0 | Economy and items | New characters receive 750 ₴ instead of the draft’s zero. The same MED marker grants multiple items. Local replay checks cover a paid invoice but do not provide device settlement or unique consumable seals. Test scan, inspect, apply once, interrupted payment, restore, cash exchange and receipt recovery. |
| P0 | Membership and story | Initialization offers all approved starts without organizer action. An expulsion code is faction-wide and voluntary. The leader can issue HQ confirmation without inspecting evidence. Verify a specific member, event, faction, current objective and permitted delivery method. |
| P1 | Exploration | All factions share POST → LAB → HQ. The journal records copies, but quest eligibility is hard-coded. Test a clue with no quest, an eligible shared clue, an original-only site and an actual report to a leader. Avoid revealing relevance before the intended trigger. |
| P1 | Trader | A secret sale records a title and money only. Decide whether a secret is verbal or a transferable document. In the latter case preview and deliver it after payment. Add sales history/export, item issuance and two-way cash conversion if the draft is accepted. |
| P1 | Organizer | Local demo switches act on the current character. There is no roster, remote approval, device replacement, balance transfer, game start/end, reconciliation or aggregate statistics. Test a complete event with two players and a separate organizer. |
| P1 | Achievements | One discovery reward applies locally. Test configurable eligibility, historical bonus amount, award once, character death and carrying achievements to another game. |
| P1 | Field simulation | Map is schematic. GPS, base detection and healing, proximity damage, contact death, monster warning, artifacts and equipment transfer remain absent. Psi and helmet were intentionally removed by later decisions. |
| P1 | Mobile interaction | A critical hazard can disappear when navigating away from Стан. Keep a compact hazard indicator beside vitals. Test with the camera open, large text, gloves and sunlight. Maintain a tap alternative to gestures. |
| P2 | History and navigation | Receipts and documents open correctly. Chronology still resembles a flat feed. Group damage by exposure and related sale, payment and item events by transaction. Preserve scroll position. Give modules a predictable return path. |
| P2 | End of session | Character archive is only locally available. A normal game end should preserve the character independently of permanent death. Verify export or synchronization, then a later event with the same character. |

## Decisions to reconcile

- [Published rules](https://mars.kyiv.ua/rules) specify a two-minute radio warning and death outside a green zone. The December 18 wearable discussion draft S04 specifies five minutes of warning, ten minutes of exposure, +50 dose per minute, with bases and shelters protecting. V5 matches neither in full.
- Published rules require one minute for a possible search and waiting until a search underway is complete. S03 adds 30 continuous seconds at an eligible base. These can be consecutive phases. The one-tap simulator bypass should remain a separate lab control.
- The game domain draft originally excluded original-scan credit for shared materials. The newer design allows some shared clues to advance the recipient. Keep physical discovery and receiving a copy as distinct event types.
- Physical loot, starting funds, exchange commission, and what carries over between characters need a named scenario policy. Do not infer that a physical search erases a wallet or knowledge.

## Reference points

See docs/game-domain.md, prototypes/v2/model.js, prototypes/v5/app.js, the December 18 wearable draft S01–S07, P01–P02, I01–I02, W01–W02 and O01, and the later user decisions. Mobile review criteria include [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [unobscured focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). This is a scenario review, not a full accessibility certification.
