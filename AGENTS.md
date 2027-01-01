# Project architecture

- Story and embedded quest soundtracks claim `src/audio/focus.ts` ownership; shared chess music yields until release, preventing competing players during navigation.
- Restrict shared chess music to `src/audio/music-screen.ts` screens and discard its playback state between games and on hot updates; paused or obsolete players must not follow players into quests.
- Prepare new games as hidden `published_games.cover_draft` rows and publish through `publish_covered_game()` only after cover approval; this reuses owner-only reads and keeps unfinished games out of public discovery.
- Order the Home feed on the device with the pure `grow()` in `src/lib/home-feed.ts`, which only ever appends; placed cards must not move while someone scrolls. Its `RHYTHM` decides which kind comes next and scores only pick within a kind, so learning can never push a kind out.
- Keep what one person saw and likes in their own browser; the server only gets per-card daily totals (`feed_stats`), so the feed learns from everyone without profiles of anyone.
- Let `inFeed()` in `src/lib/showcase.ts` alone decide which posts reach everyone's feed, so Home and Community can't disagree.
