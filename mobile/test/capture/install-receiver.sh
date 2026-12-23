#!/bin/bash
# Install a local-only share target on an isolated Android emulator.
set -euo pipefail
[[ ${1:-} =~ ^emulator-[0-9]+$ ]] || exit 2
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
bin="$sdk/build-tools/36.0.0"
jar="$sdk/platforms/android-36/android.jar"
tmp=$(mktemp -d "${TMPDIR:?}/tc-receiver.XXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
javac --release 11 -cp "$jar" -d "$tmp" Receive.java
"$bin/d8" --lib "$jar" --min-api 29 --output "$tmp" "$tmp/app/trainingcourt/testreceiver/Receive.class"
"$bin/aapt" package -M AndroidManifest.xml -I "$jar" -F "$tmp/plain.apk"
cd "$tmp"
"$bin/aapt" add plain.apk classes.dex
"$bin/zipalign" 4 plain.apk aligned.apk
# Disposable test certificate, unrelated to either store.
keytool -genkeypair -keystore ephemeral.jks -storepass disposable -keypass disposable -alias qa -keyalg RSA -dname CN=QA -validity 1
"$bin/apksigner" sign --ks ephemeral.jks --ks-pass pass:disposable --out receiver.apk aligned.apk
adb -s "$1" install -t receiver.apk
