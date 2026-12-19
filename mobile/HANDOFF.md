# Training Court mobile handoff

Read [the playbook](AGENTS.md) first. This is a short working note, not a changelog. Check the live branch, diff, devices and ports before relying on it. Keep one entry per active task; preserve other agents' entries. Remove your stale reservations when done.

## Active work

2026-12-18 · Hermes · Pro interest test (OTA, JS-only) | commit ce11a1b on mobile/release-1.0.2; src/features/pro/*, src/app/pro-preview.tsx, Stats card, 3 pro_* analytics events with a fixed `feature` property; no devices or ports held | 277 tests, types, lint clean; iOS sim light/dark + join flow screenshots in ~/Developer/tc-102-work/shots/pro; ship-ota --check passes for shipped 1.0.2 runtimes (iOS 577fb33…, Android 6d5f61d…). Export ready at ~/Developer/tc-102-work/ota/1.0.2-update1-pro-interest (PostHog token present, demo off). PostHog dashboard 2529139 | NOT published: Jared publishes from the box (`ship-ota --export-dir … --yes`). Android device check pending.



Hermes capture QA · Fixed duplicate previews via focused route guard. Android API 36 MediaStore and receiving APK matched preview bytes; Vegas → Portland → Vegas closed once. iOS 27 direct Photos and Share → Save Image matched all 1080×2879 pixels. See test/capture/README.md. Local changes, rebuild before shipping. No reservations.

2026-12-17 · Hermes launch · Native iOS validation in rel/launch-102 (PostHog build); TC Preview Lab shut down, no device or port reserved. Avoid concurrent native builds. Jared requires PostHog enabled in BOTH store candidates. Do not use analytics-off builds. Verify ingestion in Training Court 826101 and privacy before submission. No submissions yet.

2026-12-17 · Hermes analytics · Mobile PostHog | src/lib/*analytics*, root layout, data/queries, .env.example and analytics tests; no devices or ports | 271 tests passed on rerun, types + targeted lint clean. Local production Expo config now loads public project token + ID via ignored .env.production.local; dev excludes it. Capture returned 200 for tc_mobile_analytics_smoke_test. Both production JS exports passed mocked transport checks (not signed binaries). Apple dry-run +2/-0; policy patch and Play checklist: ~/Developer/tc-102-work/privacy-102/. NOT published. Before shipping with analytics: confirm smoke event in 826101 (connector reverts to Pulse), resolve retention/deletion/consent, publish approved disclosures and check signed builds. If any check fails, hold the release; do not omit PostHog.

Use `date · owner · task | files and device/port in use | verified result or blocker | next action`. Link to durable artifacts rather than committing screenshots. Do not include secrets or personal data.

2026-12-17 · Hermes · Tournament screenshot preview | Portland demo 15 rounds, eased transition; compact right-aligned URL only; verified light/dark iOS exports 1080×2879 (Portland-compact*.png beside clip). Lint/types clean. Clip predates footer change. TC Preview Lab, driver and Metro stopped. Clip: ~/Developer/tc-102-work/shots/tournament-preview-ios/Portland-ease-out.mp4 | Android verification and pre-Android 11 storage pending. Requires native rebuild, no OTA.

## Last verified baseline — 2026-12-17 · Hermes

- Local `mobile/release-1.0.2` at `beb5abd`: `app.json` 1.0.2, iOS 14, Android 12. Not a store status. The version dry run proposed 1.0.3; nothing was bumped.
- Typecheck passed. Jest passed 256/256 with Watchman disabled, with a force-exit warning. An earlier run failed replay and battle logs; investigate if repeated. Lint has five existing errors. No app source changed in this audit.
- Mac: default Node 20.12.2 is below React Native's requirement. Use the installed nvm Node 22.23.4 (`nvm use 22` after loading nvm). Watchman cannot load `libfmt.11.dylib`; use the playbook's Jest fallback until repaired.
- Metro ports 8081–8083 were serving other checkouts. Leave those sessions alone. Confirm a free port and a matching dev build before the next UI task. The iOS Maestro runner only runs the first three flows; navigation timed out in a separate smoke test. Recheck on a disposable simulator.
- Screenshot capture worked on iPhone, Duo and Android. Local Mac assets: `~/Developer/tc-duo-redo/` (six numbered originals), `~/Developer/tc-duo-store-shots/final/` (older variants), `~/Developer/tc-102-work/play-shots/` (Android). Ploy connection not verified; confirm the service before connecting or uploading.
