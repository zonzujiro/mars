# MARS

The PDA lives at the repository root. [Website and organizer CRM](apps/website/README.md) have a separate npm lockfile, Worker build and deployment inside `apps/website`. Run each application's commands from its own directory.

Mobile companion for [M.A.R.S. LARP](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915). The pilot gives players an offline field journal for Sector 7.

The v5 interface requires a signed game package before registration. See the [architecture](architecture.md), [data contracts](docs/data-contracts.md) and [release guide](docs/release-and-testing.md).

**Status** · [P1 web pilot](https://mars-pda-pilot.pages.dev/) and Android Capacitor debug APK share one React/TypeScript application. After registration both P1 and imported games open the v5 field dashboard. See [pilot architecture](docs/pilot-architecture.md). The standalone playground remains available separately. Sharing rules and backup identity are open.

## Engineering guides

- [Architecture and execution flows](architecture.md)
- [Package, progress and transfer contracts](docs/data-contracts.md)
- [Android installation, release and offline verification](docs/release-and-testing.md)

## Field test with a signed package

Use synthetic callsigns only. On iPhone, open the web pilot in Safari, add to Home Screen and launch from there while online. Wait for “Готово офлайн” before disconnecting. On Android, install the test APK. The web app and APK each have independent progress.

1. Scan the organizer’s HTTPS URL for a signed .mars file, import a local file or receive it from another player. The server must allow cross-origin downloads. Keep event links private.
2. Check the title, callsign and legend. Use a pass for the installed ID. Scan the original map and audio markers and submit the report.
3. Confirm **Журнал → Завершити гру**. Check the personal archive offline. Install another package and verify character continuity. P1 codes only apply to legacy sessions.

Use **Симуляція** for the rehearsal controls. The **ДЕМО** banner identifies that session. **До гри** returns to the current game. Money, character health, sensors, locations on the fictional map, role changes and organizer approvals are local simulations. Only the pilot scanner and report can advance the installed investigation. A shared material opens in the journal without granting a visit.

Legacy P1 uses one fixed synthetic scenario. Public test passes are plain identifiers and provide no authentication. Progress is a local snapshot in localStorage. Clearing storage or uninstalling can lose it. The pilot has no CRM connection, private backup, Bluetooth or real player data. Test camera, offline cold start, storage retention and screen rotation on actual devices before field use.

## Importing pilot games

Open **Пакети ігор** from registration or **Модулі**, then choose **Імпортувати .mars**. Select a file saved on the phone. Each verified game has its own callsign, pass and progress. Return to the library to switch games. Import separately into the Android app and browser. Storage may be lost if app data is removed or the browser evicts it. Keep a copy of the original package.

The first portable format supports a two-stage investigation with a map, an audio recording and a final report. It is data only. The pilot accepts MARS01 packages up to 64 MiB signed by the pilot publisher. This verifies origin and integrity without encrypting the contents. A new game needs a unique uppercase alphanumeric ID and its own passes and markers. P1 is reserved. Different content under an installed ID is rejected.

The publisher runs `node pack.mjs <private-input-directory> <output.mars>` with game.json matching the fields in [contracts/package.ts](contracts/package.ts) (mapBytes is generated), map.png, and archive.mp3. Keep all inputs outside public/, dist/ and Git. The signing key in .local/pilot-pack.pem is private and separate from Android signing. The existing public verification key is sufficient to build and play. Do not regenerate it for normal builds.

## Sharing on site

Open the installed app once online before departure. Keep both devices awake and on the same Wi-Fi or hotspot with peer traffic allowed. No internet relay is configured. Network isolation, browser permissions or blocked local discovery may prevent pairing.

1. Sender opens **Пакети ігор → Передати** for the current package. For the first copy, the organizer can use a laptop with a camera and a standalone sender built with `node sender.mjs <private.mars> <private-sender.html>`. That HTML contains the entire package. Keep it private.
2. Recipient opens **Отримати від гравця** and scans the sender’s live code. The sender selects **Зчитати QR-відповідь** and scans the recipient’s reply. A new pairing is required for each recipient. Only the signed file crosses the data channel. Check the installed title on the recipient, then use a registration pass. File import remains available if the local link fails.
3. During play, open a discovered item and select **Поділитися за QR**. The other player scans it in the same installed game. The reference works without a network. Received copies do not award original marker credit. The second clue still requires the first marker. These are reusable pilot references, not secret credentials or evidence of physical presence.

## Build

Use Node 26.15.1. For Android use JDK 21, Android SDK platform 35 and build tools 35. Set JAVA_HOME and ANDROID_HOME for your installation.

The field UI uses the public v5 art export. Set `MARS_ART` to a local v5-demo directory or place the [allowlisted media](field.mjs) under `.local/v5-art/`. Keep the export outside Git. Only the named artwork and sample recording are copied. The build compiles v5 directly from this checkout.

```sh
npm ci
npx playwright install chromium
npm test
npm run build
# Host dist/ at the root of a dedicated HTTPS origin for the PWA.
npm run android
# android/app/build/outputs/apk/debug/app-debug.apk
```

The build generates the test sheet. Run `node prepare.mjs --art` only to refresh the checked-in registration artwork and stylesheet from the historical boards. The Android test ID is `ua.kyiv.mars.pilot`. Debug signing is for local tests only. Keep signing credentials outside Git. No production package ID or signing policy has been selected.

Start with the [shared game domain model](docs/game-domain.md) for the proposed CRM, PDA and website rules, a worked example and open decisions.

## Proposed v1

1. **Prepare** — Download the event once. Check space, verify every required file and try a test scan and sound check before leaving.
2. **Discover** — Scan a physical QR to open a dossier, photo or recording from the phone. No internet, GPS, proximity service or sign-in is required during play.
3. **Remember** — Save progress on the phone after every discovery. Reopen the journal and replay recordings after a restart.
4. **Finish** — Preview what will be kept and removed. After confirmation, keep discoveries and history and remove unused game files, even offline.
5. **Save online** — When connected, allow the player to back up progress and history privately. Publishing a website dossier would be a separate decision.

See [the Android pilot proposal](docs/android-pilot.md) for alternatives, sharing rules, offline failure cases and a field test.

## Game material

The [M.A.R.S. LARP Space](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915) is the organizer reference. Follow its [quest reveal guidance](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473). Only materials selected for players belong in a downloadable game pack.

### PDA staging site

Run `npm run build:stage` and `node tests/stage.cjs` before publishing `.local/stage-dist` to the Cloudflare Pages project `mars-pda` on branch `main`. The playground is at / and the game entry is at /play/. Keep `dist` for the pilot and Android.
