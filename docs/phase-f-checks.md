# Phase F · Individual verification results

Candidate `2097094`. See the [release ledger](phase-f-release.md) for scenario boundaries, initial failures and hardware exclusions.

## Required browser scripts

Each script exited successfully on the corrected build. Run each with `PREVIEW=.local/<name>- node apps/pda/prototypes/v5/<name>.cjs "$DEMO/v5-demo"`. Each script needs a distinct output prefix. The field map script was repeated after bounding its pan wait.

- Passed · `chem-home.test.cjs`
- Passed · `exchange.cjs`
- Passed · `field-map.test.cjs`
- Passed · `field-portrait.test.cjs`
- Passed · `field.test.cjs`
- Passed · `flows.test.cjs`
- Passed · `instruments.test.cjs`
- Passed · `interaction.test.cjs`
- Passed · `keyboard.test.cjs`
- Passed · `legacy.test.cjs`
- Passed · `lifecycle.cjs`
- Passed · `mobile.test.cjs`
- Passed · `revival.test.cjs`
- Passed · `roles.cjs`
- Passed · `rotation.test.cjs`
- Passed · `scenes.test.cjs`
- Passed · `simulator.test.cjs`
- Passed · `surfaces.test.cjs`
- Passed · `tactical.test.cjs`
- Passed · `test.cjs`

## Scoped PDA tests

The following 99 individual titles came from the candidate Node test log. Service checks were excluded from selection.

1. pilot and standalone dependency graphs are acyclic and remain separate (1.191693ms)
2. rules and protocol code cannot import UI or access browser state (0.405605ms)
3. storage, commands, views and transport keep their dependency direction (0.397024ms)
4. package offsets and media resources stay outside React (0.207597ms)
5. only opened materials survive completion (1.210876ms)
6. closing a sheet while permission is pending releases the eventual stream (1.387841ms)
7. a late request cannot replace the newest stream and closing releases it once (0.223317ms)
8. denied scanner access keeps manual input available (0.284686ms)
9. two offline PDAs, signed role, transfer, quest, pins (24742.310516ms)
10. a received post is distinct from visiting it, including after repeats (1.389101ms)
11. reports require both original scans and cannot be submitted twice (0.173288ms)
12. legacy progress upgrades on save and remains isolated per game (0.515183ms)
13. stale, unreadable and newer saves survive a fallback registration (0.279426ms)
14. registration remains available before play and archived stories allow re-entry (0.6847ms)
15. closed rounds allow history and resume, inactive characters can still travel to base (0.176868ms)
16. 09 PAY persists debit and targeted receipt once (15.772788ms)
17. 10 catalog and repair with synthetic grant (50.887034ms)
18. 11 signed grants, restricted leadership, commands and removal (39.353866ms)
19. 12 ordered handoffs with wrong trader and replay (16.172863ms)
20. 13 GPS calibration, boundary age and accuracy (0.553521ms)
21. 12 unfinished cross-faction fallback follows acquisition order (0.238457ms)
22. edition 2 requires typed configuration and preserves legacy packs (724.605245ms)
23. two writers cannot consume the same item or overwrite an unknown format (1.947313ms)
24. KPK 1.30 observed trace and one-use rescue (2.808191ms)
25. all seven home policies, strict rescue boundary, revival survives leaving (6.451018ms)
26. dose and emission exclude rescue while hp exhaustion and ordinary hits allow it (0.874998ms)
27. base healing and hazards, no entry hit, gap above 5s skips damage (4.041872ms)
28. lethal dose with simultaneous HP loss persists a readable record (0.606671ms)
29. Organizer simulation · private save, diagnostics and return (4404.146025ms)
30. Checks distinguish mismatch and missing renderer (74.025367ms)
31. Calibrated frames, stale disconnect and reconnect (0.478424ms)
32. F17 retained settings and reset do not share player, roles, queue or claims (0.373765ms)
33. F20 merchant, cash repair, insufficient funds, invoice replay and all quests (80.421289ms)
34. production web pilot opens v5 offline and retains authentic progress after simulation (15065.167038ms)
35. v5 entry, pass scanner and package library share the instrument (1452.554607ms)
36. two isolated browser contexts exchange a multi-buffer synthetic payload (685.544571ms)
37. E04 receipt survives HAND and restart (13.007818ms)
38. E05 general scanner accepts keyed ID (1.40914ms)
39. E06 rolling window at independent times (0.460083ms)
40. E09 independent story assignments and legacy packages (1.142723ms)
41. E12 copies carry no visit or quest credit (6.228992ms)
42. E13 actual health gained (0.598571ms)
43. E17 countdown follows original start and midnight (8.442761ms)
44. E25 isolated rehearsal, rewards and reset (21.106136ms)
45. E06 phone and wearable follow independent midnight rules (1.528578ms)
46. E06 failed wearable write reports failure, overlapping updates coalesce (0.916349ms)
47. E06 exact midnight resets an expired cycle before credit (0.302516ms)
48. F02 ordinary sessions always use the real clock, including legacy speeds (18.471599ms)
49. F02 rescue ends at second 90 or 120 including suspension (0.605612ms)
50. F03 KPK gameTick gaps and detector packet in input order (0.72753ms)
51. F04 drinks extend remaining time, including a newly earned perk and expiry (5.590282ms)
52. F05 a reserve works only once per announced cycle (7.29257ms)
53. F06 two originals sharing fallback audio count independently, copies earn nothing (0.834619ms)
54. F07 death in contact and rescue in existing shelter use actual zone history (0.430814ms)
55. F03 moving back across midnight rebases the same deadlines (0.245856ms)
56. F03 suspended time cannot sample shelter or grant safety (0.325655ms)
57. F12 one mapped base is usable, generic shelter and uncalibrated distance are not (0.442804ms)
58. F14 default shop prices and independent billed payment after reload (25.035867ms)
59. F15 exact receipt survives unrelated codes and twenty newer ledger entries (4.533826ms)
60. F13 field feedback keeps actual changes and separates consecutive sources (0.511213ms)
61. F28 event close · reconnect packet, midnight, score and clean next event (1.555658ms)
62. Pilot progression, sharing, package isolation and concurrent installs (14738.407272ms)
63. publisher rejects incompatible manifests before signing (516.887366ms)
64. legacy library keeps one current game and archives only opened items from completed games (1300.924465ms)
65. field startup failure leaves the investigation playable and retry preserves progress (1018.303423ms)
66. 14 thresholds, timestamps, hidden awards and reload (9.597674ms)
67. 14 death resets streak and exposure flags, keeps total time (1.117794ms)
68. 14 warning clock and contact-only death (0.445063ms)
69. F07 saved profile needs all fields and a full legend to earn the award once (0.301136ms)
70. field installation, competing registration, profile, reload and finish (21980.436592ms)
71. sessions isolate actors, preserve identity within one turn and roll back failures (1.45058ms)
72. each command step preserves prior snapshots and inactive trade actors (1.308911ms)
73. cash, inventory and seller receipts are independent and replay-safe (1.089754ms)
74. laboratory copy cannot substitute for original evidence and the bonus is awarded once (14.470238ms)
75. death and continuous return to base use explicit elapsed time (0.74292ms)
76. delayed retirement checks identity and re-entry keeps history separate (0.290386ms)
77. historical migrations are idempotent and leave the input unchanged (0.506263ms)
78. trade profile, round and restore commands maintain consistent phones (2.074161ms)
79. editing a roster member preserves earlier membership and other records (0.581062ms)
80. per-game storage shares only preferences and blocks scene writes (1.578528ms)
81. storage failure keeps the character and layout intact and clears the warning on recovery (1.579198ms)
82. a failed read cannot overwrite an existing character with the fallback fixture (0.181678ms)
83. tactical action uses the mounted preferences adapter (0.997206ms)
84. invalid simulation and layout records are never replaced by demo defaults (0.251896ms)
85. a stale field cannot undo retirement or recreate a removed save (0.249736ms)
86. 05 signed inventory, target, repeat, treatment and discovery (4.419627ms)
87. 05 only purchase stores reserve, immunity lasts a single cycle (7.577572ms)
88. 06 suit channels, replacement, wear, repair window and cap (1.264082ms)
89. 07 configured midnight clock, empty list, gap and late join (1.40216ms)
90. 07 veteran lead, crossing, shelter latch and new cycle (5.952407ms)
91. 07 skipped exposure finishes once on next step and malformed saves are rejected (1.214843ms)
92. 06 shared merchant stock and prices (0.207608ms)
93. link direction, signaling data and transfer identity are checked before pairing (4.077664ms)
94. assembly enforces frame bounds and completes on the exact final byte (3.118592ms)
95. a cancelled receiver ignores delayed answers and channel callbacks (1.132044ms)
96. stopping during ICE gathering detaches the callback and never publishes an offer (8.316912ms)
97. 08 synthetic firmware frames, calibrated edges, continuity and stale timer (1.024896ms)
98. 08 relative config includes active and next-day events, 3h and eight-event limits (0.814168ms)
99. 08 fake GATT select, write, forget, reconnect, drop and late notification (1.099334ms)
