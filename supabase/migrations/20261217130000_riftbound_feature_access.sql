-- Access is separate from the user's game visibility preferences.
begin;

create table public.feature_releases (
  feature text primary key,
  mode text not null default 'off' check (mode in ('off', 'invited', 'all'))
);

create table public.feature_access (
  feature text not null references public.feature_releases(feature) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (feature, user_id)
);

insert into public.feature_releases (feature) values ('riftbound');

-- Membership and rollout settings are private, including from other testers.
alter table public.feature_releases enable row level security;
alter table public.feature_access enable row level security;
revoke all on public.feature_releases, public.feature_access from public, anon, authenticated;
grant select, update (mode) on public.feature_releases to service_role;
grant select, insert, delete on public.feature_access to service_role;

-- Used by future game routes and RLS policies. Never accept a caller-supplied user ID.
create function public.has_feature_access(feature_key text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.feature_releases r
    join auth.users u on u.id = auth.uid() and u.deleted_at is null
    where r.feature = feature_key
      and (
        r.mode = 'all'
        or (r.mode = 'invited' and exists (
          select 1 from public.feature_access a
          where a.feature = r.feature and a.user_id = u.id
        ))
      )
  );
$$;

revoke all on function public.has_feature_access(text) from public, anon, authenticated;
grant execute on function public.has_feature_access(text) to authenticated;

commit;
