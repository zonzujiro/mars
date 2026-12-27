# Phase F · PDA release decision

**Software candidate for field testing. Event release on hold.** No deployment. The [physical trials](phase-f-field-trials.md) remain open. No production signing, emulator installation, event infrastructure, website or registration changes were part of this candidate.

## F28 · Candidate and outcomes

All rows apply to [2097094](https://github.com/zonzujiro/mars-pda/commit/20970941704613ae0817f6360f171fda341adc81), built on merged [#9](https://github.com/zonzujiro/mars-pda/pull/9) and [#10](https://github.com/zonzujiro/mars-pda/pull/10). F01–F07 came through [#8](https://github.com/zonzujiro/mars-pda/pull/8), F08–F15 through #9 and F16–F22 through #10. F23–F27 are deferred. The original v5 design and Journal remain the interaction baseline.

The [deployed KPK](https://vitojacksonold.github.io/kpk/) matched the pinned 1.39 Git blob `0c001aef1d014d40a8a6c64de565cf1825af2037` at both checks. The offline reference harness passed. The planned PDA list has 25 diagnostics. KPK has 27, with bill and repair checked separately and an additional signed printed-card check that v5 lacks. Reference harness success does not establish complete parity.

| Story | Observed evidence and boundaries                                                                                                                                                                                                  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01   | Reference harness passed. Legacy upgrade, record playback, seeking, individual sharing, cancel and finish passed across pilot, commerce and sector tests. No Journal edits.                                                       |
| F02   | Legacy speeds normalize and live clock and rescue deadlines pass in phase-f tests.                                                                                                                                                |
| F03   | Gap, midnight, sensor ordering and new event isolation passed. Wearable writes used synthetic GATT.                                                                                                                               |
| F04   | Stacked treatment and expiry passed with and without modifiers.                                                                                                                                                                   |
| F05   | Tactical scanner denial left manual input and the warning available. Both Status layouts showed treatment. One dose consumed.                                                                                                     |
| F06   | Two original records with shared fallback audio credited separately. Copies excluded.                                                                                                                                             |
| F07   | Profile requirements, contact death and score tests passed.                                                                                                                                                                       |
| F08   | Installation, competing registration, existing progress, failed startup and reopening passed. Physical upgrade remains open.                                                                                                      |
| F09   | Keyed ID, repeat record and quest scans reached the expected modules.                                                                                                                                                             |
| F10   | Home, map, task and fallback paths checked. Q2 rejected an out-of-order stage.                                                                                                                                                    |
| F11   | Signed invitation, reload, withdrawal and all seven faction module screens checked in normal and tactical modes.                                                                                                                  |
| F12   | Positioning tests covered age, accuracy and ambiguous zones. Map pan restored after rotation. No calibrated physical GPS trial.                                                                                                   |
| F13   | Separate feedback sources, Chronology and award screenshots reviewed.                                                                                                                                                             |
| F14   | All catalog items, cash and account repair, Q1 wrong trader refusal, T2 reward and replay checked. Simulator tests cover all three handoffs.                                                                                      |
| F15   | Emission between sending and reopening. Decoded receipt matched the original. Duplicate offline redemption credited once. Development reload used connectivity. Production offline cold reopen passed independently on localhost. |
| F16   | Invalid organizer secret rejected. Live balance, unfinished quest, queued fixture and pending payment survived rehearsal, forced death, return and restart.                                                                       |
| F17   | Cancel, fresh reset and missing-save recovery passed. Storage failure behavior covered separately by storage tests.                                                                                                               |
| F18   | Calibrated frames, contact, five bases, disconnection and stale expiry passed.                                                                                                                                                    |
| F19   | Death and return checked in compact portrait and landscape. Timing, shelter and forced recovery use simulated state.                                                                                                              |
| F20   | Signed peer operations, merchant till, invoice replay, insufficient funds, missions and recruitment tested with synthetic identities.                                                                                             |
| F21   | All 25 checks passed twice in Chromium, including pixel QR round trip. Wrong expectation and missing renderer distinguished in Node.                                                                                              |
| F22   | Browser offline indication, local media decoding and simulated camera denial passed. Native Bluetooth and camera remain untested.                                                                                                 |
| F28   | 99 PDA tests passed with zero skips in the scoped run. All 20 required mobile scripts passed. Production build and offline smoke passed. Android debug APK assembled and signature verified.                                      |
| F29   | Blocked on physical equipment. Clock drift and field timing unmeasured.                                                                                                                                                           |
| F30   | Proceed to physical validation only. Event approval requires reviewing F29 outcomes and the remaining reference differences.                                                                                                      |

## Reproduction and limits

Run from the repository under Node 26.15.1 with installed dependencies, Chromium, JDK and Android SDK. Use an absolute demo directory containing the existing v4 public media. Keep screenshots and builds local. The [individual results](phase-f-checks.md) list the scoped tests. Run the KPK harness against a locally retained copy of the identified blob.

```bash
node tests/kpk-reference.cjs "$KPK_HTML"
npm run build
PREVIEW=.local/pda- node --test --test-concurrency=2 --test-skip-pattern='^E21 ' tests/{lab,architecture,archive,camera,commerce,domain,eligibility,exchange,field,onboarding,peer,phase-e,phase-f,pilot,recovery,results,sector,simulation,storage,survival,transfer,wearable}.test.mjs tests/offline.mjs
node apps/pda/prototypes/v5/build.mjs "$DEMO"
npx cap sync android
(cd android && ./gradlew --offline assembleDebug)
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose --print-certs apps/pda/android/app/build/outputs/apk/debug/app-debug.apk
```

Debug APK SHA-256 `c0f143503c3fedda00ef8915ca905172d527a3ed9f71e6a286f843a2b0fc82f9`. Android Debug signer, v1 and v2 verified. No release signature. Build warnings include large bundles and an ineffective dynamic Bluetooth import.

Initial demo build lacked FFmpeg on PATH. Supplying the existing executable and an absolute output path fixed it. A rotation check observed [98,224] instead of [92,130] when resizing before the pan event. The test now waits up to three seconds for the requested scroll before comparing the restored position. The final rerun passed at 320, 390 and 430 px. Immediate resize during an unfinished gesture remains unverified.

Independent review found the 320 px +1000 split and colliding screenshot names. Wallet labels now have a single-line check at all three target sizes. Live recovery, Lab death and offline share captures use separate names. During test development an extra scanner navigation interrupted the second emission scenario and a test looked for Map under Modules after the normal dock had returned. Correcting those test paths restored both scenarios. The checks exercise linked segments. A complete offline restart with the same outstanding transfer, real optical scans, installation on Android and end-to-end event close on hardware remain unverified.
