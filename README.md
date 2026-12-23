# Training Court

A battle log and tournament tracking application for Pokemon TCG and Pokemon Pocket players.

## Features

- **Battle Log Tracking**: Record and analyze your Pokemon TCG Live matches
- **Tournament Management**: Track tournament results, rounds, and placements
- **Pokemon Pocket Support**: Log Pokemon Pocket matches and tournaments
- **Statistics & Analytics**: View win rates, matchup data, and performance trends
- **Dark Mode**: Full dark mode support
- **Mobile Responsive**: Works on all devices

## Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org) (App Router)
- **Database**: [Supabase](https://supabase.com) (PostgreSQL)
- **Authentication**: Supabase Auth with SSR cookies
- **UI**: [Radix UI](https://radix-ui.com) + [Tailwind CSS](https://tailwindcss.com)
- **State Management**: [Recoil](https://recoiljs.org) + [SWR](https://swr.vercel.app)
- **Deployment**: [Vercel](https://vercel.com)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Supabase project

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/jlgrimes/training-court.git
   cd training-court
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.local.example .env.local
   ```

   Update `.env.local` with your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000)

### Test Password Reset Locally

Password recovery uses a confirmation page at `/auth/confirm`. Opening the email link does not redeem the one-time token; that happens only when you click Continue, so inbox scanners and link previews cannot use the link up before you do. To exercise the flow while running the app locally:

1. Keep `.env.local` pointed at the Supabase project you want to test, and set:
   ```bash
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
2. In that Supabase project's Auth URL configuration, allow `http://localhost:3000/auth/callback`.
3. Start the app with `npm run dev`, request a reset from `/forgot-password`, and open the delivered email.
4. On the confirmation page, click Continue, then enter and confirm a new password. The app signs out the recovery session and returns to login so the new password can be verified immediately.

For cross-device reset links, set the Supabase recovery email template link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`. For production, set `NEXT_PUBLIC_SITE_URL=https://www.trainingcourt.app` and configure that same origin as the Supabase site URL. The apex host 308-redirects to www; auth completions stay on the host that handled the request so the recovery session cookie is not dropped.

### Feedback email migration

Before deploying the feedback email changes, run
[`supabase/migrations/20260928000000_feedback_email.sql`](supabase/migrations/20260928000000_feedback_email.sql)
in the Supabase SQL editor (or through your migration process). It adds the saved
email column, backfills existing feedback from active accounts, and installs
triggers to capture emails on submission and clear them on account deletion.

Feedback keeps the email used at submission time even if the account email later
changes. The admin page reads it with the feedback query; it no longer uses the
Supabase Auth admin API or requires a service role key to look up submitters.

### Statler deck code migration

Before deploying the Statler deck code feature, run
[`supabase/migrations/20261203000000_tournaments_statler_code.sql`](supabase/migrations/20261203000000_tournaments_statler_code.sql)
in the Supabase SQL editor (or through your migration process). It adds a nullable
`statler_code` column to `tournaments`. The app only saves a code after
`https://statler.gg/api/v1/lists/{code}` confirmed it, and clears it when the deck picks are changed by hand.
Ordinary deck saves do not touch the column, so they keep working if the migration is late.

### Statler tournament suggestions migration

Before deploying the Statler tournament suggestions (the outlined "Add" cards above
New Tournament), run
[`supabase/migrations/20261204000000_tournaments_statler_tournament_id.sql`](supabase/migrations/20261204000000_tournaments_statler_tournament_id.sql)
in the Supabase SQL editor (or through your migration process). It adds a nullable
`statler_tournament_id bigint` column to `tournaments` plus a partial unique index on
`(user, statler_tournament_id)` (null ids are exempt, and different users can share an id).
The suggestions come from `https://statler.gg/api/v1/tournaments`; if that API or the
column is unavailable, the cards simply don't render and the New Tournament flow is unaffected.

## Project Structure

```
├── app/                    # Next.js App Router pages
│   ├── home/              # Main dashboard
│   ├── ptcg/              # Pokemon TCG routes
│   ├── pocket/            # Pokemon Pocket routes
│   └── api/               # API routes
├── components/            # React components
├── hooks/                 # Custom React hooks
├── lib/                   # Utilities
│   └── server/            # Server-side utilities
├── packages/core/         # Logic shared by the website and the mobile app
├── mobile/                # iOS and Android app (Expo)
├── updates-server/        # Serves over-the-air app updates
└── docs/                  # Documentation
```

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed architecture documentation.

### Key Patterns

- **Server-Side Data Fetching**: The home page fetches all data server-side for instant loading
- **Parallel Queries**: Multiple database queries run in parallel for performance
- **Hybrid Client/Server**: Components can receive server-fetched data while supporting client-side updates

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run test     # Run tests
```

## Branches

The website, the mobile app and their shared code live in this one repo and ship from `main`. Open pull requests against `main`: both apps' tests run on each one, and Vercel adds a preview of the website. Merging deploys the website. App updates are published separately, see [mobile/RELEASING.md](mobile/RELEASING.md).

Previews use the production Supabase database, so test data is real and any migration you apply affects production.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the MIT License.
