alter table public."user data"
  add column app_language text check (app_language in ('en', 'fr', 'es', 'de', 'ja', 'ko', 'pt', 'zh-Hans', 'it', 'id', 'th')),
  add column card_language text check (card_language in ('app', 'en', 'fr', 'es', 'de', 'ja', 'ko', 'pt', 'zh-Hans', 'it', 'id', 'th'));
