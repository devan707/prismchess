# Third-party notices

Prism Chess is under the MIT license (see `LICENSE`). These parts come from others:

## Three.js 0.170 (MIT)

- **What:** draws the 3D board. It's installed from npm (`three`) and only loads when
  someone opens the 3D board.
- **License:** MIT, copyright 2010 to 2024 three.js authors. Source:
  https://github.com/mrdoob/three.js

## Stockfish 19 (GNU GPL v3)

- **What:** the chess engine behind normal chess, in `public/engine/`. It's the
  `lite-single` build of [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2,
  copied from npm without changes.
- **License:** GPL v3, in `public/engine/COPYING.txt`.
- **Source:** `public/engine/stockfish.js-19.0.2-source.tar.gz`, served from the same
  place as the engine.
- **Credit:** the Stockfish developers, Nathan Rugg and Chess.com. Names are in
  `public/engine/AUTHORS.txt`. Players see the credit on the Help page and in the
  game analysis.

### Keeping it separate

The engine runs in its own worker, and `src/game/chess/stockfish.ts` only exchanges
lines of text with it (the UCI protocol). None of its code is imported or bundled
into the game. Please keep it that way:

- Don't copy Stockfish code into `src/`, and don't add it to `package.json`.
- If you replace the engine, replace the source archive with the matching version and
  update `public/engine/README.txt`.
- If you change the engine, publish your changed source too.

## Opening names from Lichess (CC0, public domain)

- **What:** 3,865 named openings, packed into `src/game/chess/openings.ts` (about 12 KB
  zipped). The computer's lower levels open from it, and the review calls these moves
  "Book".
- **License:** CC0, so nothing is asked in return. Source:
  https://github.com/lichess-org/chess-openings
- **To refresh it:** `bun scripts/opening-book.ts <folder with a.tsv to e.tsv>`.

## Sound recordings from Kenney and OpenGameArt (CC0, public domain)

- **What:** `sword-hit`, `arrow-hit`, `shield-block`, `hound-bite`, `bones-rise`, `bones-fall`,
  `chain`, `gear`, `torch-lit`, `fire` and `spotted` in `src/quests/frame/sfx` are mixed from
  recordings in Kenney's RPG Audio and Impact Sounds, sounds marked CC0 on OpenGameArt, and a
  drum from the Versilian Community Sample Library.
- **License:** CC0, so nothing is asked in return. Sources: https://kenney.nl/assets,
  https://opengameart.org and https://github.com/sgossner/VCSL

## Instrument recordings from Versilian Studios (CC0, public domain)

- **What:** the music of the signature games, in `src/assets/music/signature`, and of
  The Escape and The Gate, in `src/quests/frame/music` (`escape-` and `gate-`), was
  written for Prism Chess and is played with recorded notes from two libraries:
  VSCO 2 Community Edition and the Versilian Community Sample Library. The recordings
  themselves aren't in this repository.
- **License:** CC0, so nothing is asked in return. Sources:
  https://github.com/sgossner/VSCO-2-CE and https://github.com/sgossner/VCSL
