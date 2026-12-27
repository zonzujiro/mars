# КПК v2 · Field interface review

This is a browser prototype. The ten checks below describe the acceptance scope. They do not measure player satisfaction or certify a physical device.

## Design references

- [Frontline Events, The Zone](https://www.frontlineevent.co.uk/thezone) uses visual and audio cues for a live field game and flags the power cost of GPS. Here, the simulator exposes battery state and alert sounds are optional. No GPS position is fabricated.
- [Nordic Larp, Larp Design Glossary](https://www.nordiclarp.org/2019/09/03/larp-design-glossary/) explains how artifacts belong to the fiction. Faction boards, map markings, vocabulary and briefings vary. Critical controls stay in the same place.
- [Game Accessibility Guidelines, visual audio cues](https://gameaccessibilityguidelines.com/everybodys-gone-to-the-rapture-audio-aid/) and [W3C status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) inform visible warnings and announcements on changed threats.
- [Xbox XAG 115](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/115) informs the payment review, cancellation and ineffective consumable handling.
- [M.A.R.S. disclosure guidance](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) governs findings. All scenarios and materials here are synthetic.

## Repeatable acceptance checks

| #   | Player task                                                                                                 | Evidence                       |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | Compare four skins without changing gameplay state or the current journal page                              | test.cjs                       |
| 2   | Reach vitals and protected hit action without scrolling, including landscape                                | field.test.cjs                 |
| 3   | See ongoing damage after exiting radiation and distinguish concurrent emission and patch rates              | model.test.cjs, field.test.cjs |
| 4   | Keep an alert visible and preserve a note while a storm starts, retain keyboard focus through a timer tick  | field.test.cjs                 |
| 5   | Reach tracked objectives despite old filters and see all five protective locations on a visible shelter map | field.test.cjs                 |
| 6   | See eligible respawn locations, wrong-base feedback and uninterrupted countdown rules                       | model.test.cjs, field.test.cjs |
| 7   | Avoid ineffective consumption and repeat use, remove spent shortcuts                                        | model.test.cjs, field.test.cjs |
| 8   | Cancel spending, confirm exchange and purchase, retain the correct balance after reload                     | test.cjs, field.test.cjs       |
| 9   | Receive a test find without quest credit, retain parallel quest progress and award only once                | field.test.cjs, model.test.cjs |
| 10  | Enter night mode, receive battery feedback and recover from sensor loss with fresh readings                 | field.test.cjs                 |

Run node model.test.cjs, then node test.cjs and node field.test.cjs with Playwright and Chromium installed. CHROME can point to a local browser. The browser tests accept the standalone HTML path as their first argument. Set PREVIEW to an output path prefix to save screenshots. Build a new file with node bundle.cjs <path>. Use --replace only to update an existing demo build.

## Field validation still required

Test in direct sunlight, darkness and gloves on the intended phones. Ask players to identify the active hazard, select a remedy, find a safe base and cancel a mistaken purchase without coaching. Record recognition times and errors for each faction. Check actual screen reader announcements and audio audibility. Compare against physical BLE readings after disconnects. Validate QR redemption, economic rules and discoverable event content separately before any real event.

The simulator advances only while the page runs. Demo battery, plain material codes, synthetic tones, illustrated schematic and local transactions are test fixtures. The original signed-package pilot remains separate.
