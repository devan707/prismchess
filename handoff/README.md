# Index: what's here, its state, and where it belongs

Packed December 31, 2026. Read [`STATUS.md`](STATUS.md) first: what's live, what's waiting, what's next.

**States:** *live* = in the game, kept here for the reasons and tools behind it. *Playable* = works here, not in the game. *Drawn* = pictures or a click-through, nothing built. *Plan* = words only. *History* = tried and dropped, or replaced.

| Folder | What it is | State | Where it belongs in the code |
|---|---|---|---|
| [`dark-prism/`](dark-prism) | Start with its README. The whole story, all lines, five playable levels, paintings, covers, prizes, map drawing | Playable, waiting for Devan to judge the last two | `src/quests`, `src/assets/quests`, `src/assets/realms`, `public/covers` |
| [`npcs/`](npcs) | The jokes Devan picked for the Jester, and the rules from them | Approved picks, not in the code | `src/lib/npc-voice.ts`, or the saved rules that PR #10 brings |
| [`next-1.3/set-maker`](next-1.3/set-maker) | Chess set maker and piece editor, 12 phone screens. Open `page/index.html`. One picture (Saving it) is missing, its drawing code is in `screens.mjs` | Drawn, not judged screen by screen | new page beside Create, looks in `docs/looks.md` |
| [`next-1.3/describe-a-game-builder`](next-1.3/describe-a-game-builder) | Making a game by describing it, 16 screens. Open `page/index.html`. `sim/` checks that such games are fair | Drawn. The live Wizard does much of it now | `src/components/make` |
| [`next-1.3/board-shapes`](next-1.3/board-shapes) | Hexagon, round, sphere, layered and glass cube boards, with the scenes that drew them | Drawn. `checker.py` is the newest cube | nothing yet |
| [`next-1.3/3d-pieces/all-45`](next-1.3/3d-pieces/all-45) | 45 pieces in 3D: every chess piece, all of our own, and more. Each is one light model plus a `_dark.webp` picture for the black side, the way the live 3D board has them | Modelled. Only the six chess pieces are on the live board, some in newer shapes. The others still need a height, the turn that makes them face forward, and an attack | `src/assets/board3d`, `src/board3d` |
| [`next-1.3/3d-pieces/attack-scenes`](next-1.3/3d-pieces/attack-scenes) | A 3D board with cinematic captures, eight checkmates and every special move. Serve the folder and open `page/index.html` | Playable test, not in the game | `src/board3d` |
| [`next-1.3/3d-pieces/live-3d-set`](next-1.3/3d-pieces/live-3d-set) | How the king, queen and bishop of the live 3D board were made | Live | `src/assets/board3d` |
| [`art/`](art) | The look every picture has to follow, what fits and what doesn't, drawing tools, and paint trails for after 1.2 | Rules in use. Paint trails: not built | `docs/looks.md`, `docs/theme.md` |
| [`next-1.3/attack-animations`](next-1.3/attack-animations) | How attacks play, and which sounds are still wanted | Live, sounds open | `docs/attack-animations.md` |
| [`next-1.3/move-trail`](next-1.3/move-trail) | A patch for a trail behind a moving piece. From December 24, so it won't apply cleanly today | Plan, "for later" | the board |
| [`features/our-pieces-powers`](features/our-pieces-powers) | Size, facing, armor by side: the plan, every rule and how it meets the others | Live. A piece that gets up again is left for later | `src/game`, `docs/abilities.md` |
| [`features/new-abilities`](features/new-abilities) | Resting moves, placing several, carrying: the rules | Live | `src/game`, `docs/abilities.md` |
| [`music-and-sounds/`](music-and-sounds) | How the music and sounds were written, with the scores and tools | Live, except the three tracks of the new levels, which are in `dark-prism/the-castle/levels-1-to-3/page/music` | `src/quests/frame/music`, `sfx`, `src/assets/music/signature` |

Dates and times in the notes are Pacific. "Main chat", "thread" and "session" in them are Claude's own work sessions, "the coordinator" too. Folder names in `art/README.md` are those of `2d-art-full-size.zip` below. Paths such as `/mnt/project-files`, `/home/user` or `/root/work` were on Claude's machines and are gone.

## Big originals: a release, not this branch

A clone would download them every time, so they're zip files on the release [Handoff originals](https://github.com/devan707/prismchess/releases/tag/handoff-originals). It's marked as a pre-release and isn't a version of the game.

| File | Size | What's in it |
|---|---|---|
| `3d-models-full-size.zip` | 271 MB | the 45 modelled pieces as they came from the modelling tool, and their repaired white copies. The source for remaking or animating a piece |
| `2d-art-full-size.zip` | 386 MB | seven piece sets, 154 looks, buttons, icons, screens, titles, logos, badges, board squares, effects and 27 sounds, full size |
| `story-and-cover-paintings.zip` | 219 MB | the story paintings at full size (PNG), portraits, covers, prizes, Christmas art, app icons, channel art, the eight music tracks |
| `trailers-and-film-sources.zip` | 145 MB | the newest trailer wide and tall, its music and scripts, the glass cube clips, the 3D teaser, the film of the beginning |

To get one: open the release page, or `gh release download handoff-originals -R devan707/prismchess -p 3d-models-full-size.zip`.

## Left out, and why

| What | Why |
|---|---|
| Players' messages and names, forum replies to them, support requests, wishes, database copies | Private |
| Limits, word lists, safety checks, cost tables, the detailed plan for leaving Lovable, payment setup, legal notes | They'd help somebody misuse the game, or they are Devan's own business. Prices players see are in `src/lib/shards.ts` |
| Drafts of forum, Reddit and update posts | Not his final words, and he hasn't said yes to post them |
| Notes and old and new pictures of features that are finished and live (1.2, feed, levels and badges, light mode, home page, lessons, giving, private games and more) | The code and its history say the same |
| Exact copies, replaced versions, screenshots of other chess sites | Not needed |

These are only with Claude. Ask Devan if you need one.

Nothing in this branch is over 5 MB, so no Git LFS is needed.
