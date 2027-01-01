# Project architecture

- Story and embedded quest soundtracks claim `src/audio/focus.ts` ownership; shared chess music yields until release, preventing competing players during navigation.
- Restrict shared chess music to `src/audio/music-screen.ts` screens and discard its playback state between games and on hot updates; paused or obsolete players must not follow players into quests.