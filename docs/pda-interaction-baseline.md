# PDA interaction baseline

Use v4 as the visual and gesture reference. Use v5 for gameplay, permissions and available information. Preserve familiar icons, artwork and gestures when changing a rule. Review the first phone viewport and the result of each tap before accepting a screen.

| Surface | Preserve and adapt | Check on a phone |
| --- | --- | --- |
| Стан | Keep the suit, vitals, two shortcuts and the full-width active objective. Omit the recorder. | Pull down for alerts. An incoming alert moves content down without covering it. |
| Widgets | Keep the sliders icon, drag, size, reverse face and preview. A large tile shows both faces. | Cancel an edit, then save one. Change factions and reload. Reset only one layout. |
| Factions | Keep dark faction artwork and typography. Start Вільні with map and wallet, Привид with map and findings, Х.І.М.І.К. with dose and findings, Бандити with wallet and gear. | Check all four at narrow width with long titles. Keep the same gestures. |
| Wallet | Swipe the balance to switch accounts. Keep receipts in a bottom sheet and transfers via QR. | Exchange 100 with a 10 fee. Check −100 and +90 in their own histories and receipts. Avoid guessing missing legacy amounts. |
| Character and gear | Keep the portrait, visible protection, charge and effects. Use one suit. Keep physical and virtual lists independent. | Read a hit and its mitigation inline. Add a physical item and verify the virtual list stays unchanged. |
| Identity and awards | Show faction history on the passport and progress on the medal. Only use implemented awards. | Check locked and earned states. A purchase without a material code cannot count as a discovery. |
| Map and scanner | Keep the full map, local pan and zoom, large viewfinder and thumb controls. | Pan without switching tabs. Scan a sample and inspect the result inside the PDA. |
| Journal and objective | Retain photo, audio and text previews. Show completed steps and the active step. Hide future counts. | Swipe journal filters. Reopen known material without advancing the quest. |
| Chronology | Explain each change and outcome. Use the shared event history. | Check faction transitions and payment reasons. Open details only for additional information or actions. |
| Modules and roles | Keep secondary tools in the launcher. Give leaders a roster, traders sales and organizers participant controls. | Switch demo permissions and verify actions stay scoped to the appropriate role. Keep simulator controls outside the player UI. |

Run `node prototypes/v5/interaction.test.cjs /path/to/v5-demo` with Playwright alongside the existing acceptance suites. Set `PREVIEW` to a screenshot filename prefix. Inspect 320, 390 and 430 px captures for clipping, unreadable art and repetitive navigation. Automated checks cover selected paths. Verify real touch, camera and device behavior separately.
