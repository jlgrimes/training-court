# Multi-TCG architecture

Design for review • 17 December 2026

TrainingCourt should let a player switch games without relearning how to record an event. Riftbound tournaments are the first implementation of this design. Pokémon TCG and Pocket keep their existing tables, routes and behavior during the beta.

[Adding a new game](ADDING_A_NEW_GAME.md) · [Riftbound rollout](RIFTBOUND_IMPLEMENTATION.md)

## What Pokémon does today

This baseline describes the application on main. It does not audit the live database.

| Concern | Current Pokémon TCG implementation | Proposed approach for Riftbound |
| --- | --- | --- |
| Catalog | [Server cache](../lib/server/ptcg-card-catalog.ts) reads Dillonzer JSON with a 30-minute refresh interval. [CardCorpus](../lib/server/localized-card-art.ts) maps translated artwork to English printings. | Synchronize permitted official data once per version and locale. Preserve the last valid catalog. |
| Archetype | [Selector](../components/archetype/AddArchetype/AddArchetype.tsx) joins up to two sprite keys with a comma. Tournament and round rows call this field `deck`. Logs use `archetype` and `opp_archetype`. | Reference a stable Legend identity. One archetype can have multiple illustrations or languages. |
| Decklist | [Deck builder](../components/ptcg/deckbuilder/DeckbuilderClient.tsx) saves an array of entries as JSON in `decklists.cards`, with a game, owner and content hash. Tournaments and logs can link via `decklist_id`. | No deck builder dependency for tournament entry. Assess reuse of the existing game-aware decklists table in the deck builder phase. |
| Round | [Database types](../database.types.ts) describe a round with parallel arrays for results and turn orders. | One row per game keeps its outcome, turn order, two battlefields and optional scores together. |

An **archetype** identifies a strategy. A **deck** is a particular combination of cards. A **decklist** records that combination. Use precise names in interfaces and new columns. In the UI, use familiar language such as “Your Legend” or “Deck” when clearer. Put Pokémon naming cleanup on the backlog and map legacy fields at the data boundary.

## Where the complexity pays off

- **Identity.** Two prints of one Legend resolve to one archetype. Different functional Legends featuring the same character remain distinct. Changing artwork or correcting a translation leaves past events linked to the same card.
- **Game history.** An edit to game two can change its battlefield without moving game three’s turn order. Constraints can reject duplicate game numbers. A match-only result needs zero game rows.
- **Availability.** A failed synchronization need not prevent round entry. Existing Pokémon caching already reduces network traffic. Persistent storage adds resilience across server restarts and a way to inspect catalog changes.
- **Costs.** More joins, transactional writes, synchronization and policies per game increase maintenance. This design targets data integrity and extensibility. Measure speed separately. Batch reads per tournament and load only the card types needed by a selector.

## Shared components and game responsibilities

Extend [TournamentGameConfig](../components/tournaments/utils/tournament-game-config.ts) incrementally. Each game registers a stable ID, route, dated categories, formats, match rules, artwork, optional fields and data operations. Prefer new features across all games by default. Document exceptions.

| Shared responsibility | Supplied by each game |
| --- | --- |
| Home previews, tournament lists, filters, create/edit forms, detail layout and placement | Category labels, formats, set suggestions, optional tournament fields |
| ArchetypeSelector, ArchetypeSearch, ArchetypeDisplay | Searchable identities, artwork and selection limits |
| Round list, add/edit modal, result controls, record display | Game details, validation, outcome calculation and supported special outcomes |
| Notes, deletion, sharing, loading and retry states | Typed data operations and authorized public projections |
| Card search, images and localization | Source mapping, printing identity and game-specific attributes |

Keep table names and generated Supabase row types inside each game's data layer. Return common tournament, round and game models. Each game implements list, detail, create, update, save round with games, notes, delete and share operations. Key caches by game, user or public scope, and record ID. Never reuse an owner's response on a public page.

The shared editor supports 1v1. Leave a separate editor choice for teams, pods and simultaneous matches. Keep Pokémon sprites, hats, Statler integration and battle log parsing in Pokémon code. Move existing screens onto shared components one at a time, after regression tests establish parity.
