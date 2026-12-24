# PDA v5 hazard settings

Edit the exported `balance` object in [domain/balance.ts](../domain/balance.ts). Run `npm run build` and distribute the updated PDA build to all players. Installed clients keep their previous rules until updated. Existing saves retain accumulated dose and health.

| Setting | Unit and effect |
| --- | --- |
| radiation.dosePerMinute | Unprotected dose points per minute at the edge, middle and center. Saved core zones use rad3. |
| radiation.ticksPerSecond | Detector feedback frequency for those three zones. |
| radiation.damageBands | List thresholds in ascending order. The highest reached threshold selects health points lost per minute, even in clean air. |
| radiation.glowDelay | Dose points added to the first damage threshold for Glow. |
| radiation.wolfReduction, unkillReduction | Percentage reductions to health loss from dose. |
| radiation.drinkRemoval | Base dose points removed per minute while active. |
| anomaly.weak, mid | Unprotected health loss per minute. Contact remains lethal. |
| emission.dosePerMinute, ticksPerSecond | Exposure rate and detector feedback during an unprotected emission. |
| homeHealing | Base health points restored per minute. |
| suit | Maximum protection, durability lost at death, emission wear rate and repair price factor. Both sides of a repair use the same price calculation. |
| recovery | Rescue window, revival duration and minimum, and reductions for Darwin, Phoenix and Legend. Time fields use seconds. |
| drink | Seconds per drink, extra seconds with the Bar perk and maximum remaining duration. |
| warning | Ordinary warning in seconds and extra lead time for veterans. |

At the KPK 1.42 defaults a player with 44% dose loses five health points per minute after leaving the zone, before modifiers. To adjust only this band, edit the loss on the row starting at 40. To change how quickly players reach it, edit dosePerMinute instead. Signal calibration stays in the event settings.

Run the simulator diagnostics after tuning. Run `node --test tests/phase-g.test.mjs tests/field.test.mjs tests/results.test.mjs tests/lab.test.mjs` for regression coverage. Reference tests independently pin KPK values so intentional departures need explicit review. Keep the KPK reference intact when testing a local variant.
