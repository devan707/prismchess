# Local test setup (handoff, Dec 31 2026)

Lets you run Prism Chess against a local database with fake email, AI and storage,
so features can be tried without touching the live game. Test data is made up.

- `build.sh`: builds a `prism` database on Postgres port 5499 (socket in /tmp) from
  `boot.sql`, `supabase/migrations`, and `live_*.sql` (schema, functions and triggers
  read from the live database on Dec 29-30; no rows). Start Postgres first.
- `seed.sql`, `seed.ts`: test players and games. `t.sql`: database checks.
- `pgrst.conf`: PostgREST on 127.0.0.1:3333 (download PostgREST yourself).
  Its JWT secret is a local-only dummy.
- `real.mjs`: preload for the dev server. Real server code, local database,
  emails and storage written to /tmp. `fake.mjs`: fakes the database too.
- `browser/`: Playwright scripts at phone size against the dev server on port 5199.
  `tags.mjs` signs in a fake local player. Needs Chrome and `playwright-core`.
- `check.ts`: runs the daily health check. `badge*.py`: how the notification icon was drawn.

These are working scripts, not a polished tool. Some expect files under /tmp.
Run the browser scripts from inside `browser/`. `build.sh` ends with two
trigger errors (`start_report`, `hide_after_reports`) and still builds 66 tables.

## Where the game stands

Live: main at 70b8848b (Dec 30). Releases go GitHub main, then publish in Lovable.
Ask Devan before anything that spends Lovable credits. Decisions are on the Notion
project page; read it first.

## Open items

- `teach-npcs` branch is finished but not live. It needs its migration
  (`20261231130000_teach_npcs.sql`) and Devan's go. It overlaps with the NPC
  feedback already on main (`src/lib/npc-voice.ts`), so compare before merging.
  Its migration has the same timestamp prefix as `20261231130000_small_holes.sql`.
- First update email from hello@ needs a mailing address in it.
- Google Search Console is not set up yet.
- Not tested for real: password reset, weekly gifts paid with real money, play on an iPhone.
