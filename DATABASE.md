# Database

Supabase Postgres. Schema is managed by timestamped SQL migrations in
`supabase/migrations/` (~36 files as of writing). Never edit a past
migration — add a new one.

---

## Tables (public schema)

Grouped by domain. Column counts are approximate; see latest migrations for the source of truth.

### Identity & roles

- `profiles` — one row per `auth.users` id (FK indirect, populated by the
  `handle_new_user` trigger). Holds `username`, `display_name`, avatar,
  `is_founder`, `suspended_until`.
- `user_roles` — `(user_id, role)` pairs against `app_role` enum
  (`admin`, `moderator`, `user`). Roles are **never** stored on `profiles`.
- `app_role` enum + `has_role(uid, role)` SECURITY DEFINER function — the
  canonical role check used in every admin policy.

### Variants & pieces

- `custom_pieces` — user-defined pieces. Includes image references to the
  `piece-images` storage bucket, like count, AI movement summary.
- `piece_likes`, `piece_ability_requests` — engagement / requests.
- `published_games` — shareable variant designs. Has `design_json`,
  comment count, like count, slug.
  New rows have `cover_required` and `cover_draft`: they stay `is_hidden` until
  `publish_covered_game()` verifies ownership and an approved cover. Existing games
  are grandfathered. `first_cover_at` survives removal so replacements are not first covers.
- `first_cover_drawings` — server-only, one complimentary drawing per game during
  January 1–14, 2027. `claim_first_cover()` locks the game before claiming; failed
  or lost drawings can release the claim. First-cover upload checks are also free.
- Showcase (`forum_topics.category = 'showcase'`): `stage`, `outside_url`, `missing_rule`,
  `test_question` and more, all checked by `check_showcase()`. `published_games.original_url`
  is where a game was first made. Both links go through `outside_link()`.
- `game_opponents` — the trained computer opponent that ships with a game.
  One row per game. Readable with the game, writable only by its author.
- `game_likes`, `game_comments`, `variant_plays`, `variant_stats` (view) —
  engagement.

### Play

- `solo_games` — completed solo games (design snapshot, moves[], result,
  human color, difficulty). Used for the history detail replay page.
- `matches` — multiplayer challenges/games. Lifecycle: `open` → `active`
  → `finished` / `aborted`. Has host/guest, design, results, timing.
- `match_moves` — per-move log for live games + replays.
- `match_events`, `match_chat_messages` — auxiliary streams.

### Social

- `friendships` — undirected pairs `(user_a, user_b)` with `LEAST/GREATEST`
  canonicalization; status `pending`/`accepted`.
- `blocks` — directed `(blocker_id, blocked_id)`.
- `dm_threads`, `dm_messages` — 1:1 DMs. Threads use canonical `(user_a, user_b)`.
- `notifications`, `push_subscriptions` — in-app + web push.

### Player pages

- `player_page(username)` — everything `/u/$username` shows, for signed-in players only.
  Leaves out the name until the player has chosen one, private and hidden creations, and
  the stats while `profiles.show_stats` is off.
- `profile_favorites` — up to three pinned pieces or games, set through `set_profile_favorites()`.

### Badges

- `badges` — the ones that exist, which gift they belong to and when it can be claimed. Closed to players.
  Names and pictures are in `src/lib/badges.ts`, under the same ids.
- `player_badges` — who has which badge, and since when. Signed-in players can read it. The only way in is
  `claim_badge()`: for the caller, one badge from each gift, for good. Someone without a finished account can't.
  A badge with no gift can only be given by staff, with the service role.
  `featured` marks the one badge a player shows first beside their name, at most one each. Players set it through
  `feature_badge(badge)`: only their own badges, not for guests, and null clears it. They can't update the table
  themselves. When a badge is taken away its row goes, and the pick with it.

### Quests

- `quest_saves` — the level somebody is in the middle of, one row per quest, as its page keeps it on the device.
  Written only through `keep_quest_save()`. Which copy goes on, the device's or the account's, is decided in `src/quests/saves.ts`.
- `quest_records` — tries, wins, fewest turns and best time per level. Written only through `add_quest_record()`, which adds
  to what's there, so devices add up. The numbers come from the player's device and prove nothing; chests don't depend on them.
  `sure_turns` and `sure_ms` are the exception: `keep_best()` writes them once `src/quests/give-chest.server.ts` has played
  the win over, and they're what the leaderboard compares.
  Both: only the owner reads them, guests keep theirs on the device, and they go with the account.

### Shards

- `community_chest` — one row. `community_shards()` fills it up to 10,000 on the first look in a new month, by California time
  (`filled_for` is that month's first day). Players' gifts stay on top. `chests`, one per player, fill up from it 7 days after
  a full one is first used. When it's low, `part_when_low()` splits it evenly until `next_fill()`. Server only.

### Leaderboards

- `leaders()` and `quest_best()` rank players, `on_boards()` says who may be there: no guests, NPCs, staff, suspended
  players or anyone who hides their stats. When a board or a count shows itself is `SHOWS_AT` in `src/lib/leaders.ts`.
- `here_now` — who has a page open, as an account id or a visitor's one-way mark. Only counted, by `player_counts()`, and
  deleted after an hour. Server only.

### Home

- `your_games_off` — what a player took off "Your games", as keys such as `recent:builtin:…` or `game:…` (`src/lib/your-games.ts`).
  Only the owner reads and writes it. Guests keep theirs on the device.

### Support & email

- `support_messages` — sent from the form on `/help`, with or without an account. Admins only.
  Without an account, the sender's device gets a random key and only its hash is stored in
  `reply_key_hash`. The key opens the answer until `reply_until`: 90 days from the message, and at
  least 30 from the answer. `forum_topic_id` is set when the sender also posted it in the forum. The Gatekeeper asks for
  that after sending (`forum-ask.server.ts`), never about an account or copied work, and it goes in the Help section.
  Whether one waits for the staff isn't stored: `support-inbox.ts` reads it from who wrote last.
- `support_answers` — what staff wrote back. `via` is `account` (a private message and a bell notice)
  or `device` (shown on the device it was sent from; `seen_at` is when it was opened there). Admins only;
  devices read theirs through `readSupportAnswers()`, which checks the key.
- `email_subscribers` — people without an account who asked for updates. They count once
  `confirmed_at` is set and `unsubscribed_at` is not. Players with an account keep their choices on `profiles`.
  `profiles.email_choice_at` is when they answered; while it's empty, `AccountPrompts` asks once.
- `creation_plays`, `play_notice_log` — how often others played a public piece or game,
  and when its maker was last told. Handed out by `claim_play_notices()`.
- `rate_limits` + `take_rate_limit()` — limits for forms that work without signing in.

### Forum & announcements

- `forum_topics`, `forum_replies`, `forum_likes` — community forum.
  Any signed-in player can start topics and reply. The `check_forum_post` trigger keeps the staff
  fields (pinned, featured, section) out of players' hands, except that they may start a topic in
  the `dark-prism` section, and limits them to 5 topics a day and
  10 replies in 10 minutes. `edited_at` is set when the text changes. `topic_suggestions` is no
  longer used.
  Anyone can read the forum, but the tables stay closed to visitors. They get
  `public_forum_topics` and `public_forum_topic`, which leave out who a player is beyond the
  name they chose, any private piece, email addresses and every post with an open report.
  The `forum_needs_setup` trigger makes a player pick a name before the first post.
- `topic_suggestions` — user-submitted topic suggestions.
- `announcements`, `announcement_reads` — admin announcements + welcome modal state.
  An inactive one is a draft. Publishing one with `to_forum` opens a topic in the forum's
  Updates section (`forum_topics.category = 'updates'`, with `update_kind` and `pictures`).
- `latest_update()` — the newest "What's new" post for the home page, signed out or not.

### NPCs

- `npc_voices` — how an NPC talks, once the owner changed it on `/admin/npcs`. No row means the built-in text in
  `src/lib/npc-voices.ts`. `npc_rules` — its standing rules, on or off, at most 20 on at a time (`npc_rules_most`).
  Both are closed to everybody but the server, which checks for an admin. When they can't be read, the NPCs go by
  the built-in text.
- What the staff said about a line stays in `npc_replies.why`; earlier draft feedback in `note` still feeds the lessons.
  `npc_replies.facts` is what the line was written from, once that column is there. Trying again and trying out share
  the owner's own limit of 60 taps a day, separate from the NPCs' automatic work; every new choice passes the fixed checker.

### Admin

- `admin_audit_log` — append-only via `log_admin_action(...)`.
- `reports` — user reports against content/users.

### AI

- `ai_playbook_stats` — per-variant move statistics fed to the engine's
  playbook snapshot.
- `ai_training_games` — captured games used to grow the playbook.

### Ratings

- `ratings` — Elo-like ratings per user / variant.

---

## RLS

- **Enabled on every public-schema table.**
- Default pattern: SELECT scoped to `auth.uid()` or `is_match_participant`,
  INSERT/UPDATE/DELETE scoped to owner.
- Public-readable tables (`published_games`, `custom_pieces` listings,
  `announcements`) have narrow `TO anon` SELECT policies on safe columns.
- Admin/moderator actions use `has_role(auth.uid(), 'admin')` etc. in
  policies and in SECURITY DEFINER functions (`admin_list_users`,
  `log_admin_action`).

- **Guests** (playing by link without an account) also carry the `authenticated` role. A new table's
  policies must say what they reach: add a restrictive "Accounts only" policy on the `is_anonymous`
  claim unless guests need it. They read public games, their own games and notices, and the name, level
  and badges of who they play (`my_opponents()`). The forum's tables and the lobby are closed to them.
- Likes, `variant_plays` and `ratings` are readable by their owner only. Totals come from the counters
  and `variant_play_stats`, read on the server.

- **Popular** is ranked by `popular_games()` and `popular_pieces()`, for the server only. The minimum and the points are there and nowhere else.
- **Talking with an NPC**: an admin's private conversation with one (`dm_threads`, `dm_messages`) is a working chat
  (`src/lib/npc-chat.server.ts`). `npc_chat_cards` ties a message to the draft it's about or the rule that came of it. What
  an admin had written is an `npc_replies` row with `asked_by`, and goes out only from `decideNpc`.

**Important RLS helpers (all SECURITY DEFINER):**
- `has_role(uid, role)` — role check. False while that account is suspended.
- These and the social gates below answer a signed-in player only about themselves. A function that needs to know
  whether somebody else is staff asks `works_here(uid)`, which only other database functions can call.
- `is_match_participant(match_id, uid)` — gate for `match_*` rows.
- `has_accepted_terms()` — true for guests and for accounts that accepted the
  terms. The "Terms come first" policies use it on everything a player can add.
- `staff_wrote_to_me(thread_id)` — lets a player answer a message from staff.
- `are_friends(a, b)`, `is_blocked_either(a, b)`, `share_active_match(a, b)`
  — social gates used by DM / friend-request policies.

**Triggers:**
- `handle_new_user()` (on `auth.users` insert) — creates profile,
  generates a unique username, opens a welcome DM from the founder.
- `bump_*` family — keep denormalized counters in sync
  (`forum_topics.reply_count`, `published_games.comment_count`, like
  counts on topics/replies/pieces/games).
- `keep_terms_honest()` — only current terms can be accepted, and setup needs a name, an age and the terms.
  `terms_now()` holds the oldest versions that still count: change it together with `src/lib/legal.ts`.
- `keep_edit_time()`, `said_now()`, `read_now()`, `one_play()`, `played_first()` — times, plays and ratings that
  players can't make up.
- `not_checked_yet()` — a solo game counts for points and badges once `src/lib/solo-check.server.ts` has played
  its moves again (`solo_games.checked`).
- `bump_dm_thread()` — updates `dm_threads.last_message_at`.
- `set_updated_at()` — generic `updated_at` maintainer.

---

## GRANT discipline

Every new `public.<table>` migration must include explicit GRANTs in the
same file:

```sql
CREATE TABLE public.foo (...);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.foo TO authenticated;
GRANT ALL ON public.foo TO service_role;
-- GRANT SELECT ON public.foo TO anon;  -- only if a TO anon policy exists
ALTER TABLE public.foo ENABLE ROW LEVEL SECURITY;
CREATE POLICY ... ;
```

PostgREST will return permission errors without these even when RLS would
allow the read.

---

## Migrations

- 36+ files in `supabase/migrations/`, timestamped `YYYYMMDDhhmmss_<uuid>.sql`.
- The Lovable migration tool writes new files here automatically. When
  authoring locally, follow the same naming so Lovable's tracker stays in
  sync.
- `supabase/config.toml` is auto-managed — only contains `project_id`.
- Never `ALTER DATABASE postgres ...` (rejected by the platform).

---

## Storage buckets

- `piece-images` (private) — uploads from the piece builder. Served via
  `src/routes/api/public/piece-img/$.ts` proxy after auth/permission check.
- `avatars` (private) — profile avatars.

---

## Edge functions

None. App-internal server logic uses `createServerFn` (TanStack Start
server functions), not Supabase Edge Functions. The only public HTTP
endpoints owned by this app are TanStack server routes under
`src/routes/api/public/*`.
