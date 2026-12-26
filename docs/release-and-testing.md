# Build, publish and test the pilot

## Android phone test

Use the debug APK with application ID `ua.kyiv.mars.pilot`. The current configuration uses version name 1.3, code 4, minimum SDK 23 and target SDK 35. Check the SHA256SUMS.txt file supplied with each build.

1. Transfer the APK to your own Android device by USB or another trusted local method. Keep the QR sheet open on a different screen. The sheet contains only synthetic P1 codes.
2. Open the APK in Files. If Android requests permission to install from this source, grant it only for the trusted file manager being used, then revoke that permission after installation. Alternatively, on a configured development device use `adb install -r MARS-Pilot-v1.3.apk`.
3. Prefer updating the installed pilot in place. A different signing key can prevent installation over an existing build. Record the exact error before considering removal. Uninstalling can erase existing progress and packages.
4. Open **MARS Pilot**. Acquire a signed test package first. Use a synthetic callsign and legend. Choose **Сканувати QR** and allow camera access when needed. Start with a single pass. Manual entry exercises the same investigation rules.
5. Disable networking, close the application and reopen it. Check the same callsign, faction, current objective and journal. Browser progress is separate.

The following sheet only applies to legacy P1 sessions. Fresh installations require the pass and markers for their installed package.

| P1 test input                   | Expected result                             |
| ------------------------------- | ------------------------------------------- |
| `MARS-P1-PASS-1`                | Привид                                      |
| `MARS-P1-PASS-2`                | Х.І.М.І.К.                                  |
| `MARS-P1-PASS-3`                | Вільні                                      |
| `MARS-P1-PASS-4`                | Бандити                                     |
| `MARS-P1-POST` before the radio | Marker rejected, phase unchanged            |
| `MARS-P1-R07`                   | First record, objective changes to the post |
| `MARS-P1-POST` after the radio  | Second record, P1 completed                 |
| Repeat either marker            | No duplicate record or lost progress        |

Open **Симуляція**, change a simulated condition, then return with **До гри**. Check the game objective is unchanged. Exercise portrait and landscape, keyboard, camera refusal, a cold restart and the back button. For two-phone tests use a synthetic signed imported game and a network that permits peer traffic. Verify the receiver's title and blank callsign.

When reporting a problem include the build filename, device and Android version, whether the app is installed or running in a browser, whether the phone was offline and the last action. Use synthetic screenshots only.

## Reproducible build

Use Node 26.15.1, dependencies from the lockfile, Chromium for Playwright, and the local public art export expected by [field.mjs](../field.mjs). The export is intentionally excluded from Git. Set `MARS_ART` or supply `.local/v5-art/`. The public package verification key is sufficient to build and run. Never regenerate it during routine builds.

```sh
git status --short --branch
git rev-parse HEAD
npm ci
npx playwright install chromium
npm test
```

The test command runs the build before the suites. With dependencies and assets already installed, `npm run build` regenerates the public field, QR sheet, TypeScript checks, host bundle and web service worker. Use [UX acceptance](ux-acceptance.md) for standalone changes. Inspect real screenshots including open sheets.

### Android packaging

Install the JDK and Android SDK compatible with the checked-in Gradle project. With `JAVA_HOME` and `ANDROID_HOME` set, reuse the verified web output with the commands below. The shortcut `npm run android` also rebuilds the web application.

```sh
npx cap sync android
(cd android && ./gradlew assembleDebug)
apk=apps/pda/android/app/build/outputs/apk/debug/app-debug.apk
unzip -tq "$apk"
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose "$apk"
"$ANDROID_HOME/build-tools/35.0.0/aapt" dump badging "$apk" | head
sha256sum "$apk"
```

Check the application ID, camera permission, SDK versions and signature. Compare the copied APK digest with the original. Keep APKs, Android keys, organizer keys and private files outside Git. A debug build is suitable for field testing. Production signing and distribution remain separate decisions.

### Web deployment

The [pilot origin](https://mars-pda-pilot.pages.dev/) is a dedicated Cloudflare Pages project. Confirm the active account, project, production branch and previous deployment before an authorized release. For this release Git uses `master` and Pages maps production to `main`. Do not change the Git branch just to match the Pages setting.

```sh
npx wrangler pages deployment list --project-name mars-pda-pilot --environment production
git status --short
npx wrangler pages deploy dist --project-name mars-pda-pilot --branch main --commit-hash "$(git rev-parse HEAD)"
```

Publish only the generated `dist/`. Do not include the APK, QR testing sheet, local export, private sender or game packages. Record the deployment URL and source hash. Compare the live worker to the release artifact with `curl -fsS https://mars-pda-pilot.pages.dev/sw.js | sha256sum` and `sha256sum dist/sw.js`.

### Acceptance and rollback

- In a clean browser context visit the production origin, wait for **Готово офлайн**, register and verify the field loads. Check Cache Storage for a direct response under `/field/`. A cached redirect for `/field/index.html` can make the dashboard fail at navigation time.
- Disconnect the browser, reload, open a rehearsal, return to P1, scan the radio and reload again. Check both the objective and the journal. Check the tactical navigation and confirmation sheet. A functional basic fallback alone does not prove the field loaded.
- For an existing installation open the application online, close all tabs and installed web-app windows for this origin and reopen. An old worker can remain active until its clients close. Avoid clearing site data as an update procedure.
- If the release fails verification, stop wider distribution. With deployment authorization, roll back the production deployment in Cloudflare Pages to the recorded known-good deployment or redeploy its retained verified output. Recheck the stable origin and offline flow. Rolling back deployed files does not roll back IndexedDB or localStorage. Verify compatibility before loading older code over newer data.
