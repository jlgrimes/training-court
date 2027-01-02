# Releasing Training Court mobile

## Local store preflight (Mac, from repo root)

Run `python3 -B scripts/release_preflight.py`. On a busy Mac, append `--jobs 1` to run all checks serially and reduce peak memory. The default is three concurrent checks. This command does not build, sign, upload or publish. It runs lint, typecheck and Jest, not Maestro. It uses local Xcode tools, Python 3.11+ with Pillow 11, the project's Node dependencies, JDK 17 and Gradle's cached AAPT2/protobuf jars. Use a supported Node version (e.g. `nvm use 22`).

- Defaults: `~/Developer/tc-<version without dots>-work/rel/export-b<build>/TrainingCourt.ipa` and `mobile/android/app/build/outputs/bundle/release/app-release.aab`. Override with `--ipa` and `--aab` pointing at the actual trusted upload candidates. Compare the printed SHA-256 hashes with the release record.
- Pass `--upload-sha256` with the **public upload certificate** SHA-256 from Play Console, not the app signing certificate or a keystore password. Debug, unsigned and unconfirmed signers block the check.
- `--assets` defaults to `~/Developer/tc-store-assets`. Local campaign convention, not universal store rules: six distinct opaque PNGs per directory, `iphone/` 1320×2868, `duo-real/` 2853×2007, `android/` 1080×2400. Don't substitute raw drafts for approved assets.
- Nonzero means blocked or incomplete. Inspect `git status -sb` rather than clearing other agents' changes. Run failing npm commands separately in `mobile/` for details. OTA is reported separately; a new store version need not have an existing OTA target. Record verified **shipped** fingerprints before sending an OTA.
- A local pass is not approval. Check the exact commit and build environment (the current shell cannot prove a compiled bundle excluded demo mode), increasing build numbers in both consoles, device flows, screenshot content and listing requirements. Get explicit approval before submitting.

Regression tests: `python3 -B -m unittest discover -s scripts -p test_release_preflight.py`.

## Short OTA flow

1. Ship from an up-to-date `main`. If `main` already holds a native change the shipped builds don't have, the fingerprint check refuses: branch `mobile/release-<version>` from the last shipped tag, bring over only the fix, and delete the branch once it's out. Tag what ships (`mobile-v1.0.1` for the store build, `mobile-v1.0.1-ota<n>` for each OTA update). Push branches/tags only when Jared agrees.
2. Visual-only changes: verify with screenshots only (no Jest/Maestro). Run the test suites for logic changes and store builds.
3. Run ship-ota (below). It checks the branch, clean tree and fingerprint, publishes to preview, verifies, publishes to production, verifies, and prints the rollback command.

```sh
cd mobile
node scripts/ship-ota.mjs --check --message "..."            # checks only, publishes nothing
node scripts/ship-ota.mjs --message "..." --platform all     # checks, then stops before publishing
node scripts/ship-ota.mjs --message "..." --platform all --yes
```

Bundling on the Mac, signing on the box (the signing key and Blob token stay on the box):

```sh
# Mac
node scripts/ship-ota.mjs --export-only --platform all --out /tmp/tc-ota-export
# copy /tmp/tc-ota-export to the box, then on the box:
node scripts/ship-ota.mjs --message "..." --platform all --export-dir /tmp/tc-ota-export --yes
```

Do not add npm scripts to `package.json`: `package.json` scripts are part of the fingerprint.


## Version scheme

- **Store version** (`expo.version` in `app.json`): semver, shared by iOS and Android. `1.0.x` is for fixes, `1.1.0` for a release with features.
- **Build numbers**: iOS (`ios.buildNumber`) and Android (`android.versionCode`) each have their own number, and each only goes up. They are not kept in sync. Today iOS is on 13 and Android on 11 (both 1.0.1, in review), so the next iOS store build is 14 and the next Android store build is 12.
- **OTA updates** don't change the store version or build numbers. Each one gets a number within its store version, starting at 1.

## Bumping

```sh
cd mobile
node scripts/bump-version.mjs build ios           # 1.0.1 (iOS 13, Android 11) -> 1.0.1 (iOS 14, Android 11)
node scripts/bump-version.mjs build android       # 1.0.1 (iOS 13, Android 11) -> 1.0.1 (iOS 13, Android 12)
node scripts/bump-version.mjs build both          # each +1: 1.0.1 (iOS 14, Android 12)
node scripts/bump-version.mjs version             # fix release: 1.0.2 (iOS 14, Android 12)
node scripts/bump-version.mjs version minor       # feature release: 1.1.0 (iOS 14, Android 12)
node scripts/bump-version.mjs version 1.2.0 android   # explicit version, Android build +1 only
```

`build` needs a platform (`ios`, `android` or `both`). `version` takes an optional release kind or explicit version, then an optional platform (default `both`). Add `--dry-run` to preview without writing `app.json`.

These are plain `node` commands on purpose: `package.json` "scripts" are part of the fingerprint runtime version, so adding `npm run bump:*` entries would change it and stop updates from reaching the 1.0.1 builds already shipped. Always set build numbers in `app.json` through this script. Don't edit Info.plist or Gradle by hand (iOS build 13 was set in Info.plist while `app.json` still said 11).

## Settings label

The bottom of the Profile (Settings) screen shows `Training Court 1.0.1 (13)` while running the store bundle, and `Training Court 1.0.1 (update 2)` while running OTA update 2. The version and build come from the installed binary, not the downloaded update, so each platform shows its own build number.

## Publishing an OTA update

```sh
node scripts/publish-update.mjs --channel preview --update 2 --message "..."
node scripts/publish-update.mjs --channel production --yes --update 2 --message "..."
```

`--update <n>` sets the number shown in Settings (stored in the manifest's `extra.tc.update`). If you leave it out, the script uses one more than the highest number already published for that channel and runtime. Rollbacks keep the number of the update they republish.

## Runtime version

`runtimeVersion` uses the `fingerprint` policy. The update server returns the update stored for the exact runtime version the app sends, so an update only reaches builds with the same native fingerprint. Keep this policy. Current production runtimes: 1.0.2 (live since Dec 17) iOS `577fb3365313314f4e27e3c975d3cbe2c9424f72`, Android `6d5f61d9e8ada2da073efd038a13db08ec0677de`; 1.0.1 iOS `d5dd9eb302ceacbab7d10ecaf3d8c6d26bafcde2`, Android `5d228821ff160b960dd99e313e09640ad1f8bb68`. An OTA built from this branch reaches 1.0.2 only; 1.0.1 users keep their last update until they install 1.0.2.

Before publishing, check that the runtime still matches the shipped build:

```sh
npx expo-updates runtimeversion:resolve --platform ios
npx expo-updates runtimeversion:resolve --platform android
```

Things that change the fingerprint include native modules, config plugins, assets like icons, and `package.json` scripts. If it changed, the update can't reach existing builds, and those changes need a new store build.

## Git tags

- Store build: `mobile-v1.0.1` (add the platform and build if the platforms ship from different commits or builds, e.g. `mobile-v1.0.0-ios-b9` or `mobile-v1.0.1-android-vc11`).
- OTA update: `mobile-v1.0.1-ota2`.

Tag the commit that was actually built or published, and push tags only after Jared agrees.
