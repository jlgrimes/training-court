# Riftbound tournament beta

Planning draft • 17 December 2026 • [Architecture](MULTI_TCG_ARCHITECTURE.md) · [New-game checklist](ADDING_A_NEW_GAME.md)

The first release lets an invited player record a 1v1 tournament from start to finish on a phone. No decklist is required. Practice matches, the deck builder, personal matchup analytics, groups and multiplayer come later. The production application and database have not been changed by this plan.

## Player experience

1. Grant the account beta access in Admin. The player enables Riftbound in Preferences. Show a separate sidebar section, a home preview and `/riftbound/tournaments`. Disabling visibility preserves data.
2. Create an event with name, dates, category, format and suggested set environment. Let players change the suggestion and add placement or private notes later. Keep historical categories selectable. Include Nexus Night, Summoner Skirmish, Nexus Cup, Challenge Series, Regional Qualifier, Regional Championship, Worlds, local, online and other. Offer Standard Constructed, Sealed, Draft and Other.
3. Select a Legend and optionally preregister three distinct Constructed battlefields. Show full official cards with readable labels. Ask beta users whether the cards are recognizable in compact rows before considering cropped artwork. Search by character or Legend, prioritize the player's recent choices and support a domain filter.
4. Open the shared modal to add or edit a round. Select the opposing Legend, unknown or no Legend. Offer a match-only result or individual games. Allow saving after any game and appending more without a format dropdown. Put turn order, both battlefields and both final scores under optional details. Suggest registered battlefields. Permit blank battlefields in Limited and distinguish them from missing input.
5. Display the record and round list. Let the owner change a result without giving a reason. A manual match outcome takes precedence until the owner restores automatic calculation. Keep the original games.

### Result examples

| Entry | Expected behavior |
| --- | --- |
| W | One match win. Leave match structure unspecified. |
| W, L | Suggest a tie on save. Let the player continue adding games. |
| W, draw, L, W | Two wins to one. Accept the fourth game. |
| Win recorded without details | One match win and zero game rows. |
| Bye, no-show or intentional draw | Record the appropriate match outcome and reason without fabricating played games. |
| Time, penalty or concession | Preserve any games actually recorded. Allow direct correction of the match outcome. |

Count completed wins and losses for the Riftbound suggestion. A game draw gives neither side a win. Keep unfinished games separate from draws. Never infer a declared best-of format from the number of entries. Limited can have changing Legends, so allow each game to inherit the usual archetypes or record an exception. Defer Chosen Champion and sideboarding detail.

## Proposed storage

These are logical responsibilities. Verify external field names against a live authorized response before finalizing migrations.

| Table | Primary data and constraints |
| --- | --- |
| `riftbound_cards` | Internal functional identity, card type, domain identifiers and game attributes. Distinct mechanics can share a character. |
| `riftbound_card_printings` | Card reference, source identifiers, set, collector code as text, variant and default artwork choice. Preserve source IDs separately. |
| `riftbound_card_localizations` | One row per printing and locale with official name, subtitle, text and approved image references. |
| `riftbound_archetypes` | One stable identity per functional Legend. A unique card reference and optional preferred printing. With only one identifier this can start as a filtered view if it preserves the same contract. |
| `riftbound_tournaments` | Owner, event metadata, private notes, player archetype, optional registered battlefield references and reveal state. |
| `riftbound_tournament_rounds` | Tournament, round number, opponent archetype and selection status, match outcome, automatic or manual mode, optional end condition and revision. Unique by tournament and round number. |
| `riftbound_tournament_games` | Round, game position, outcome or unfinished state, optional turn order, battlefield references, scores and Limited exceptions. Unique by round and position. |
| `feature_access` | Per-user, per-feature grant, managed only by an authorized admin. Keep the global release setting separate from user visibility preferences. |

Use one owner-checked Supabase transaction for the round and its games. Give a submitted draft a stable request ID for safe retries. Reject a stale revision or a different submission for an occupied number. Refresh the saved list and retain the conflicting draft. Lock submission while saving. A failed game write rolls back the entire edit.

## Catalog and release checks

- Verify the [Riot endpoint](https://developer.riotgames.com/apis#riftbound-content-v1/GET_getContent) from an authorized server. Inspect a Legend, an alternate printing, a battlefield and an ordinary card. Check actual IDs, locale coverage, image resolution, version metadata, rate limits and permitted retention. The live payload has not been verified. [Reported artwork differences](https://github.com/RiotGames/developer-relations/issues/1093) make this important.
- Import the full permitted catalog. Publish only validated updates. Never merge cards solely by translated name. Keep ambiguous mappings for review and retain historical IDs. Resolve official translations using card language with English fallback. Keep the last valid version on failure.
- Provide scheduled and manual synchronization, last success, failure summary and a review queue for duplicate identities, missing images, unexpected types and conflicting metadata. Test that a second import of the same data creates no duplicates.
- Confirm the intended tracking, retention, sharing and analytics with Riot. Its [policy](https://developer.riotgames.com/policies/riftbound) and [tool guidance](https://developer.riotgames.com/docs/riftbound) differ in how they frame metagame data. Do not assume personal tracking is exempt. Verify appropriate [application access](https://developer.riotgames.com/docs/portal) before opening the beta. Keep credentials server-side. Use synthetic fixtures for early testing.
- For authorized sharing, show the event, record and opposing Legends. Hide the player's Legend and battlefields until the event ends. Allow early Legend reveal by its owner. Never expose private notes. Test underlying queries, share metadata and link previews.

## Delivery sequence

Each pull request should work with the feature disabled. Run the [regression checklist](ADDING_A_NEW_GAME.md) before extracting shared UI. Keep Pokémon and Pocket behavior unchanged.

| PR | Deliverable | Acceptance check |
| --- | --- | --- |
| 1 | Supabase grants, global access mode, Admin controls and baseline tests | Grant and revoke one feature for one account. Verify no self-grants or leakage. |
| 2 | Shared game interfaces and configuration | Existing game routes and defaults pass baseline tests. |
| 3 | Additive Riftbound schema, access policies, typed data layer | Test owner isolation, uniqueness, rollback and account cleanup. |
| 4 | Riot importer and admin review | Verify real samples, repeat imports, missing data and outage recovery. |
| 5 | Shared archetype controls and Legend selection | Reprints and translations resolve to one identity. Full cards remain legible on mobile. |
| 6 | Shared event forms, previews and detail layout | Create, edit, filter and delete events. Verify notes and historical categories. |
| 7 | Dynamic round modal and transactional saving | Exercise all result examples, partial failures, retries and competing tabs. |
| 8 | Preferences, sidebar, home and routes | Test each access state and refresh with several games enabled. |
| 9 | Sharing, privacy and invited release | Verify public data boundaries, Riot permissions, translations, mobile checks and rollback. |

After beta, prioritize feedback on Legend recognition and entry speed. Track Pokémon terminology cleanup and migration to shared components independently. No Pokémon data migration is needed for Riftbound.
