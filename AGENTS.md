# Repository Agent Instructions

For browser sign-in, session recovery, game data loading or translation, start with [the web authentication guide](docs/WEB_AUTH.md).

For Training Court mobile work, start with [the mobile playbook](mobile/AGENTS.md) and [the shared handoff](mobile/HANDOFF.md). For builds and updates, also read [the release procedure](mobile/RELEASING.md).

## One repo, one branch

The website, the mobile app and the code they share live together and ship from `main`.

- Website: the repo root (`app/`, `components/`, `lib/`). Mobile app: `mobile/`. Shared code: `packages/core`. Update server: `updates-server/`.
- Branch from `main` and open every pull request against `main`. There is no staging branch and no long-lived app branch. Merge often: a branch open for days is how the two apps drifted apart.
- Shared logic (log parser, replay, deck names, stats, formats, tournament records) is written once, in `packages/core/src`. The website's old paths only re-export it. `__tests__/core/core-shims.test.ts` fails if a second copy appears.
- A change to `packages/core` or `public/_gt` affects both apps. Fix it once, and check both test suites.
- Merging to `main` deploys the website. It never sends anything to phones: app updates still go out with `mobile/scripts/ship-ota.mjs`, run from `main`.

## Shared Mac: disk and process limits

- Reuse the current checkout and compatible devices. Ask Jared before creating a worktree, copying the project, provisioning a simulator or emulator, or installing a runtime.
- Before builds and large installs, check `df -h /System/Volumes/Data`. Below 60 GiB free, warn Jared and prefer incremental work. Below 20 GiB, pause large writes until Jared approves proceeding.
- Cleanup is part of every task, including failures and interruptions. Follow the [mobile cleanup checklist](mobile/AGENTS.md#device-and-build-cleanup). Never use global shutdown, erase, prune or clean commands on this shared Mac. Leave other sessions and uncommitted work intact.

## Telemetry

Every new feature ships with telemetry in the same change. It isn't done until we can see how many people find it, use it and finish it.

- The website and the app share one event list, `packages/core/src/analytics/events.ts`, and one PostHog project. The same action has the same name on both: reuse a name before adding one. The `platform` property says where it happened.
- App: send with `track` from `mobile/src/lib/analytics.ts`. Website: send with `trackEvent` from `lib/analytics.ts`. Signed-in players only.
- PostHog stays on its free plan: 1,000,000 events a month across the website and app, then it stops counting until the monthly reset. Count finished actions, not opened editors, lists passed through or banners shown. Before adding an event, estimate how often it will fire.
- Vercel Analytics counts the website's visitors and page views, including signed-out ones. Don't send page views to PostHog, and don't add new events to Vercel.
- Name events `feature_action` (`wrapped_opened`, `wrapped_shared`). Send each one once, after the thing actually happened.
- Never send names, emails, screen names, notes, battle logs or anything else people type. Sending a new kind of data needs the privacy policy and store privacy answers updated first.
- Test that each event is sent, and only once.
- When reporting a finished feature, list the events you added, or say why it needs none.

## General Translation

- This app uses `gt-react` for inline translations and stores generated locale files in `public/_gt`.
- Wrap new user-facing static text in `TranslatedText` from `components/general-translation/TranslatedText.tsx`, or use `T` / `useGT` directly in client components when translating attributes, placeholders, and toast text.
- Keep translation ids stable and descriptive. Prefer route or feature prefixes, such as `preferences.account.title` or `battleLogs.input.submit`.
- Keep translations hardcoded in `public/_gt`; do not add remote translation update steps.
- After adding or changing user-facing copy, update every locale file in `public/_gt`, then run `npm run translations:check`.
- The `Check Translations` GitHub Actions workflow runs on every branch push and verifies that all locale files are present and have aligned translation keys.
