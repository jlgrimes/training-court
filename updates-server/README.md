# Training Court update server

Self-hosted [Expo Updates protocol v1](https://docs.expo.dev/technical-specs/expo-updates-1/) server for the
Training Court app, served at **https://updates.trainingcourt.app**. It replaces EAS Update (no Expo
subscription). It's a separate Vercel project that deploys straight from the `mobile-app` branch; it
does not go through staging or main.

## How it fits together

```
app (expo-updates)  --GET /manifest-->  this server (Vercel function)  --reads-->  Blob: channels/<channel>/<runtime>/<platform>.json
        |                                                                                  (precomputed, signed manifest)
        +------------------------- downloads assets directly from Blob CDN ------------->  Blob: assets/<sha256>
```

- The app checks on every launch in the background (`checkAutomatically: ON_LOAD`, `fallbackToCacheTimeout: 0`),
  so launch never waits on the network. A downloaded update runs on the **next** launch. No prompt.
- The function only returns the small manifest. Bundles (~5.4 MB) come straight from the public Vercel Blob
  CDN, since functions can't return more than 4.5 MB.
- **Code signing.** Every manifest and directive is signed on the box by
  `mobile/scripts/publish-update.mjs` with the private key at `/workspace/tc-updates/keys/private-key.pem`
  (outside git, mode 600). The pointer file stores the finished strings and their signatures, so **the
  private key never goes to Vercel**. The app verifies them against `mobile/certs/certificate.pem`
  (RSA-SHA256, keyid `main`, valid until Dec 2036). Losing the private key means no more updates for builds
  carrying this certificate, so keep a backup.
- **Runtime version** = Expo's fingerprint of the native project, per platform. A new native module, Expo SDK
  upgrade, permission change, or a different channel gives a new runtime version, so an update can only reach
  builds that can run it. Native changes still need a store build.
- **Channels:** `production` (store builds) and `preview` (builds made with `TC_UPDATES_CHANNEL=preview`,
  see `mobile/app.config.js`). The app sends `expo-channel-name`; missing means production.
- **Safety nets** from expo-updates stay on: the embedded bundle is always there as a fallback, and an update
  that crashes on launch is rolled back on the device automatically.

## Endpoints

| Path | What |
| --- | --- |
| `GET /manifest` | Protocol v1. Headers in: `expo-protocol-version: 1`, `expo-platform`, `expo-runtime-version`, `expo-channel-name`, `expo-current-update-id`, `expo-embedded-update-id`, `expo-expect-signature`. Out: `multipart/mixed` with a signed `manifest` + `extensions`, or a signed `directive` (`noUpdateAvailable`, `rollBackToEmbedded`), or 204 when nothing is published for that runtime. Always `expo-protocol-version: 1`, `expo-sfv-version: 0`, `cache-control: private, max-age=0`. |
| `GET /health` | `{ ok, blobConfigured }` |

## Blob layout

| Path | Written | Cache |
| --- | --- | --- |
| `assets/<sha256 hex>` | once per unique file (shared across updates) | 1 year, immutable |
| `updates/<channel>/<runtime>/<platform>/<updateId>.json` | archive of each update, for rollbacks | 1 year |
| `channels/<channel>/<runtime>/<platform>.json` | the live pointer, written **last** | 60 s |

Overwriting a pointer can take up to about a minute to show at the Blob CDN.

## One-time setup (not done yet)

1. **Blob store.** Vercel team *Training Court*, then Storage, then Create, then Blob. Name it `training-court-updates`, public access.
2. **Vercel project.** Add New Project, import `jlgrimes/training-court`, and use these settings:
   - Project name: `training-court-updates`
   - Root Directory: `updates-server`
   - Framework Preset: Other. Build Command: empty. Output Directory: `public` (also set in `vercel.json`)
   - Production Branch (Settings, then Git): `mobile-app`
   - Optional: Settings, then Git, then Ignored Build Step: `git diff --quiet HEAD^ HEAD -- .` so app-only commits don't redeploy it
   - Connect the Blob store to the project. That sets `BLOB_READ_WRITE_TOKEN`, from which the server derives the
     public Blob URL. Or set `UPDATES_BLOB_BASE_URL=https://<store-id>.public.blob.vercel-storage.com` explicitly.
3. **Domain.** Add `updates.trainingcourt.app` to the project. DNS for trainingcourt.app is at GoDaddy, so add
   **CNAME `updates` → the target Vercel shows** (usually `cname.vercel-dns.com`). Vercel issues the certificate.
4. **Publish token on the box.** Save the Blob store's read-write token to `/workspace/tc-updates/keys/blob-token`
   (mode 600) or export `BLOB_READ_WRITE_TOKEN` when publishing.
5. **Store builds.** Ship one store build per platform that includes expo-updates (iOS build 10, Android
   versionCode 11). Builds before that can't receive updates. After building, confirm the build's runtime
   version matches what the box computes: `cd mobile && npx expo-updates runtimeversion:resolve --platform ios`
   (same for android) on both machines, with the same lockfile.

## Publishing

```sh
cd mobile
node scripts/publish-update.mjs --channel preview --message "fix deck picker crash"   # test builds first
node scripts/verify-update.mjs  --channel preview                                     # signature + asset hashes, like the app
node scripts/publish-update.mjs --channel production --yes --message "fix deck picker crash"
node scripts/publish-update.mjs --channel production --list                           # history + current
node scripts/publish-update.mjs --channel production --yes --rollback-to <updateId>   # republish an older update as newest
node scripts/publish-update.mjs --channel production --yes --rollback-embedded        # everyone back to the store build's JS
```

The script refuses to run if `mobile/.env.local` is missing (the EXPO_PUBLIC_* Supabase values are compiled into
the JS), or if the private key doesn't match the shipped certificate. Production needs `--yes`.

## Local testing

```sh
cd updates-server && npm test                       # protocol unit tests (node:test, no deps)
cd mobile && node scripts/publish-update.mjs --channel preview --dry-run --out /tmp/tc-ota --asset-base-url http://127.0.0.1:8787
node ../updates-server/scripts/dev-server.js --static /tmp/tc-ota --port 8787 &
node scripts/verify-update.mjs --url http://127.0.0.1:8787/manifest --channel preview
```
