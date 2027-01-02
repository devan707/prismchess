# Project architecture

- Story and embedded quest soundtracks claim `src/audio/focus.ts` ownership; shared chess music yields until release, preventing competing players during navigation.
- Restrict shared chess music to `src/audio/music-screen.ts` screens and discard its playback state between games and on hot updates; paused or obsolete players must not follow players into quests.
- Prepare new games as hidden `published_games.cover_draft` rows and publish through `publish_covered_game()` only after cover approval; this reuses owner-only reads and keeps unfinished games out of public discovery.
- Order the Home feed on the device with the pure `grow()` in `src/lib/home-feed.ts`, which only ever appends; placed cards must not move while someone scrolls. Its `RHYTHM` decides which kind comes next and scores only pick within a kind, so learning can never push a kind out.
- Keep what one person saw and likes in their own browser; the server only gets per-card daily totals (`feed_stats`), so the feed learns from everyone without profiles of anyone.
- Let `inFeed()` in `src/lib/showcase.ts` alone decide which posts reach everyone's feed, so Home and Community can't disagree.
- Gather everything the owner acts on at `/admin` through the same server functions and cards as the separate admin pages; a second copy of a rule would let the two disagree. Staff-only summaries and approvals live in `desk_notes`, never on the player's own row, because players can read that row.
- Drawn opponent pictures reach `game_opponents` only through `shipGameOpponent`, which checks them first; a trigger drops them from direct writes, because everyone who plays the game sees them.
- Wrap every staff page in `AdminShell`; its `GROUPS` list is the only admin menu, so no page or tool can drop out of reach.
- Opponent practice runs on the player's device and syncs to their account through `mergeTraining()`; the server only takes and returns its price, because the games cost us nothing and players shouldn't lose a level on a new phone.
- Open both makers straight on the thing being made, with `PartTabs` listing every part of it; a new kind of setting goes under a part, never in a step before the editor, because people need to see what's possible first.
- Offer piece abilities as filled-in ideas in `src/components/pieces/maker/ideas.ts`; each is an ordinary sentence line, so the maker, the Wizard and the rules can't drift apart.
- Keep advanced paths and ordered extra actions in the shared chess rules, carry their move identities through online choices, and gate them out of packed computer search; old pieces must keep their turn semantics and exact saved rules.
- Let the database triggers on `announcements` own each announcement's forum thread and its timer: app code only writes the announcement row, so Home, Updates and planned posts can't disagree. Planned posts get one dated job each, never a job that keeps looking.
- Sort every thread into a topic with `sectionOf()` in `src/lib/forum-sections.ts` and its twin `forum_section()` in the database, and wrap forum pages in `ForumShell`, so the drawer, counts and lists always match.
