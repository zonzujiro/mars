# PDA v5 journal and achievements · KPK 1.73

## Player flow

The existing scanner opens an acquired map, recording, package note or newly received copy directly in Журнал. A copy still earns no discovery, quest or listening credit. Playback uses the existing waveform, including keyboard seeking. Closing an entry or switching to a neighbor pauses playback. Keep sharing inside the opened entry.

An unlocked record can display a packaged photo above playback. The photo stays in the personal archive with the recording after the game ends. The same discovery covers both. A photo adds no credit or new marker. Keep the v5 dock clear of the content in landscape.

The single feed includes current-faction orders with their existing map action. Opening an order in either Завдання or Журнал marks it read in both. Scanning an order still goes to Завдання. Orders have no transfer button and never contribute to discovery or score. Unread items come first, then newest first within each group. The order stays stable while browsing with the arrows. Changing filters or closing the entry refreshes it. Only nonempty categories appear, with counts. Message paragraphs are grouped as chat bubbles without inventing a sender.

New acquisition timestamps use Unix milliseconds so orders, original records and copies sort together across midnight. Older saves retain event seconds and display relative to the saved event day. The exact acquisition day cannot be reconstructed for historical records.

The listening-credit model remains open. The current pilot and F06 regression count distinct original record IDs when they share a fallback audio file. The historical example in game-domain.md describes a shared credit instead. The 1.73 list does not specify that edge case. This change preserves the pilot behavior.

The journal, active objective and map show eligible stories only. Scans from other factions retain progress without exposing their titles, steps, map points or replacing the current objective. Joining the relevant faction reveals the saved stage. The player can still submit a final stage through the existing merchant handoff.

Досягнення opens Цілі with nearest goals and themed groups. Swipe horizontally or tap to switch to Мої бонуси or Підсумок. Keep the v5 title vocabulary, colors, award IDs, dismissal controls and organizer results QR. Never include a locked hidden goal in previews. New awards use the existing toast and notification history. A death screen or open instrument dialog takes priority. Awards stay available for review until acknowledged.

The two general health reductions apply to passive dose damage and non-contact anomaly damage. Only the latter combines them with suit and anomaly reductions under the existing cap. The rating screen and server use the same point values. Each death appears in one category. The footer lists individual rates even before the first award or server connection.

## Regression checks

After building the current instrument, run the following with Node 26.15.1.

```sh
node --test tests/journal-173.test.mjs tests/architecture.test.mjs tests/phase-f.test.mjs
PREVIEW=$PWD/.local/j173/ node --test tests/commerce.test.mjs tests/sector.test.mjs
```

Use synthetic fixtures. Inspect tasks, share, copy, audio, award-toast, award, bonuses, summary, journal-order and journal. Verify the second audio unlock, dismiss the QR, navigate between entries and check that filtering to a single document removes both arrows. Verify the other faction's objective stays hidden until recruitment. Check swipe and tap navigation and the result QR at phone width. These automated browser checks do not test a real camera, Bluetooth hardware or phone audio routing.
