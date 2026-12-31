# Dark Prism story map (drawn Dec 26, 2026, about 7:05 PM). Drawings only, nothing built, repo untouched.
Devan's words: "story progression map"; "make it modular, because we don't have the entire Arc of the story mapped out yet"; levels two and three outdoors. Everything else is a suggestion, not agreed.
- 1-new-player, 2-after-the-escape, 3-both-won: phone width (412), three states.
- The list: quests in order (id, picture, name, optional column) and `{ open: true }` where the story is still open (fog). source/layout.mjs turns the list into places, path squares and height, with no drawing in it. Tried with four quests (made-up repeats, not kept): the map grows and scrolls.
- The country is a chessboard 8 squares wide that repeats every 16 rows (parts/land.png). A quest's picture is one transparent model seen by the same flat camera (stops.py: 3.6 to 4.2 squares wide).
- Path: a king's walk, lit from every won quest to the next. Next quest glows, one button plays it. All quests open at any time, no locks.
- The prism on top fills with light by quests won; while the story is open it never fills up (won / (quests + 1)).
- "Won on Medium" = highest level won, from badges <quest>-<level> plus wins waiting on the device (levelsWon, waitingWins). No database change.
- Where it would go: own page, own card in Chess Quests on the Play tab. Dungeon Raid's card and address stay.
- Drawing again: pip bpy, npm @resvg/resvg-js, fonts from quests/the-escape/source/fonts beside package.json, pictures in out/. land.py out 155 48 (2 min), stops.py <id> out 170 96, prism.py dark|lit out 200 40, fog.py out, then draw.mjs out new|one|both.
