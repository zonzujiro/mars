# MARS · Android pilot

**Proposal for review.** Android is the pilot platform. Sharing is undecided. No device or server behavior has been implemented or tested.

## The field test that matters

A player loads Sector 7 at home. In airplane mode they scan a label, read a dossier, and start its recording. After a restart the journal still opens the recording. They finish without a signal. The next day they can still hear what they discovered and can choose to back up their history.

## Three ways to play

| Choice | What happens when two players meet | Tradeoff |
| --- | --- | --- |
| Personal journal | They can listen together. Each player scans the original label to add the entry. | Fewest steps to build and test. A teammate who missed the prop has no copy. |
| Selected QR handoff | The finder shows a separate share code. A teammate with the same pack scans it and opens the local copy. | Supports trading information without pairing. A screenshot can be forwarded. Both phones need compatible content. |
| Nearby transfer | Both players approve a local connection and exchange an authorized file or a new field recording. | Useful when bytes are missing. Adds device discovery, permissions, interruptions and version checks. |

**Recommendation** — Start with the personal journal. If information trading is central to this game, add QR handoff for selected items. Test this rule with organizers first. A received copy appears in the journal, while only a scan of the original label earns discovery credit. An original scan after receipt upgrades the same entry once. Use different credentials for the two actions. A photographed original can still be shared. No offline QR alone proves physical presence.

[Nearby Connections](https://developers.google.com/nearby/connections/overview) can transfer files offline over local radios. It requires [version-dependent permissions](https://developers.google.com/nearby/connections/android/get-started), including location permission on some older Android versions. A phone tap via NFC is another possible way to convey a small token. It adds hardware compatibility work and needs a separate trial. Neither is necessary when a camera can read a code and both phones already hold the assets.

## Player experience and storage

**Before departure.** Offer one download button. Behind it, use a signed list of versioned files, sizes and hashes. Resume interrupted downloads and retry missing files. Activate a pack only after checking completeness. Keep the last working version while replacing it, and pin the active version during play. A single archive is simpler for a tiny pilot, but extraction can require room for two copies and a damaged archive can force a full retry.

**During play.** Bundle the QR reader with the app. A practice label with harmless content checks camera permission, first offline use and audio. Resolve only recognized event codes, reject another event’s code without revealing its contents, and reopen a repeat scan without duplicate progress. Persist each discovery before displaying it. Keep audio and images in persistent app-private storage. Use a local database for history and playback position. No network operation should block an already prepared game.

**At Finish.** Treat “unused” as never unlocked. Keep received or discovered entries even when a player has not read or played them. Show the retained count and storage to be freed before confirmation. Record completion and the list to keep first. Delete only files with no retained references and remove temporary downloads. Make cleanup safe to resume after interruption. Finishing and backing up are independent.

**Online Save.** Offer an explicit private backup of the event version, progress and history. Identify the player with an account or a recovery credential. A public callsign alone cannot identify the owner. Retry the same snapshot without duplicating events, show success on server acknowledgement and keep newer local changes. Exclude packs, unlock credentials and progress from automatic device backup if uploads are opt-in. Clearing app data or uninstalling can lose local-only history. Restoring playable media on a replacement phone would require retained content versions and a way to restore access. A journal backup alone only restores the record of discoveries.

## Content boundary

Use the [organizer Space](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915) and [reveal rules](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) to prepare a reviewed player export. Never copy the whole Space or unpublished editorial drafts. For quest secrets, use individually encrypted entries with the opening key supplied by the printed code. Avoid spoilers in file names, titles, thumbnails, links and search. Keep organizer-only answers off the device entirely.

The website source inspected at `149c190` serves published records through `/api/content` and restricts public audio to live references (`worker.mjs`, `content.js`). A game needs a frozen export independent of later website edits. The inspected routes have no private player history service. Private backup needs a new service and an ownership check. Any future public dossier should have its own player approval and spoiler review.

## Implementation options

| Option | When to choose it |
| --- | --- |
| Kotlin and Jetpack Compose | Recommended for Android. Use CameraX with [bundled ML Kit](https://developers.google.com/ml-kit/vision/barcode-scanning/android) for first-use offline scanning, [Room](https://developer.android.com/training/data-storage/room) for progress, [persistent private files](https://developer.android.com/training/data-storage/app-specific) for media, and [Media3](https://developer.android.com/media/media3/exoplayer) for playback. Configure [backup exclusions](https://developer.android.com/identity/data/autobackup). |
| React Native with Expo | Consider if an iPhone release is already close. [Camera](https://docs.expo.dev/versions/latest/sdk/camera/), [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) and [audio](https://docs.expo.dev/versions/latest/sdk/audio/) cover relevant primitives. Verify a release build offline on each platform. |
| Installable web app | Useful for a small trial by link. [Browser storage](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) can be evicted unless persistence is granted. Riskier for a long event with large media and no way to redownload. |

## Acceptance rehearsal

Use synthetic documents and recordings on two representative Android phones, including a lower-storage handset. These checks are proposed, not completed.

- Interrupt a download, corrupt a file and run short of storage. Check that the app never announces an incomplete pack as ready.
- Turn on airplane mode before first scanner use. Disable location. Scan the practice label, an unknown code, a wrong-event code and the same valid code twice. Confirm one discovery and offline playback after a forced restart.
- If sharing is enabled, compare an allowed and a restricted item. Try a mismatched pack. Verify that receiving, rescanning and later finding the original never duplicate credit.
- Leave an unlocked clip unplayed. Finish offline with one undiscovered clip and a media file shared between entries. Interrupt cleanup. Reopen and verify retained files, playback, history and reclaimed space.
- Save after reconnecting, drop the response and retry. Check that one private snapshot survives, a second player cannot read it and no website dossier appears.
