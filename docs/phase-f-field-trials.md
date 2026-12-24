# F29 · Two-phone field trial

**Pending.** WSL ADB listed zero devices and Windows reported no connected Android or portable phone interface. Neither wearable nor beacon kit, firmware, training map calibration or field lighting was available for measurement. There are no measured physical timings, including clock drift. Browser fixtures and the debug build are separate F28 evidence.

Use an isolated synthetic event. Keep keys, device identifiers and player data out of Git. Use the same candidate on both phones. Record the installed build fingerprint before each trial. Retain the previous install for the upgrade trial.

|Record for each run|Phone A|Phone B|
|---|---|---|
|Model, Android, WebView, browser|Pending|Pending|
|PWA or APK, revision, package version|PWA planned|APK planned|
|Network and location permission|Pending|Pending|
|Clock offset vs reference before and after, in seconds|Unmeasured|Unmeasured|
|Wearable model and firmware, beacon configuration|Pending|Pending|
|Map revision, calibration points, GPS accuracy|Pending|Pending|

For each row capture start and end times, observed state on both devices, elapsed seconds, result and evidence location. Repeat QR operations with sender and receiver reversed. Perform capability checks separately from actual transfers.

|Trial|Exercise and observation required|Result|
|---|---|---|
|Cold start and suspension|Install online, enter airplane mode and cold-launch. Suspend across a warning and midnight. Compare clock, dose and score to the reference trace.|Pending|
|Camera and lighting|Scan in day and low light. Revoke camera permission, reopen scanner, verify manual entry, retry and restore permission.|Pending|
|Wearable|Pair, compare schedule, disconnect the phone and observe independent warning. Time stale signal clearance and reconnect. Confirm no simulated writes.|Pending|
|Map|Check known points, disable GPS, compare unique beacon estimate and ambiguous-zone behavior.|Pending|
|Wallet|Send an addressed transfer, interrupt, restart offline, rescan the original receipt twice. Record balances, one debit and one credit.|Pending|
|Trade and tasks|Exercise insufficient funds, cash and account repairs, wrong trader, Q1 handoff at T2 and repeat redemption.|Pending|
|Recovery|Exercise MED75 around 90 seconds, base revival, organizer reset and interruption. Compare the live player and pending operations.|Pending|
|Journal and event close|Play and seek a record, share a single discovery, cancel finish, finish offline, then open a different event and check isolation.|Pending|
|Update|Upgrade an existing install, reject a damaged copy of a signed test pack, restart and compare the previous progress and records.|Pending|
