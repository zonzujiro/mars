# PDA v5 hazard settings

Edit the exported `balance` object in [packages/game-domain/balance.ts](../packages/game-domain/balance.ts). Run `npm run build` and distribute the updated PDA build to all players. Installed clients keep their previous rules until updated. Existing saves retain accumulated dose and health.

| Setting                                  | Unit and effect                                                                                                                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| radiation.dosePerMinute                  | Unprotected dose points per minute at the edge, middle and center. Saved core zones use rad3.                                                       |
| radiation.ticksPerSecond                 | Detector feedback frequency for those three zones.                                                                                                  |
| radiation.damageBands                    | List thresholds in ascending order. The highest reached threshold selects health points lost per minute, even in clean air.                         |
| radiation.glowDelay                      | Dose points added to the first damage threshold for Glow.                                                                                           |
| radiation.wolfReduction, unkillReduction | Percentage reductions to health loss from dose and non-contact anomalies. They count toward the combined anomaly protection cap.                    |
| radiation.drinkRemoval                   | Base dose points removed per minute while active.                                                                                                   |
| anomaly.weak, mid                        | Unprotected health loss per minute. Contact remains lethal.                                                                                         |
| emission.dosePerMinute, ticksPerSecond   | Exposure rate and detector feedback during an unprotected emission.                                                                                 |
| homeHealing                              | Base health points restored per minute.                                                                                                             |
| suit                                     | Maximum protection, durability lost at death, emission wear rate and per-point repair rates. Both sides of a repair use the same price calculation. |
| recovery                                 | Rescue window, revival duration and minimum, and reductions for Darwin, Phoenix and Legend. Time fields use seconds.                                |
| drink                                    | Seconds per drink, extra seconds with the Bar perk and maximum remaining duration.                                                                  |
| warning                                  | Ordinary warning in seconds and extra lead time for veterans.                                                                                       |

At the KPK 1.73 defaults a player with 44% dose loses five health points per minute after leaving the zone, before modifiers. To adjust only this band, edit the loss on the row starting at 40. To change how quickly players reach it, edit dosePerMinute instead. Signal calibration stays in the event settings.

Run the simulator diagnostics after tuning. Run `node --test tests/phase-g.test.mjs tests/field.test.mjs tests/results.test.mjs tests/lab.test.mjs tests/kpk-173.test.mjs` for regression coverage. The 1.73 tests independently pin KPK values so intentional departures need explicit review. Keep the KPK reference intact when testing a local variant.

## KPK 1.73 rules

The pilot keeps MED50 and MED75 as wire identifiers for standard and army cards. Base healing is 10 points per minute. Standard and army kits restore 30 and 60 points. Army and scientific cards can rescue at 15 HP during the eligible window. Scientific rescue also clears dose. A lethal dose, lethal passive radiation damage or emission death excludes rescue. Verified cards are required for consumables and suits in live events configured with an authority. Legacy packages without an authority retain their package stock. Split catalogs remain available for older events.

A suspended live clock replays one-second steps for up to six hours. Beyond 90 seconds the pilot waits up to six seconds for a fresh detector signal if connected or previously in a zone. A changed or missing reading limits the old zone to one minute. A shorter suspension spanning an emission also checks for a new shelter signal. The remaining time still advances dose damage, deadlines and scheduled events. A longer absence drops historical exposure. Hardware behavior requires separate field verification.

Warnings use the player's own lead time. Consecutive events retain separate effects and survival credit even when their warning periods overlap. The [game domain](game-domain.md) grants a completed event once across midnight, superseding the earlier E06/F28 cutoff. New-day scheduling starts at 00:00:00. On a confirmed contact packet the field applies death immediately. A fatal dose cannot be reversed by a drink on the same tick. Effect durations include the full final second. Scientific kits activate protection from the third use, including eligible rescues. Absorbed dose counts separately from equipment wear. Run `node --test tests/field-audit-173.test.mjs` for boundary cases.

Repair prices come from independent per-point rates. Apply any earned discount to the total and round upward to whole coupons. A matching replacement retains the quoted transaction rules. Historical 1.42 values and screenshots are comparison evidence only.
