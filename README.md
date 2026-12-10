# DSA Tracker

Track, solve, practise and revise DSA problems in one app. Next.js + Supabase.

- Plan and architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Database schema: [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql)

Schema self-check on a plain Postgres 16 (no Supabase needed):

```bash
psql -f supabase/tests/auth_stub.sql && psql -f supabase/migrations/0001_init.sql && psql -f supabase/tests/selfcheck.sql
```
