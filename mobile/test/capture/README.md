# Tournament capture • native end-to-end checks

Use isolated English-language demo devices only. These tests create photos and never send a message or choose a contact. No production accounts. Run from `mobile/` with Node 22, Python 3.11+, and a Metro server from this checkout on a free port (8091 below). Restart Metro after edits in CI mode. A dev build with `expo-media-library` is required.

## Android 16, Medium Phone 1080×2400 (API 36)

Use an existing idle AVD with `-read-only -no-snapshot` and an explicit free emulator port. Wait for `adb -s "$SERIAL" shell sm list-volumes all` to report emulated storage mounted. Set `ANDROID_HOME` and JDK 17. Start with a fresh disposable session, not a personal install. The init script only modifies the debug ID in this Gradle invocation. The receiver is a separate, network-free test app built using SDK 36 and a disposable key. Do not package it with Training Court.

```sh
(cd android && ./gradlew -I ../test/capture/isolated.gradle :app:assembleDebug)
adb -s "$SERIAL" install -t android/app/build/outputs/apk/debug/app-debug.apk
bash test/capture/install-receiver.sh "$SERIAL"
adb -s "$SERIAL" reverse tcp:8081 tcp:8091
P=app.trainingcourt.mobile.captureqa
adb -s "$SERIAL" shell run-as "$P" mkdir shared_prefs &&
  printf '%s' '<map><string name="debug_http_host">127.0.0.1:8081</string></map>' | adb -s "$SERIAL" shell "run-as $P sh -c 'set -C; cat > shared_prefs/${P}_preferences.xml'"
python3 -B test/capture/android.py "$SERIAL"
```

Checks Portland → direct MediaStore save, then the repeated Las Vegas screen → Android chooser → TC PNG Check. Verifies one preview, one Close, no automatic save, exact PNG bytes, receiver read permission, and SHA-256 equality. Shut down only the disposable emulator you started.

## iOS • dedicated iPhone simulator

Start on the sign-in screen with a compatible debug app, not a real account. Use a simulator with no other photo activity and an English share sheet. Use Maestro, Pillow, and an iOS 27 simulator with add-only permission already approved. The compact share sheet must have Save Image as its second action (tested at 402×874 pt). The wrapper snapshots DCIM before the actions and compares the decoded RGBA pixels of both new PNGs; the share sheet can rewrite metadata. Do not run the YAML alone for release verification.

```sh
xcrun simctl launch --terminate-running-process "$UDID" app.trainingcourt.mobile -RCT_jsLocation localhost:8091
python3 -B test/capture/ios.py "$UDID"
```
