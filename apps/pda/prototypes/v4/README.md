# КПК v4

Run `node apps/pda/prototypes/v4/bundle.cjs <output.html>` from the repository root. The standalone HTML includes the demo, artwork and QR reader. Building reads shared v2 and v3 files. It never writes to them unless explicitly given a conflicting output with --replace.

Open the file in a browser. Select **Змінити** or hold a widget. Drag the grip or use arrows, change size and default side, then preview and save. **Як у фракції** restores the preset when saved. Simulator faction selection is cosmetic. Layouts, private field notes and game snapshots for journal sessions persist in this browser. A reset starts a new run. Previous journals appear under Завдання → Нотатки. Clearing site data or switching browser profiles can remove access. Download important audio separately. The recorder needs a secure context with microphone access. Use HTTPS or localhost if local HTML permissions are unavailable.

Run `node apps/pda/prototypes/v4/play.test.cjs <output.html>` with Playwright, CHROME pointing to Chromium and PREVIEW set to a writable screenshot prefix. The tests use isolated contexts and synthetic demo data. No hardware or remote services required.

Run journal.test.cjs with the same arguments and environment to exercise the recorder with Chromium's simulated audio source, playback, reload, an injected permission denial, the finished timeline, deletion and access to previous sessions. These tests never use a physical microphone.

Quest materials are player-authored browser records. Imported audio shares the recorder budget (60 seconds per file and 180 seconds total per run). Photos and videos must be readable by the browser. A camera request uses the native file picker. The local story selection is a private preview, with no upload endpoint. Run materials.test.cjs with the same environment as play.test.cjs to verify all three imports, reload, quest filtering and rapid story selection.
