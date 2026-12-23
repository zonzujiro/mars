# Phase B verification

KPK owns the game rules. Use the existing v5 instrument, scanner, equipment and recovery surfaces. The [reference app](https://vitojacksonold.github.io/kpk/) HTML used here has Git blob 9f9b8211edfbd48ae978cbb32b41fc88419ae016. The [sensor firmware](https://github.com/vitojacksonold/kpk/blob/main/firmware/mars_sensor/mars_sensor.ino) has blob c47ec654783bc9dfeba9278a97ea3ec640b59c36. Run `node tests/kpk-reference.cjs /path/to/index.html` on that local snapshot. The trace blocks external requests.

## Training walkthrough

Generate a synthetic package for the current local signing identity with `node tests/phase-training.mjs .local/Phase-B.mars`. Import it on a clean training installation. The fixture uses event TRAIN. An existing installation of the same event may retain prior progress.

1. **05** Open Сканер. Enter MARS:TRAIN:MED50:A1 twice. The initial scan consumes it even at full health. Repeat with SCI, ANTI and VODKA. MED75 has A1 and A2. MAP and RADIO reopen the same journal entries. ANABIO requires an announced cycle. Test a simulated purchase in Тренування and inject from the scanner during the warning.
2. **06** Scan MARS:TRAIN:SUIT:STALK-A1. Inspect Спорядження through Модулі. Use a training anomaly for wear and open the repair request. At 50 durability the quote is 1,050 ₴. The request does not debit or repair. Merchant settlement belongs to story 10.
3. **07** Open Симуляція. Choose 1× and announce an emission. Test entry into a shelter and exit before exposure. Local organizer settings are available for training packages until role issuance in story 11. Saving even an empty schedule switches to local time. Local changes are not published. Perk calculations can be tested independently of automatic achievement grants in story 14.
4. **08** Open Датчик from Модулі. Select a MARS- device. Adjust sensitivity and verify configuration writes. Real readings replace manual training controls. Disconnect to return to training. With a real device, check wearable alarms independently of the PDA. Repeat with overlapping beacons, Bluetooth off/on, phone locked, browser and APK offline. Compare readings with captured frames. No physical capture or device sign-off was available for this build.

The browser test injects a synthetic Web Bluetooth service. Protocol tests supply synthetic packets and a fake transport. Neither demonstrates background operation or physical radio reliability. Never use training stock or organizer controls for a live event.
