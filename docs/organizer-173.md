# Organizer access and simulator checks

Open **Модулі → Налаштування → Майстер гри**. On the first visit, load the private key file matching the authority of the installed event. Keep the original file outside the game package. Closing the module ends access. The separate training game retains its training controls.

On a personal device, optionally choose **Налаштувати вхід за паролем**, enter the same long unique passphrase twice and save. The saved copy is specific to this device, browser origin, event and public key. Use **Показати пароль** to inspect the current input. To recover from a forgotten password, reopen the original key file and set a new one.

- **Вийти з режиму майстра** locks the tools and retains password entry.
- **Вийти й видалити ключ** also removes the local encrypted copy. Finishing the event removes it during the existing recoverable cleanup.
- File-only use stores no organizer key between sessions. Password entry is optional. The encrypted copy stays outside participation state, exports and the game archive. An attacker with local storage could try passwords offline. Avoid shared devices and weak passwords.

The vault uses Web Crypto PBKDF2-SHA256 with 600,000 iterations, a fresh 16-byte salt and AES-256-GCM with a fresh 12-byte IV. Authenticated data binds the event ID and public key. Both entry paths prove signing authority with the existing M5 verification flow. No shared password or organizer secret ships in the app.

Type a known player ID to reuse a device key from this session or the active roster. For a new recipient, select Знайти за ID in a connected game or scan or paste the full player ID with the device public key. The session lookup is cleared on sign-out. A short player ID alone cannot establish device ownership offline. Розгорнути QR opens the signed role in the v5 full-screen dialog. Closing it returns to the same code and copy action.

## Diagnostics

Open **Відкрити симулятор → Перевірки гри → Запустити всі 27**. The simulator retains all 27 existing game checks. The same tap also starts six checks in **Можливості КПК** covering Bluetooth availability, access to a remembered detector, camera permission, local map and audio, installed or cached shell and storage round-trip. The count shows completed reports, including unsupported features. The live camera exercise stays a separate explicit action. Android may request Bluetooth permission. The checks do not demonstrate physical pairing or an offline cold start.

Run `PREVIEW=.local/org173- node --test tests/organizer-173.test.mjs tests/lab.test.mjs tests/architecture.test.mjs` with Node 26.15.1 after building. Inspect the rejected password, local schedule, simulator, reset and death screenshots. The tests generate synthetic keys, check mismatched credentials, password entry and deletion, run the diagnostics twice and verify the live save and event cleanup.
