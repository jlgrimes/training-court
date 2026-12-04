-- Optional Statler deck list code (e.g. "pult-5vq") for a tournament deck.
-- The app only writes this after the Statler API (https://statler.gg/api/v1/lists/{code})
-- confirmed the code exists, and clears it when the deck picks are changed by hand.
alter table public.tournaments
  add column if not exists statler_code text;

comment on column public.tournaments.statler_code is
  'Validated Statler deck list code for the deck played; null when none was linked.';
