alter table public.logs enable row level security;

create policy "Allow owners to delete battle logs"
  on public.logs
  for delete
  to authenticated
  using ((select auth.uid()) = "user");

-- Keep other permissive policies from granting access to another user's logs.
create policy "Restrict battle log deletion to owners"
  on public.logs
  as restrictive
  for delete
  to public
  using ((select auth.uid()) = "user");
