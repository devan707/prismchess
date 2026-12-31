# Music for the Dark Prism levels that shared Dungeon Raid's (Dec 29)
Devan, Dec 29, 3:58 PM: "I think we need new music. Too many of the levels have the same music". The Gate and The Escape: LIVE since Dec 29, 2026, 4:43 PM, on Devan's yes: main 07c0cd4b, music and sounds together. Way back: git revert -m 1 07c0cd4b, push, publish. Not heard on the live site or tried on a real phone. The Castle's three play only on its private test page.
- Who plays what, live: The Escape, The Gate and Dungeon Raid all play suspense-1 to -3; The Road has road-1 to -3. The Castle's test rooms had suspense too. The throne room and the roof have 13 of their own (quests/the-castle/source/castle.py), not live.
- New, eight loops (music/): castle-room-1 to -3, gate-1 (nothing moves), gate-2 (the dead get up), gate-3 (both lamps held), escape-1 (unseen), escape-2 (a guard is after you). Dungeon Raid keeps suspense.
- Listening page: see the thread. castle-room-1 to -3 also play in the three rooms on The Castle's test page.
- Made with source/rooms.py (orchestra from signature-music/tools, recordings CC0, needs scipy and the two sample libraries, paths in tune.py; run tune.py first). Cost nothing. Ludo has under 1 credit left (Dec 24).
- To put in the game: files to src/quests/frame/music/, `"the-gate": "gate"`, `"the-escape": "escape"` in TUNES (page.ts), which needs an escape-3 (never played: copy of 2), and `loops` in dungeons.js: gate [96, 96, 88.8889], escape [96, 106.6667, 106.6667]; castle [109.0909, 93.913, 113.6842]. Files carry .25 s extra at both ends.
- Checked by numbers only: in tune, no jump where a loop joins, tune above the rest, loudness like the old ones, each room starts its own piece. Nobody has listened.

**Dec 29, 4:13 and 4:20 PM: Devan's yes** ("Yes those will work", "Yes, put it live") for The Gate and The Escape. Branch new-music. The Escape has no third piece: page.ts keeps the second.

Dec 29, 4:56 PM, Devan: "The music's a little loud by default." Turned down from .3 (.34 in the third stage) to .18 (.2): on the Castle's test page, and for all four live levels on branch quieter-music 4a8adcb9 (from main 7cdbfb3d, LOUD in scenes.js, no database change, 88 quest tests pass, loudness read back in the game's real page). NOT live: goes live once he says the test page sounds right.
