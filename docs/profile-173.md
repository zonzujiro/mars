# Edition 2 registration and dossier

Keep the v5 package gate. Registration offers the existing seven factions and fifteen optional specialties. Its ten portraits use the four original drawings, four second editions from the public faction artwork and two masked figures already bundled in v5. Equipment and profile forms omit weapon selection. Editing a prior profile preserves the legacy stored value.

New field characters get five random uppercase letters or digits without ambiguous glyphs. A returning character keeps its original identifier, including longer IDs. The short ID is an address. A matching label alone cannot authenticate another device. The separate session UUID and signed exchange keys stay in use. There is no cross-device uniqueness guarantee for independent offline generation.

The detector is optional during registration. The package supplies thresholds and the schedule for explicit pairing. Pre-entry readings cannot start gameplay. Unsupported browsers offer links to Bluefy and Chrome and can copy a clean entry URL. The alternate browser needs its own copy of the package.

On Стан both layouts show the detector shortcut and Мій QR beside the character readings. The QR reuses the same signed-device identity as the dossier. Show v5 and phone charge when available. Keep the sensor connection distinct from phone charge. Show base eligibility, remaining suit durability, low health under 25%, the two active medication timers and reserve stock. Tap the effect row to open chronology. The emergency injection remains a separate action. The profile browser test checks battery changes, base transitions, QR generation, damaged gear and tactical effects with synthetic signals.

Open the dossier through Modules or swipe right over the home background. Widget flips, dock navigation and map panning retain their own gestures. The card shows the selected portrait or photo, callsign and previous alias, faction, roles and ID. Its four shortcuts open tasks, achievements, records and ranking. The dossier also shows cumulative time alive, deaths, eligible bases, effects, edit controls and the existing ID and faction actions.

After building the field, run `node --test tests/profile.test.mjs tests/sector.test.mjs` with `PREVIEW` set to a writable image prefix. Inspect unsupported browser help, the registration pairing state, portraits, a compact and landscape dossier, photo changes and the recovery flow. The transport fixture simulates BLE. Test permissions and the browser handoff separately on phones.
