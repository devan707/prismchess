# Project architecture

- Story and embedded quest soundtracks claim `src/audio/focus.ts` ownership; shared chess music yields until release, preventing competing players during navigation.
- Restrict shared chess music to `src/audio/music-screen.ts` screens and discard its playback state between games and on hot updates; paused or obsolete players must not follow players into quests.
- Prepare new games as hidden `published_games.cover_draft` rows and publish through `publish_covered_game()` only after cover approval; this reuses owner-only reads and keeps unfinished games out of public discovery.
- Order the Home feed on the device with the pure `grow()` in `src/lib/home-feed.ts`, which only ever appends; placed cards must not move while someone scrolls, and what a visitor saw stays in their own browser.
