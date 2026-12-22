# M.A.R.S. v3 design playground

Open index.html or run `node bundle.cjs /path/to/MARS-PDA-v3.html` here for a portable file. The builder reads the shared artwork, v2 model, field helpers and base CSS. It does not build or write v2. The local storage key is mars-pda-v3-lab-1.

The initial paused run is synthetic. Switch A/B/C to compare the same objective. Theme controls preview the device without changing the assigned faction. Use Нова гра for a new registration or Відновити приклад to replace the v3 session with the sample.

Swipe from status to the map or journal. Drag on the map to pan, tap a marker for details, and use the layers icon to filter. Use the dock to leave the map. Tap either gauge for treatment or a journal cover for details. Pull down on the PDA header for simulated notifications. Tap a mission for details, swipe its handle down to close or up to expand. Use Змінити in B to add, hide or move widgets to the front. The radio plays a generated test signal.

Phone surfaces and notification privacy are local UI examples. There is no OS integration, real BLE, GPS, push service or lock-screen authentication.

With Playwright installed run `node test.cjs /path/to/MARS-PDA-v3.html`. CHROME selects a Chromium executable and PREVIEW is an optional screenshot prefix.

The scanner is a demo carousel. Swipe the viewfinder to change sample seal and tap the shutter to select it. The image icon reads a QR from a local image using jsQR, the keyboard icon accepts a demo code. Neither selection spends a consumable until confirmed. There is no continuous camera stream. Run node seals.cjs to regenerate seals.js if demo IDs change. The standalone build includes jsQR and its license.
