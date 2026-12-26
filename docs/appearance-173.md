# Device appearance and navigation

Open Модулі → Налаштування → Оформлення. Класика keeps the existing interface. Choose Сосновий ліс, Прип’ять, Дуга, Артефакт, АТП or Вільні on any team. Привиди, Х.І.М.І.К., Долг and Воля each get one additional choice. An unavailable preference falls back to Класика for the current faction without changing team or character data.

The theme tints decorative surfaces in the existing wallet, balance widget and Modules identity card. It reuses public v5 art in the offline bundle. Дуга and Артефакт use local CSS animation on the balance card. Reduced motion leaves the artwork still. Простий вигляд suppresses decorative artwork, textures and animation. Keep the physical shell, identity portraits in the dossier, hazard colors, evidence, QR codes, maps and functional illustrations intact.

Appearance lives in the local preferences adapter alongside tactical mode. Disallowed storage keeps the choice until reload and reports the failure. Fullscreen uses the browser API when available, follows native exit and leaves the same-origin host visible. Q and E move backward and forward through the visible dock. Suppress shortcuts in input fields, open dialogs, death, closed sessions and the workshop.

## Verification

Run `node --test tests/appearance.test.mjs tests/storage.test.mjs tests/architecture.test.mjs`. Against a built standalone v5 directory run `PREVIEW=.local/themes- node apps/pda/prototypes/v5/appearance.test.cjs /absolute/path/to/v5-demo`. Inspect the theme sheet, both animated wallet variants, simple settings and failed storage warning at 320 × 568, 390 × 844 and 844 × 390. Test with and without reduced motion. Load the service worker once, disable network, reload and switch themes before opening the wallet.

The standalone Chromium run covered all three sizes, persistence after reload, normal and tactical navigation, reduced motion, denied writes and the browser fullscreen toggle when supported. An offline loopback check reloaded the app with network disabled, selected Артефакт and decoded the bundled image. Hardware behavior remains unverified.
