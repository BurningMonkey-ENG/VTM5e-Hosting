# 1. Supabase for accounts, data and live rolls

2026-12-24

**Decision:** Supabase on the free plan, in Frankfurt, connected through Vercel.

**Why:** login, per-player access rules and live updates work together there. Neon was the other choice. It wakes by itself after a pause, but its live updates were in beta and did not support row-level security.

**Cost:** Supabase pauses a free project after about a week of low use. `/api/keep-alive` queries the database three times a day to prevent that. This is not guaranteed. A paused project is resumed from the Supabase dashboard.

**Leaving later:** the data is plain Postgres. Code that knows about Supabase stays in `src/db`, `src/proxy.ts` and `supabase/`. A move would replace login, live updates and `auth.uid()` in the access rules.
