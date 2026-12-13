# DSA Tracker

Track, solve, practise and revise DSA problems in one app. Next.js 16 + Supabase.

- Plan and architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Database: [supabase/migrations/](supabase/migrations/)

## Run it

1. Create a Supabase project. In the SQL editor, run the files in `supabase/migrations/` in order (`0001` … `0005`).
2. In Supabase → Authentication → URL Configuration, add `http://localhost:3000/auth/callback` to the redirect URLs.
3. Get a Judge0 code runner. The quickest is the Judge0 CE API on RapidAPI (free tier): set `JUDGE0_URL=https://judge0-ce.p.rapidapi.com` and `JUDGE0_KEY` to your RapidAPI key. To self-host, use Judge0's docker-compose release; it may need cgroup v1 on the host.
4. Copy `.env.example` to `.env.local` and fill it in.
5. Install and start:

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, sign in with the magic link, add problems.

Daily caps on what the app pays for (AI requests on the app's key, Judge0 runs) are in `src/lib/usage.ts`. AI calls on a user's own key aren't counted. "Today" for due reviews uses the timezone saved from your browser.

## Checks

```bash
npm test
```

Database self-check on a plain Postgres 16 (no Supabase needed):

```bash
psql -f supabase/tests/auth_stub.sql && psql -f supabase/migrations/0001_init.sql && psql -f supabase/migrations/0002_ai_settings.sql && psql -f supabase/migrations/0003_test_case_order.sql && psql -f supabase/migrations/0004_practice.sql && psql -f supabase/migrations/0005_usage_and_timezone.sql && psql -f supabase/tests/selfcheck.sql
```
