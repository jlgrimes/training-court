# Adding a game to TrainingCourt

Use this checklist with the [architecture](MULTI_TCG_ARCHITECTURE.md) and [Riftbound example](RIFTBOUND_IMPLEMENTATION.md). It describes the planned extension points. Some still need to be extracted from the Pokémon components.

## 1. Define the game

- Pick a permanent game ID, feature key and route prefix. Add a game option to [preferences](../lib/game-preferences.ts), a sidebar section, route checks and home previews. Preserve existing users' preferences.
- Define the archetype. Specify how many identifiers a player can select, how to resolve alternate artwork, and how to distinguish unknown from intentionally absent.
- List supported formats, event categories with active dates, placements and match outcomes. Record differences between Swiss and elimination play. Keep keys stable when labels change.
- Check data licenses, asset sources, attribution, privacy, retention and release permissions for the intended features. Record any exceptions to feature parity.

## 2. Add storage and data access

- Add game-specific tournament, round and game migrations. Adapt the catalog to the source. Keep credentials server-side and out of URLs, logs and client bundles.
- Scope every private read and write to its owner. Verify feature access on protected routes and database operations. Expose only the agreed public fields. Test direct queries as well as rendered pages.
- Enforce unique round numbers per tournament and unique game positions per round. Save the round and its games atomically. Preserve draft data on a conflict.
- Extend account deletion checks and cleanup for new records. Regenerate database types. Implement the shared data operations and map stored values to UI models.

## 3. Supply the game-specific controls

- Implement archetype search, selection and display. Add game details through optional controls inside the shared editor. Leave the shared screen free of table names.
- Implement a result function for ordered games and special outcomes. Support match-only records, editable results and return to automatic calculation. Keep game points, match outcome and tournament standings separate.
- Add all new UI strings to the supported local translation files following [AGENTS.md](../AGENTS.md). Keep card language independent of app language. Check small screens and long localized names.

## 4. Verify before rollout

| Scenario | Pass condition |
| --- | --- |
| Signed out, uninvited, invited with game hidden, invited with game enabled | Only the intended routes, links and data appear. Hiding a game preserves history. |
| New event through final round | Creation, notes, editing, filters, results, placement and deletion work on desktop and mobile. |
| One game, fixed two, first to two or three, drawn games, extra games | Each supported rule set yields the expected record. The shared UI imposes no three-game cap. |
| Byes, no-show, intentional draw, timeout, concession, correction | Saved outcomes match player intent without invented games. |
| Two tabs, slow network, retry after lost response, failed child insert | No duplicate or partial saves. A conflicting draft remains available for review. |
| Cache refresh, translation fallback, missing art | Identity survives and selection stays usable. |
| Owner, other account, public viewer | Private data never appears in raw responses, metadata, link previews or cached views. |
| Existing games | Login, refresh, home, admin, preferences, tournament flows and sharing stay unchanged. |

Start with internal accounts, expand to named testers and release by feature. To roll back, close access, stop any failing importer and preserve saved records for recovery.
