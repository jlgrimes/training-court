This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Working together

- Read [HANDOFF.md](HANDOFF.md) and the root [AGENTS.md](../AGENTS.md). Check `git status -sb`, `git log -1 --oneline` and `app.json` in the existing checkout. Stay on the current branch unless asked otherwise. The installed binary, local source and store may differ.
- Jared and other agents may edit this checkout simultaneously. Check the diff (including staged changes) on files you touch before editing and before reporting. Preserve unrelated work. Never reset, stash, overwrite another edit or stop someone else's server to clear the way. Coordinate only when changes actually conflict.
- Make the smallest change that solves the request. Decide reversible details independently. Avoid unrelated refactors, new dependencies and rebuilds. Run independent checks in parallel.
- For ongoing work, update only your entry in the handoff when pausing or transferring. Re-read it before writing. Keep the phone reply short: result, evidence, remaining blocker or decision. No secrets, customer data or raw logs.

## Device and build cleanup

1. **Before starting:** check `HANDOFF.md`, `xcrun simctl list devices`, `adb devices` and Metro listeners. Record which devices and servers were already running. Reserve the device ID and port in your handoff entry. Reuse an idle compatible device and run one at a time unless simultaneous testing is required. Use explicit simulator UDIDs and emulator serials.
2. **While working:** track the PIDs, devices and temporary paths you create. Reuse build directories per checkout and configuration. Keep signed outputs, archives, symbols and screenshot originals outside scratch space. For unattended runs, use an exit trap or `finally` to clean up on failure too.
3. **On exit:** check for other users first. Stop only your own test runners and servers. Shut down only devices you booted (`xcrun simctl shutdown <UDID>` or `adb -s <emulator-serial> emu kill`). Never erase device data or interrupt a shared session. If a preview must stay live, record its owner, purpose and teardown time in the handoff.
4. **Verify:** remove only your disposable intermediates, never shared caches, source or deliverables. Recheck device lists, ports and `df -h /System/Volumes/Data`. Release finished reservations and report anything left running or blocking cleanup.

## Fast development loop

Run mobile commands from `mobile/`. Check `node -v` against the installed React Native engine (`node -p 'require("react-native/package.json").engines.node'`). Prefer a compatible installed Node via nvm over changing the machine default.

1. Reuse a compatible **development** build and Fast Refresh for JS/style edits. An installed release/demo binary with embedded JS does not prove a local edit. Rebuild for native or incompatible runtime changes.
2. Verify Metro before reusing it: check `curl -fsS --max-time 2 http://localhost:8081/status`, then `lsof -nP -iTCP:8081 -sTCP:LISTEN` and `lsof -a -p <pid> -d cwd`. Substitute the actual port. The listener must serve this checkout's `mobile/`. Otherwise use `npm start -- --port <free-port>` and point the dev build at it. Verify the edit actually appears.
3. Select an idle device explicitly (`xcrun simctl list devices booted`, `adb devices`). Check the installed build, not the simulator name. Use demo data, never a real account. Don't erase or replace shared installs or change another agent's session.
4. Reuse `src/ui/theme.ts`, existing components, typography and platform conventions. For copy, check `src/i18n/` as well as the root translation requirements.

## Verification by change

Run lint and typecheck in parallel. Report existing failures separately from new ones. Review `git diff --check` and untracked files before handoff.

- **Visual only:** no Jest or Maestro. Capture before and after on the same device, screen, data and appearance. Verify shared UI on iOS and Android; include light/dark and Duo inner/outer layouts when affected. Inspect the images before sending labeled comparisons. Say what wasn't verified.
- **Logic or mixed:** reproduce first, add regression coverage and run focused tests while iterating. Run the Jest suite and applicable Maestro flows before completion. Use `npm test -- --watchman=false --runInBand` if local Watchman is broken. Include visual checks for UI changes.
- **Store build:** follow [test/README.md](test/README.md) and [RELEASING.md](RELEASING.md). Run clean install and full tests before archiving, never during another agent's use of shared dependencies. Cover both platforms. `scripts/e2e-ios.sh <udid>` clears the app's AsyncStorage and currently runs flows 01–03 only. Use a disposable dev simulator and a verified/free `TC_E2E_PORT`; run remaining numbered flows in `maestro/` separately. A timeout is not a pass.

Capture outside the repo with unique filenames. For iOS use `xcrun simctl io <udid> screenshot <path.png>`; on Duo add `--display=<id>` after `screenshot` (verify IDs; observed 3 inner, 1 outer). For Android use `adb -s <serial> exec-out screencap -p > <path.png>` with a timeout. Check dimensions and content; keep originals.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Release boundaries

Development builds are not releases. Follow [RELEASING.md](RELEASING.md) for Training Court rather than assuming the generic EAS commands below apply. Treat historical branch, version and runtime examples as examples. Use `scripts/bump-version.mjs` with `--dry-run` first, never manual build-number edits. Don't add npm scripts: they affect the runtime fingerprint. Verify both target fingerprints against the shipped builds before OTA; mismatches need a new store build. Use the project's `node scripts/ship-ota.mjs --check --message "..."` for checks only.

Get Jared's explicit approval before committing, tagging, pushing, publishing (including preview), submitting or changing store listings. Verify the actual destination after any approved release.

## Building with EAS (only when explicitly selected)

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
