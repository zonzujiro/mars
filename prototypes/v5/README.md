# КПК v5 playground

### Offline Ukraine check

In Tactical mode, open Шари мапи → Перевіряти GPS. The browser supplies the location. The app compares a recent fix locally and saves only the switch preference. A point outside Ukraine triggers a possible spoofing warning. This cannot detect spoofing to another Ukrainian location. A poor fix near the border can also trigger the warning.

`ukraine.json` is the Polygon geometry extracted from [geoBoundaries UKR ADM0, 2017, UKR-ADM0-60985579](https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/UKR/ADM0/geoBoundaries-UKR-ADM0.geojson), rounded to seven decimal places. Source © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Wambacher via geoBoundaries. The extracted database is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Use Node 24 and FFmpeg. Run from MARS with the existing v4 demo workspace as the argument.

    node prototypes/v5/build.mjs /path/to/MARS-demo

The build directory is v5-demo. Use an empty directory for a fresh release. The builder consumes the v4-public-standalone comparison bundle and selected public scene and faction images. The v4 website Timeline preview is excluded. Only deploy v5-demo. Playwright tests use CHROME and PREVIEW (screenshot path prefix) environment variables.

    node prototypes/v5/test.cjs /path/to/MARS-demo/v5-demo
    node prototypes/v5/roles.cjs /path/to/MARS-demo/v5-demo
    node prototypes/v5/field.test.cjs /path/to/MARS-demo/v5-demo
    node prototypes/v5/lifecycle.cjs /path/to/MARS-demo/v5-demo
    node prototypes/v5/exchange.cjs https://mars-pda-v4.pages.dev/

The lab opens with a synthetic character. Use Ініціалізація to start a new one. In the scanner, try Журнал чергового, Протокол № 17 and Звіт у штабі in order. The simulator can also play each side of an exchange. The simulated clock starts paused. Once started it continues through dialogs and sale editing while the page runs. Browser suspension and elapsed-time simulation do not provide wearable authority. Balancing, authority, permissions, prices, bonus and death handling are demo rules. This is an isolated browser sandbox. No real money, game authority, server reconciliation or wearable pairing. QR data is untrusted and unsigned. Names and payment descriptions are included in applicable codes. Receipts and local duplicate detection demonstrate the interaction only. Local history and portraits are stored on this device. Use synthetic data.

## Display

Normal Стан ports v4 home faces and continuous meters to the v5 gameplay state. Тактичний режим is the alternate panel. The old instrument comparison flag is ignored. Its saved layouts remain in local storage. Stalker controls visual styling and Обмін на панелі controls the optional dock action independently.

## Utility dock

Open Демо v5 and toggle Обмін на панелі to compare the four destinations with a fifth action for showing codes. Swiping skips the action. Journal is available through Модулі even after its widget is removed. Existing saved layouts take precedence over new defaults.

## Field iteration

Choose Демо v5 on a phone to switch roles. The initial synthetic session is in progress. A new player starts with zero credits and as Вільні, unless started through the game master. Use Симулятор to step the clock, change locations and switch emission rules before a warning. The field preset uses a two-minute warning and fatal exposure outside a base. The alternative uses a five-minute warning and ten minutes of exposure, with 50 dose points per unprotected minute. Base healing and revival use the wearable draft. Field mode does not automatically delete physical loot.

The scanner accepts a shared POST clue, while the laboratory step requires an original LAB scan. Show the resulting report QR to a leader, then scan the addressed approval. Use the HQ example only as a simulator shortcut. The in-person receipt and sale flows are unsigned demonstrations. A secret is hidden in the buyer interface until payment but present in QR data. Never enter confidential information. Item consumption, roster edits and settlement are local to each browser and cannot prevent replay across independent devices. The local round number is shared by convention, not assigned by a server.

On game closure, archive or export events. Continuing creates a fresh round for the same character with the device registry and membership preserved, new event progress and no carried funds or inventory. Prepare the new game as organizer and press Почати гру. The separate permanent-death flow retires the character. All of these are proposed demo policies.

## Interactive walkthroughs

Choose Демо v5 → Сценарії гри or open /?flow=find, /?flow=trade, /?flow=join or /?flow=zone. These single-browser walkthroughs use in-memory actors. Reload to replay. In trade, open the Торгівля widget and tap the connectivity label to compare the simulated relay with manual receipt scanning. Prices and stock are fictional. Offline secret QR payloads are readable outside the app. Run node prototypes/v5/scenes.test.cjs with the demo path or published URL.
