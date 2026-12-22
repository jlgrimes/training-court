# Repository Agent Instructions

## Telemetry

Every new feature ships with telemetry in the same change. It isn't done until we can see how many people find it, use it and finish it.

- App: add event names to `mobile/src/lib/analytics.ts` and send them with `track`. They go to PostHog. Website: use `track` from `@vercel/analytics`.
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
