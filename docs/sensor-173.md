# Detector and audible cues in the v5 pilot

Keep the existing sensor readout in Стан, the Датчик module and the recovery disclosure. The module shows the current zone and guidance, the reported beacon ID, a strength meter, RSSI in dBm and separate connection, signal and threat indicators. A hollow indicator means no. Device sensitivity remains an offset in dB from −35 to −17. The seven calibrated thresholds sent to the device are in dBm.

Only a valid new radio reading can settle a pending wake-up check. Link loss, stale packets and recalibration are separate from new observations. Configured phones try the remembered device again after link loss where the Bluetooth implementation permits it. Відключити forgets the selection.

The audio context starts on an interaction in the instrument or host. A silent loop runs while a physical detector connection is active. This is a best-effort playback request. The operating system may still suspend the browser. On disconnect or leaving the sector the loop stops. Death has a descending pair of tones and return to life an ascending pair. The emission warning cadence advances even in clear air. Visual feedback remains available without sound.

The firmware disclosure opens the [M.A.R.S. installer](https://vitojacksonold.github.io/kpk/flash/) on demand. It requires an online computer with Chrome or Edge. The installer lists a player sensor, anomaly, radiation and five base targets. Its [sensor source](https://github.com/vitojacksonold/kpk/blob/main/firmware/mars_sensor/mars_sensor.ino) prioritizes a qualifying base or shelter before transmitting a single reading. The pilot supplies the seventh calibrated threshold and consumes that observation. It cannot reconstruct the other beacons or verify which firmware is installed.

## Regression checks

Run Node 26.15.1 with `PREVIEW=.local/sensor- node --test tests/wearable.test.mjs tests/sector.test.mjs` after preparing the integrated v5 assets. Inspect the failure and connected panels, recovery and registration. Synthetic GATT checks cover threshold writes, an incoming radiation frame, a base frame, disconnect and the lifetime of the silent buffer. Browser tests inspect scheduled tone frequencies. They cannot prove audible output, wake behavior, autonomous buzzer operation or physical BLE reliability. Repeat the hardware trials in [UX acceptance](ux-acceptance.md) with overlapping beacons and both the browser and APK before field acceptance.
