alter table public."user data"
  drop constraint if exists "user data_card_language_check",
  add constraint "user data_card_language_check"
    check (card_language in ('app', 'en', 'fr', 'es', 'de', 'ja', 'ko', 'pt', 'zh-Hans', 'zh-Hant', 'it', 'id', 'th'));
