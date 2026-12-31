# Dark Prism: how to go on

Five levels are playable here and not in the game yet: The Locked Hall, The Courtyard, The Doorkeepers, The Throne Room and The Roof. The first four stops of the story are live.

## Play them

Each is a plain web page. No build and no install.

```
cd handoff/dark-prism/the-castle
python3 -m http.server 8000
```

- The Locked Hall, The Courtyard, The Doorkeepers: http://localhost:8000/levels-1-to-3/page/
- The Throne Room, then The Roof: http://localhost:8000/levels-4-and-5/page/

Check them without a browser (`npm i jsdom` somewhere above these folders first):

```
node levels-1-to-3/test/check.js          # replays four saved wins, opens all three levels on all three difficulties
node levels-4-and-5/test/flow.js easy 1   # taps a whole game from the first screen to The End
```

Both ran without errors on December 31, 2026. The other small tools in these folders were made on a machine that's gone. Paths such as `/root/work` or `/home/user` in them have to be changed first.

## Which file does what

| File in `page/` | What's in it |
|---|---|
| `engine.js` | the rules, the maps and the computer's side. `LEVELS` near the top holds the numbers for Easy, Medium and Hard |
| `game.js` | the screen, story slides, words, practice, sounds and saving. In levels 4 and 5, `ENDING` holds the last scenes |
| `land.js` (1 to 3) | draws the ground |
| `worker.js` (4 and 5) | lets the computer think beside the screen |
| `img`, `music`, `sound` | used as they are |

## What to read, in this order

1. `the-whole-story.md`: the canon. The part "Changed since this was written" wins over the text below it.
2. `cards.md`: every line of the story. The part "THE WHOLE STORY CHECKED" near the end wins over everything above it.
3. `journey-back.md`: what still changes in each part, with old and new lines, and the pictures it takes.
4. `the-castle/README.md`: the full log of these five levels. Read from section 16 on, the newest is at the end. Folder names in it are from before the move: `source/three-rooms` is `levels-1-to-3`, `source/both-stages` is `levels-4-and-5`.
5. `rules-to-match.md`: how every level should behave alike, for the big check before the release.

In these notes D or DECIDED is Devan's own yes. C, M, MINE or "not agreed" is only a suggestion by Claude. "You" is Devan.

## What's left, in this order

1. **The last words.** Done in the file here: `ENDING` in `levels-4-and-5/page/game.js` has the queen's "I told you to come home before dark." and the king's "Look outside. It's morning." Devan left the choice to us: "Do what you think is best for the story." One thing to look at: in The Throne Room the dark queen says "You should have come home before dark.", so the two lines nearly repeat. That can be on purpose (she says it in the dark, then as herself).
2. **Devan plays The Throne Room and The Roof on Medium.** Then Hard and Impossible need new numbers, because the Assassins go there. Practice games: `levels-4-and-5/games.js` and `runs.sh`.
3. **The journey back:** seven steps with agreed lines (`journey-back.md`). Paintings still missing: the king at the gate, the king brought back, the camp by day, the river. To repaint: the open chest (now at the mountain's gate) and the bridge at sunset (with the king in it). Plus a view of the map without words.
4. **Build it into the game**, on his yes. See below.
5. **The big check:** every level side by side and the whole story played from start to finish, against `rules-to-match.md`. After the talking box, the next mismatch is Dungeon Raid: it doesn't warn you by itself when a move gets somebody taken, the way The Road and The Gate do.
6. **His yes to go live.** The older live changes that go out with it are in `journey-back.md`: one line at the window, the raid's goal, and no more "To be continued".

To ask together with the build: take backs. The live levels allow them without limit on Easy, two on Medium, none on Hard. The new levels have no limit anywhere.

His idea, nothing agreed: the first player to finish on Easy, Medium and Hard gets a badge that exists only once, and everybody who finishes gets a few shards.

## Building it into the game

Decided by Devan:

- Three levels of their own for The Castle, then The Throne Room, then The Roof. Nine stops in all.
- A short practice before each of the first three, a few taps, on a small board of its own so the real room isn't given away. First visit only, and again from How to play. What each one teaches is in `the-castle/README.md`, search for "practice taps". Not built.
- After Dungeon Raid the lit path leads back down to the castle at the foot of the map. Tapping it opens a map of its own inside, climbing from The Locked Hall to The Roof. The drawing is `the-castle/map-idea/map-idea.webp`. The Castle opens only after The Gate and Dungeon Raid are both won.
- He's "the Warrior" in every level.
- Paintings, covers and prizes (lock, whistle, halberd in bronze, silver and gold) are approved: `the-castle/art-dec29`.

Where a quest lives in the code on `main`:

| What | Where |
|---|---|
| The list of quests, names, covers, levels | `src/quests/quests.ts` |
| The story map | `src/quests/realms.ts`. The list alone makes the map, but it only grows upward today, so the castle's own map is new work |
| Maps and settings of each level | `src/quests/frame/dungeons.js` |
| Rules and computer | `src/quests/frame/engine.js` |
| Screen | `src/quests/frame/game.js`, `land.js`, `style.css` |
| Story cards | `src/quests/frame/tales.js` (words), `tale.js` (how they show). PR #7 changes both the look and the faces, so build on top of it |
| Wins, badges, chests | `src/quests/wins.ts`, `progress.ts`, `give-chest.server.ts`, `src/lib/badges.ts`, and a database file for the badges, like `supabase/migrations/20261228030000_the_road.sql` |
| Tests | `tests/quests.test.ts`, `tests/realms.test.ts`, won games in `tests/fixtures` |

The new levels run on engines of their own, not on `frame/engine.js`. How to bring them over isn't decided. My suggestion (guess): keep `engine.js` of each page as its own rules file beside the frame, and reuse the frame's screen, story cards, saving, win screen and badges, because the server checks a win by playing the moves again with the same rules.

How the last big one went in, as a model: merge `8b6018d3` (The Road).

## The rest of this folder

| Folder | What | State |
|---|---|---|
| `story-pictures/castle` | full-size paintings of the last levels and the three openings (lossless). The name matches the page: `t1` here is `c-t1` there | shown on the test pages, approved for the openings, covers and prizes |
| `story-pictures/source` | how the paintings were cut and finished, and four large ones that are live | tools |
| `hero-looks` | the Warrior with and without armor, his small face without a helmet, the sword of light | approved. The small face goes in with PR #7, the sword of light with The Castle |
| `characters/full-size` | the portraits that every painting is matched to | live in small sizes |
| `story-map` | how the live map was drawn, and its parts | live |
| `practice-yard` | pieces and tools of the practice yard | live |
| `story-viewer` | builds one page with every card and film of the live story, to read it in one go | tool |
| `live-levels` | plans, numbers and practice players of The Escape, The Road, The Gate and Dungeon Raid | live, nothing open. For balancing and for the reasons behind them |
| `the-castle/pictures` | drawings and plans along the way | history |
| `the-castle/earlier-tries` | practice games of rules that were tried and dropped | history |
| `parked-lines.md` | lines nobody agreed on | not used |
