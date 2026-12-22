# Pilot data contracts and recovery

See [architecture](../architecture.md) for ownership. The formats below describe the version supported by the current pilot. Keep real player data, private packs, organizer material and private keys out of examples, build output and Git.

## Storage inventory

| Location | Contents | Writer and lifetime |
| --- | --- | --- |
| `mars.active-game` | Selected game ID | Library selection, shared across visits to this origin |
| IndexedDB `mars.packages`, version 1, store `files` | Complete signed package bytes keyed by ID | Installer, independent of a game reset |
| `mars.pilot.<lowercase-id>` | Investigation snapshot | One mounted host handle per selected game |
| `mars.simulation.<ID>.<session>` | Field character and archive | Embedded field for this participation |
| Same key with `.sandbox` | Separate rehearsal character and archive | Simulation mode |
| `mars.demo.v5.1` | Standalone playground state | Standalone runtime on its own origin |
| `mars.v5.layouts.1` and `mars.v5.tactical` | Dashboard layout and tactical mode | Device preferences shared across modes on the origin |
| Cache Storage `mars-pilot-<hash>` | Public offline assets | Web service worker, replaced when a new worker activates |

A participant without a session identifier uses the legacy namespace. New registration uses a random UUID. The host computes simulation keys in `infrastructure/progress.ts` and supplies the selected key to the field. Scripted scenes suppress storage writes. None of these records automatically synchronize to another device or between a browser and an APK.

### Investigation example

```json
{
  "version": 1,
  "call": "Test",
  "team": 1,
  "phase": 1,
  "finished": false,
  "brief": true,
  "reported": false,
  "receivedFirst": false,
  "receivedSecond": true,
  "session": "00000000-0000-4000-8000-000000000001"
}
```

This player visited the first marker and received a copy of the second material. They can read the second material, but still need to visit the second marker to reach phase 2.

| Input | Preconditions | Durable result |
| --- | --- | --- |
| `MARS-<ID>-PASS-<1..4>` | No team, nonempty callsign | New participation with selected team |
| First original marker | Registered and active | Phase advances to at least 1 |
| Second original marker | First original already scanned | Phase 2 |
| `MARS:DOC:1:<ID>:A` | Registered and active | First copy flag, no phase change |
| `MARS:DOC:1:<ID>:B` | At least phase 1 | Second copy flag, no phase change |
| Imported report | Phase 2, active, unreported, correct text and choice | Reported flag |
| Finish | Active run | Archive retains call, faction and evidence |
| Confirm reset | Finished run | Empty investigation, cleanup of both old simulation keys attempted |

P1 uses first code `R07` and second code `POST`. Imported games define their own codes. The scanner trims and uppercases marker input. Report text is trimmed and compared to the configured answer. A shared copy never substitutes for original scan credit.

### Failure policy

- Legacy unversioned progress is decoded into the current shape. Version 1 is written on the next successful save. Unsupported or unreadable records prompt recovery. A changed existing value causes the progress handle to reject a stale save. Reload before continuing. The comparison and write are separate operations, so simultaneous writers can still race.
- Simulation loading checks core character collections and layout structure before using them. A failed read or rejected record prevents an automatic fixture save over an existing value. The host can continue an investigation without relying on the simulation for scan credit.
- If storage access is blocked, restore access before retrying. Clearing site data or uninstalling the APK can destroy local progress and installed files. There is no cloud restore.

## Signed game file

The [package contract](../contracts/package.ts) owns the offsets. The [publisher](../pack.mjs) and [reader](../packages/files.ts) share this definition. These byte ranges use zero-based offsets and exclusive ends.

| Range | Meaning |
| --- | --- |
| `[0,64)` | ECDSA P-256 signature in fixed-width P1363 representation, SHA-256 over the remaining body |
| `[64,70)` | ASCII magic `MARS01` |
| `[70,74)` | Unsigned big-endian JSON header byte length N |
| `[74,74+N)` | UTF-8 JSON manifest |
| Next `mapBytes` | PNG map |
| Remaining bytes | MP3 recording |

The current size ceiling is 64 MiB including the envelope. The header is limited to 65,536 bytes. ID is 2–12 uppercase ASCII letters or digits. P1 is reserved. Edition is 1. The three task descriptions cover initial, first visit and second visit. Codes must be distinct across the two markers and decoys. The contract checks answer and choice fields, byte bounds and media prefixes. Browser decoding is a separate integration concern.

The installer verifies with the bundled public key before accepting content. A verified existing file with a different body produces a conflict. Equivalent signed bodies can be reused. Creation and corrupt-file repair recheck the observed bytes inside an IndexedDB write transaction. If another writer wins, the winner is loaded and compared. The library re-verifies on load. Object URLs live only while their game is selected.

## Pairing and transfer

1. The sender creates a data channel and gathers local candidates. A compressed base64 JSON offer carries `type`, `sdp` and a session nonce behind the `MARS:LINK:1:` prefix. The receiver scans it and displays a corresponding answer. The sender checks the answer's nonce. This exchange does not authenticate a player's identity.
2. The parser checks direction and the application media section and rejects audio or video negotiation. Pairing codes have a 3,000-character input limit. The controller uses an empty ICE server list. A shared network must allow peer traffic.
3. The first message is the decimal byte count. The sender queues slices up to 16 KiB, pauses at 256 KiB buffered and resumes on the 64 KiB low threshold. The receiver allows at most 4,096 nonempty binary messages and rejects overrun.
4. At the exact declared size, the receiver sends `received` and passes the assembled file to the installer. Check the selected title on the receiving phone. Transport completion alone does not establish installation.
5. A cancelled session closes the peer and cancels pending callbacks. A failed transfer requires a new pairing or file import. There is no persisted resume offset. Keep both devices awake.

The WebRTC path transfers the package only. Journal QR codes are independent material identifiers. A standalone sender created by `sender.mjs` embeds the complete package in HTML and must be kept private.
