# DSA Tracker

Track, solve, practise and revise DSA problems in one app. Next.js 16 + Supabase.

- Plan and architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Database: [supabase/migrations/](supabase/migrations/)

## Run it

1. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_init.sql`, then `0002_ai_settings.sql`.
2. In Supabase → Authentication → URL Configuration, add `http://localhost:3000/auth/callback` to the redirect URLs.
3. Copy `.env.example` to `.env.local` and fill it in.
4. Install and start:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, sign in with the magic link, add problems.

## Checks

```bash
npm test
```

Database self-check on a plain Postgres 16 (no Supabase needed):

```bash
psql -f supabase/tests/auth_stub.sql && psql -f supabase/migrations/0001_init.sql && psql -f supabase/migrations/0002_ai_settings.sql && psql -f supabase/tests/selfcheck.sql
```
