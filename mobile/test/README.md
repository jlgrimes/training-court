# Mobile integration tests

`npm test` (in `mobile/`) runs Jest with `jest-expo/ios`. Each test mounts the real screens from
`src/app`, the real `AuthProvider`, React Query hooks, `supabase-source.ts` and `packages/core`.

- `fake-supabase.ts`: in-memory Supabase (tables, RPC `get_tournament_decks`, auth). It enforces the
  locked `tournaments.deck` column and the unique (tournament, round_num) rule, and records every write
  in `fake.writes` so tests assert the exact stored shape against the website's components.
- `app.tsx` / `nav.ts`: `renderApp(route)` with a small stack navigator standing in for Expo Router
  (screens under the top one stay mounted and hidden, like a native stack).
- `mocks/native-controls.tsx`: plain RN doubles for the SwiftUI controls (`NativeList`, `ChoicePicker`,
  `DateField`, `NativeSegmented`) with the same props contract.

Suites: `battle-logs`, `tournaments` (incl. rounds and deck edit), `auth-profile` (sign in/out, account
deletion keeps data), `website-parity` (record math, stored dates/enums, the website's log fixtures).
CI: `.github/workflows/mobile-tests.yml`.

## Before every build (required)

    cd mobile && npm ci && npm test        # Jest integration suite, must be green before archiving

Maestro on the Mac (needs a dev build on the simulator; starts its own Metro on port 8091):

    mobile/scripts/e2e-ios.sh <simulator-udid>     # tournament create, round add/edit, deck edit
    TC_E2E_ALL=1 mobile/scripts/e2e-ios.sh <udid>  # also the battle-log import flows (not passing yet)
