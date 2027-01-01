# Training Court Architecture

This document describes the architecture and key patterns used in Training Court.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth (cookie-based SSR)
- **State Management**: Recoil + SWR
- **UI**: Radix UI + Tailwind CSS
- **Deployment**: Vercel

## Directory Structure

```
├── app/                    # Next.js App Router pages
│   ├── home/              # Main authenticated dashboard
│   ├── login/             # Authentication
│   ├── ptcg/              # Pokemon TCG routes
│   ├── pocket/            # Pokemon Pocket routes
│   ├── api/               # API route handlers
│   └── recoil/            # Recoil state management
├── components/            # React components
│   ├── battle-logs/       # Battle log components
│   ├── tournaments/       # Tournament components
│   ├── pocket/            # Pokemon Pocket components
│   ├── ui/                # Shadcn/Radix UI primitives
│   └── preferences/       # User preferences
├── hooks/                 # Custom React hooks (SWR-based)
│   ├── logs/              # Battle log hooks
│   ├── tournaments/       # Tournament hooks
│   ├── pocket/            # Pocket game hooks
│   └── user-data/         # User data hooks
├── lib/                   # Utilities and helpers
│   ├── server/            # Server-only utilities
│   └── game-preferences.ts
├── utils/
│   └── supabase/          # Supabase client setup
└── database.types.ts      # Auto-generated DB types
```

## Home and game data

Start with the [web authentication, game data and translation guide](WEB_AUTH.md) for the request sequence, source links, failure modes and test plan.

Home is a client component. It waits for session restoration and game preferences, then mounts the enabled games' previews. SWR loads the lists in the browser. Log and tournament detail routes can supply server data to client components. Check the route before choosing a fetching pattern.

## State Management

### Recoil (Global Client State)

Used for state that needs to be shared across components:

```typescript
// app/recoil/atoms/battle-logs.ts
export const battleLogsAtom = atom<BattleLog[]>({
  key: 'battleLogs',
  default: [],
});
```

### SWR (Server State Cache)

Used for caching server data with automatic revalidation:

- Cache key format: `['resource', userId, ...params]`
- Historical reads disable focus and reconnect revalidation in `lib/swr-options.ts`
- Manual invalidation via `mutate()`

## Authentication Flow

Middleware refreshes cookies on selected routes. The root client provider restores identity and loads the profile. Route guards decide what to render while server checks and database policies enforce access. See [the session lifecycle](WEB_AUTH.md#request-and-session-lifecycle).

## Database Schema (Key Tables)

- `user data` - User profiles and preferences
- `logs` - PTCG battle logs
- `tournaments` - PTCG tournaments
- `tournament rounds` - Tournament round results
- `pocket_games` - Pokemon Pocket matches
- `pocket_tournaments` - Pocket tournaments
- `pocket_tournament_rounds` - Pocket tournament rounds

## Adding New Features

### Adding a Home widget

1. Confirm which enabled game and profile fields the widget needs.
2. Scope private reads and cache keys to the current user. Keep loading, failed and empty states distinct.
3. Mount the preview in `app/home/page.tsx` and test with both games enabled, each game alone and neither.
4. Update the [game data map](WEB_AUTH.md#from-identity-to-a-players-games) if the loading sequence changes.
