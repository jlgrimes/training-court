# Riftbound access control

This first change only configures rollout. It does not expose Riftbound pages, change game preferences or touch Pokémon tournament data.

## Setup

1. Review [the migration](../supabase/migrations/20261217130000_riftbound_feature_access.sql). Apply it first on a disposable Supabase database. Staging shares production data in this project.
2. The admin endpoint uses the existing server-only `SUPABASE_SERVICE_ROLE_KEY` and the verified Supabase session. The database starts in `off` mode. A missing migration or service key makes the panel unavailable without blocking the rest of Admin.
3. In **Admin → Users → Riftbound access**, paste a Supabase Auth user UUID and choose **Add user**. This records eligibility only. No invitation is sent. Set the mode separately and save it.

| Mode | Eligible accounts |
| --- | --- |
| Off | None, including admins |
| Invited users only | Signed-in accounts on the list |
| All signed-in users | Every signed-in, active account |

Changing modes keeps the list. Removal takes effect under invite-only access. Set the mode to Off to suspend rollout. Only a verified TrainingCourt admin may read or change grants. Signed-in clients can ask for their own eligibility using `supabase.rpc('has_feature_access', { feature_key: 'riftbound' })`. Check for a successful response with data strictly equal to true. Future game routes and data policies must enforce access independently of navigation preferences.

## Verification

- Run `npm run translations:check` and `npm test -- --runInBand riftbound`.
- On the disposable database, use two real test accounts. With the mode off, add A. Verify both accounts get false. Switch to invited and verify A alone gets true. Switch to all and verify both get true. Return to invited, remove A, and check both get false.
- Confirm a non-admin cannot read or mutate either table or use the admin endpoint. Try an unknown feature and a missing account. Verify repeated grants leave a single row.
- Check the Users tab at mobile width. Reload and confirm grants persist. Verify Pokémon TCG and Pocket remain selectable and their tournament views still load.
