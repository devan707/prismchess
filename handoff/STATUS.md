# Where everything stands

Updated December 31, 2026, about 12:30 PM Pacific. Newer commits on `main` win over this page. The same page, with a little more, is in Devan's Notion: "START HERE: Prism Chess handoff". Things marked (guess) were worked out, not confirmed.

## Live now

`main` at `3d5ad99a` is published. The live page reports that commit. It includes the notifications list, NPC teaching, the new ability request buttons, and Blacksmith sorting of new ability requests.

Before that publish, both database files went on:

- `supabase/migrations/20261231130000_teach_npcs.sql`: `npc_voices`, `npc_rules`, and the `npc_replies` note and facts columns.
- `supabase/migrations/20261231210000_ability_request_sort.sql`: `list_same_as` and `close_started`.

Lovable warned that these schema changes were applied directly, and that its own migration list does not record them. The SQL files are already in `supabase/migrations`. Do not add a second copy. If a later Lovable migration fails because one of these objects already exists, that warning is the place to start.

The live notifications script includes "Show older". The signed-in bell, and the new ability buttons, were not opened in a signed-in session.

All three house characters are on duty. After the publish, the Blacksmith picked up one ability request whose piece could not be read, left that reply, and wrote one staff notice. The other pending requests are not waiting on a stuck sort: two are bug reports, which stay with a person, and three already have a staff note. The Purple Jester has two replies ready and not yet posted. The Gatekeeper has holds and notes, the latest note on December 31. No player names or messages were copied here.

Still open, and not part of this publish: quieter quest music (#8), and Jester notes (#9), which still needs to be combined with NPC teaching.

The rest of this page was written in the morning and is behind `main`.

Written December 31, 2026, about 9:30 AM Pacific.

## The game in short

A web game for making your own chess, at [prismchess.app](https://prismchess.app). Players invent pieces, build games out of them, play the computer or each other, and share what they make. It also has our own games, a forum with three house characters (the Purple Jester, the Blacksmith, the Gatekeeper), and Dark Prism, a story told in puzzle levels. Slogan: "Make your own chess."

TanStack Start, React 19, Vite 7, Tailwind 4, Supabase, Cloudflare Workers. Lovable hosts it and publishes `main`.

**The goal, in Devan's words:** the most popular chess variant site on the internet. Not him making games for players, but a place where they make their own and play each other's. "A chess app, but also like a social media app about chess." The makers "are the core of the game and they should be really good." Right now he wants more play between people. Next releases: finish Dark Prism and release it whole, then 1.3 with full 3D chess, other board shapes and players' own quests.

**Live now:** `main` at `ab858adb`, version 1.2.3, published December 31, about 9:20 AM. It has the talking box (#7), and before it a fix for accepting new terms on a phone that just woke up and for old notification sign-ups. Still open there: Devan taps Accept once more to see that it saves. Never accept terms on a real account to test.

## Finished, waiting to go live

**Claude has stopped publishing (December 31, 9:20 AM). Number 1, the talking box, is live. Go on with 2 and then 3, both approved by Devan.** Look at `main` first: what's merged there is done. One at a time, tested on the newest `main`. All of these branches merge into `ab858adb` without conflicts.

| Order | What | Branch | Devan's yes |
|---|---|---|---|
| 1 | Dark Prism's words stand in a box under the painting, with a small face of whoever speaks | [#7](https://github.com/devan707/prismchess/pull/7) `cursor/talking-box-b9ae` @ `125cd84e` | **Live** since December 31, 9:20 AM. Nobody has looked at it in the live game yet |
| 2 | When a player's picture is turned down, the note offers a drawing by the Wizard at the usual price | [#6](https://github.com/devan707/prismchess/pull/6) `cursor/wizard-offer-b9ae` @ `9c938ef4` | **Yes:** "Put it live" |
| 3 | Weekly chest, see below | `weekly-chest` @ `8892dd9d` | **Yes**, December 31, 9:11 AM: live, and its forum post |
| 4 | After a note from Devan, the Jester drops the old joke and brings three new ones to pick from | [#9](https://github.com/devan707/prismchess/pull/9) `cursor/jester-notes-b9ae` @ `36102951` | Asked December 30. Not answered yet |
| open | Devan edits how each house character talks and gives it lasting rules | [#10](https://github.com/devan707/prismchess/pull/10) `cursor/teach-npcs-b9ae` @ `7c7a676a` | Not asked yet |
| open | Quest music starts quieter | [#8](https://github.com/devan707/prismchess/pull/8) `cursor/quieter-music-b9ae` @ `85f370c6` | Not asked. He said "The music's a little loud by default" |

Publish Cursor's branches, not the older ones with the same names without `cursor/`. They hold all of that work plus fixes.

**Where they clash with each other** (none clashes with `main`):

- #9 and #10: `src/lib/npc-voice.ts`, `src/lib/npcs.server.ts`, `src/routes/_authenticated/admin.npcs.tsx`. The second one in needs a careful merge by hand. Keep both: three lines to pick from (#9), and the saved personality and rules (#10).
- `weekly-chest` with #9 or #10: a few lines in `src/lib/npc-voice.ts`, where the characters talk about chests and shards. Keep the chest's new facts.
- **#10's database file has a taken number.** `20261231130000_teach_npcs.sql` has the same number as `20261231130000_small_holes.sql`, which is already live. Give it a later one before anybody applies it. The weekly chest uses `20261231200000`.

### The weekly chest

It goes live after the Wizard offer. `weekly-chest-ready` @ `6c8b940a` already holds the chest, the talking box and the Wizard offer together, and its 1,365 tests pass.

- **What Devan asked, December 31:** chests "should fill all the way up", weekly, the buying page accurate at the new prices, paying refills the chest with the bonus on top, players told when it's full, and "we're not leaving any gaps or misinformation anywhere". All chests weekly: "keep them all weekly".
- **How it works:** wood holds 100, silver 150, gold 250, crystal 500. It's full again 7 days after the first spend from a full chest, so everybody has their own day. Everybody starts full. When the community chest is low, what's left is split equally.
- **State:** built, all tests pass, every price and line checked twice. Not tested: a notice on a real phone, a real payment.
- **To go live (he said yes to both the release and the post):** the database file `supabase/migrations/20261231200000_weekly_chest.sql` first, then the code. It can run before the code and can run twice. Two older updates in the forum still say chests fill every day, so the approved post below goes with it, word for word. Set `TOS_UPDATED` and `PRIVACY_UPDATED` in `src/lib/legal.ts` to the day it goes live, and leave `TOS_VERSION` alone.

> **Chests now fill up weekly**
>
> Your chest now fills all the way up once a week, instead of up to 50 a day. A wood chest holds 100, silver 150, gold 250 and crystal 500.
>
> Your week starts when you first use shards from a full chest. You get a notice when it's full again.
>
> Bonus shards stay until you use them. Everyone's chest is full today.

- `weekly-chest-pictures` is only for taking pictures. Never merge it.

## Publishing, step by step

1. New branch from the newest `main`, or bring the newest `main` into the finished one.
2. `python3 .github/tests/run.py YOUR-BRANCH`, with `--pictures` for changed screens and `--database` if there's a database file.
3. Devan's yes to that one thing.
4. Merge into `main` with `--no-ff` and push.
5. A database file goes onto the live database **before** the code that needs it is published. It's Lovable's database, so it goes through Lovable. The files in `supabase/migrations` don't rebuild the live database by themselves: a few parts were added by hand.
6. Wait until Lovable has the commit, publish there, and look at the live site signed in. Reload twice.
7. Way back: `git revert -m 1 MERGE-COMMIT`, push, publish. Leave database changes in place.

To try things by hand with made-up data: branch `handoff/local-test-setup`, folder `scripts/local-test`. Never merge it.

Never merged, on purpose: every branch whose name ends in `-copy`, `-kit`, `-pictures`, `-look` or `-trial`, and `terms-check`. They are test kits.

**Not tested by a person so far:** nearly everything on a real phone, an iPhone, an online game between two people with the new player bar, a password reset with a real email, a real weekly gift, the Wizard at the new prices, a notice on a real phone.

## Dark Prism, the biggest unfinished piece

Devan, December 30: go on and finish it. December 31: "we're going to be releasing the full dark prism game pretty soon anyway."

Live: the story map, the beginning, The Escape, The Road, the campfire, The Gate, Dungeon Raid. The map ends in fog with "The Castle, to be continued". The Road went live on December 29 with all three levels, and nothing is open on it.

Playable in this branch, not in the game: five more levels.

| Level | State |
|---|---|
| The Locked Hall | Easy, Medium, Hard. Devan on Medium: "you made it sufficiently hard" |
| The Courtyard | Easy, Medium, Hard. Medium: "also hard, but pretty fun". He hasn't tried Easy and Hard since they were tuned on December 30 |
| The Doorkeepers | Easy, Medium, Hard. He hasn't tried Easy and Hard since they were tuned |
| The Throne Room and The Roof | One page, four levels, up to "The End". He hasn't judged Medium yet |

**What's left, in order:** see [`dark-prism/README.md`](dark-prism/README.md), which also says how to play them and how to build them into the game.

## Other unfinished pieces

| Piece | State | Where |
|---|---|---|
| Dark Prism in the big spot on Home | Decided, not built. "Wait until Jan 1", so raise it then. A painted card with one button (Begin the story, or Continue), and the Christmas game moves down to Made by players. The Christmas present ends January 1 (`src/lib/badges.ts`) | `src/routes/index.tsx` |
| Dungeon Raid's danger warnings, and the other differences between the live levels | Not started. The list is in `dark-prism/rules-to-match.md` | `src/quests` |
| The Jester's humor | His picked jokes and the rules from them still have to go into the Jester's personality. Next: ten new lines on real posts for Devan to judge. A complaint about the game gets no joke, the Blacksmith answers | [`npcs/`](npcs), `src/lib/npc-voice.ts` |
| Full 3D chess, for 1.3 | Works on `classic-3d` @ `ec8a6df2`, but that branch is old and clashes with `main`. Carry its missing parts over to today's `src/board3d`. A 3D beta for one game is live | [`next-1.3/`](next-1.3) |
| Set maker and piece editor, "chess sets by chat" | Drawn, 12 screens. Not built. Next in line after 1.2.3 | [`next-1.3/set-maker`](next-1.3/set-maker) |
| "Describe a game" builder | Drawn, 16 screens. The live Wizard already does much of it | [`next-1.3/describe-a-game-builder`](next-1.3/describe-a-game-builder) |
| Other board shapes | Pictures only. He likes the checkered glass cube best (guess, from the order he changed it in) | [`next-1.3/board-shapes`](next-1.3/board-shapes) |
| Our pieces' powers for players | Live. Left for later: a piece that gets up again. Known gap: pieces with the newer shots can't pick a shot animation in the maker | [`features/our-pieces-powers`](features/our-pieces-powers) |
| The Wizard's picture style | Suggested: a style that matches our marble pieces as the default. Devan hasn't picked | `src/lib/drawing-looks.ts` |
| Rewards for makers and for forum replies | He wants the second: "let's reward forum post replies". Suggested: 10 shards for the first answer, three a day. Not agreed | |
| The game's AI on Devan's own account | Ready on `own-ai` @ `5ebbecf4`, "Not yet". Now clashes with `main` in `src/lib/wizard-ask.server.ts` | branch |
| Moving off Lovable | A direction, "Not yet". Nothing created. Don't raise it unless he does. Never connect an own database inside Lovable: that deletes the one that's there first | |
| 30 days to bring back a deleted piece or game | Promised to players for 1.3, not built | |
| Being found on Google | Search Console isn't set up | |

Small things nobody has taken: a spoken label that reads "more Tap for" (`src/components/chess/PieceTip.tsx`), "Reset AI memory" should say computer (`src/components/chess/PostGameAnalysis.tsx`), `KNOWN_ISSUES.md` still says there is no test runner.

## Waiting for Devan

1. The Jester's new jokes after a note (#9): live?
2. Teaching the house characters (#10), with its database change: live?
3. Quieter quest music (#8): live?
4. Play The Throne Room and The Roof on Medium.
5. The Wizard's picture style.
6. How makers and forum replies are rewarded.
7. Small rules of chess with special pieces: when it's a draw, and one case of the King's Hand and check.
