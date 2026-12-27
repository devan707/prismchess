# AI Engine Notes

This describes the **computer opponent** in `src/game/ai/`. It does not cover
the Lovable AI Gateway (the language-model helpers), which is a separate system.

There are two engines. The **fast engine** (`core.ts`, `brain.ts`, `think.ts`)
plays every normal game. The **older engine** (`search.ts`, `evaluate.ts`,
`safety.ts`, `tt.ts`, `zobrist.ts`) is kept as a fallback for boards the fast
one says it can't play, and is described further down.

## Normal chess uses Stockfish instead

Everything in this file is about the engine for variants. Normal chess (`isStandardChess`)
is played by Stockfish 19, loaded from `public/engine/` in its own worker the first time a
game or a review needs it. If it can't load in 8 seconds, this engine takes over.

- `src/game/chess/stockfish.ts` talks to it, `levels.ts` holds the six levels,
  `opponent.ts` picks moves and answers draw offers.
- **Beginner, Easy and Medium** (`human.ts`, set by `habits` in `levels.ts`) look at the
  whole position first: depth 8, every move ranked, at most 1.2 seconds. Then they play
  with a person's limits. They choose from what they saw 1 to 3 moves deep, open from a
  small book, bring pieces out and castle, like some squares more than others for a whole
  game, and take back. Medium never plays a move that already looks bad at a quick look,
  which is what keeps it from leaving a piece to be taken. Its mistakes (`slips`) look
  right two moves deep and go wrong later. Easy and Beginner also overlook an attacked
  piece, a guarded square or something free to take. Nothing is picked blindly.
- Once a game is decided the winning chance stops telling moves apart, so material and the
  way to checkmate count for more. Without that a level that is a queen ahead just shuffles.
- Hard and Expert use Stockfish's own strength limit. Master plays at full strength for
  1.5 seconds a move.
- `openings.ts` is packed by `scripts/opening-book.ts` from the public domain list at
  lichess-org/chess-openings. It loads with the game
  page, not with the first page.
- Measured in test games, Dec 25 (wins and losses, no draws): Hard beats Medium 21-2,
  Medium beats Easy 27-1, Easy beats Beginner 27-4. Medium against Stockfish set to 1320:
  21-22. Against the levels as they were before: Medium 15-19, Easy 20-14, Beginner 19-15,
  so each is about as strong as it was. Small samples, so take them as a rough guide.
- In the games against the old Medium, the new one left a piece to be taken, at a real
  cost, in 3 of 1,000 moves and the old one in 13.
- `review.ts` goes through a finished game, `rating.ts` turns lost winning chances into
  words. `rating.ts` knows nothing about boards, so other features can use it.
- Never show a rating or an evaluation while a game against a person is running.

## Fast engine

| File           | Job                                                                          |
|----------------|------------------------------------------------------------------------------|
| `core.ts`      | The rules of `moves.ts` again, on flat arrays with make / unmake.            |
| `coreCheck.ts` | Proves `core.ts` and `moves.ts` agree. Run it after any rules change.        |
| `brain.ts`     | Search and judgement.                                                        |
| `think.ts`     | The levels, and the last check that a move is legal.                         |
| `worker.ts`    | Calls `think.ts`, and the older engine only if that returns null.            |

### If you change the rules

`moves.ts` is the rulebook. `core.ts` must match it.

1. Change `moves.ts`.
2. Run `bun src/game/ai/coreCheck.ts 30`. It plays random games on random
   boards and prints any move the two disagree on.
3. Fix `core.ts` until it prints `0 differences`.

If someone forgets, nothing breaks for players: `think.ts` only returns moves
that `allLegalMoves` lists. The computer just won't understand the new rule.

Two rulebook oddities are left out of `core.ts` on purpose, because they look
like bugs in `moves.ts`:

- a king with an unmoved rook right beside it can "castle" past the rook, even
  off the edge of the board (on a wide board this throws)
- sliding pieces can capture a Prism, which is meant to be indestructible

### How it thinks

Iterative-deepening alpha-beta with a transposition table, quiescence search,
null-move pruning, late-move reductions and killer / history ordering.

- **Two-step pieces.** After the first step of a King's Hand, Regent or Lich
  King the turn has not changed, so the child's score keeps its sign. The older
  engine flips it, which made it play those pieces backwards.
- **Piece worth** comes from how a piece moves on this board (`setValues`), not
  from the points shown to players. Pieces with hand-written powers keep their
  points. This won about 60 rating points in test games.
- **Going in circles.** Positions already seen in the game score low when the
  computer is ahead.
- **Lessons from old chats** (piece worth, caution, squares to guard) still
  count. Past trade results no longer change what pieces are worth: players win
  most games, so that only marked every piece down, and it lost about 45 rating
  points in test games. Guarded squares count for a tenth of their saved
  strength, and less than a pawn all together: at full strength, one square by
  each king cut the score to 25% of 104 games.
- **Each game has its own memory** (`draftId` in `design.ts`, `playbook.ts`).

### Practice

The Practice tab in the builder. The computer plays a game against itself, away
from the page (`practice.worker.ts`, run by `practice-run.ts`).

1. `practice.ts` plays quick games from random openings and fits what each piece
   is worth, and how much each part of the computer's judgement counts, to who won.
2. The new version plays the old one from the same openings, each side once.
   `verdict.ts` keeps it only when it clearly wins more. A new version that is no
   better gets kept by luck less than 1 time in 10, and a worse one almost never.
3. What was kept is in `training.ts`, per game, on the device. It counts before
   the lessons from old chats, which stay saved.

Learned numbers stay between half and double what the computer works out itself.
The search still sees every capture, so nothing learned makes it give a piece away.

First results, learning from 365 to 465 games: Menagerie 62% of 550 games and a 10
by 10 board 59% of 602. Mini Chess 50% of 1,336 and a player's board 47% of 444, so
those were dropped.

### Learning from a loss

When someone beats it, the computer looks back over the game by itself, with more
time than it had, and keeps the better move for each of its positions
(`learn-from-loss.ts`, `losses.ts`). It plays that move when the very same position
comes up again. On hard, where it sees further than the look back did, it only
avoids the move that lost. Tested at medium against an equal player who keeps
repeating the last way it won: 63% of 240 games with this, 51% without. It does
nothing for a plan that never reaches the same position twice, and made no difference
in 40 games at hard.

### Looking back

`look-back.ts` finds the moves that cost the most in a finished game, and the
better move, for any piece. `coach-facts.ts` puts that in words. The coach in the
review only explains those facts, and `keepToFacts` drops what isn't in them. It
changes nothing about how the computer plays. Normal chess gets the same from
Stockfish (`chess/look-back.ts`).

### Levels

See `levelFor` in `think.ts`. Easy and medium are limited by how far ahead they
look, not by time, so they play the same on any device. Hard is limited by time.

### Checks

- `bun src/game/ai/coreCheck.ts [seconds] [seed]`
- `bun src/game/ai/benchmark.ts` (small tactics, then positions from a real
  loss). Ply 51 fails: every move there loses by the same amount.
- `bun test tests/computer-opponent.test.ts`

### How strong it is

Measured on December 24, 2026, with random opening moves so no two games match.

| Level  | Test games (wins, draws, losses)                                             |
|--------|------------------------------------------------------------------------------|
| Easy   | 35-51-8 against a pretend beginner who grabs pieces and mostly moves at random |
| Medium | 5-0-0 against the older engine on hard. 3-3-25 against Stockfish set to 1320 |
| Hard   | 25-12-16 against Stockfish set to 2000, both at 0.4 seconds a move           |

Stockfish was only an outside opponent. None of its code is here.

---

# The older engine

## Files

| File                  | Responsibility                                                                 |
|-----------------------|--------------------------------------------------------------------------------|
| `engine.ts`           | Public entry — spawns the worker, sends search requests, returns chosen move. |
| `worker.ts`           | Worker glue. Owns the TT, keeps it across messages, wipes on variant change.  |
| `search.ts`           | Iterative-deepening alpha-beta, move ordering, qsearch, root candidates.      |
| `evaluate.ts`         | Static evaluation + SEE (`seeMove`, `valueFor`).                              |
| `safety.ts`           | Post-search **root safety gate** that vetoes donations.                       |
| `tt.ts`               | Transposition table (Zobrist-keyed, fixed-size, replace-by-depth).            |
| `zobrist.ts`          | Per-variant Zobrist key generation + incremental updates.                     |
| `playbook.ts`         | Opening-style "what works in this variant" stats sourced from Supabase.       |
| `benchmark.ts`        | Synthetic fixture suite (rated at production budgets).                        |
| `realGameBenchmark.ts`| Regression fixtures captured from real losses.                                |
| `fixtures/`           | JSON snapshots of those real-game positions.                                  |

---

## Architecture

### Search

- **Iterative deepening** from depth 1 up to the per-difficulty cap (or
  time budget — whichever hits first).
- **Alpha-beta** with PVS-style narrow re-search.
- **Transposition table** (`TT`) ~262k entries, salt-partitioned by the
  variant (board size + custom-piece registry hash). Variant change wipes.
- **Quiescence search** for captures / promotions / royal-threat moves to
  avoid horizon-effect blunders.
- **Move ordering:** TT move → captures (MVV/LVA) → killers → history heuristic.
- **Zobrist** keys are incrementally updated and optionally verified each
  ply when the user enables AI debug (`verifyZobrist: true`).

Per-difficulty parameters come from `paramsFor(state, difficulty)` in
`search.ts` (depth cap, time cap, qsearch toggles, etc.).

### Evaluation

`evaluate.ts` returns a centipawn score from the side-to-move's POV. Terms:

- Material (using `valueFor`, which respects `pieceDef.pointsOverride`).
- Mobility (legal-move count, weighted by piece class).
- King / royal safety (attacker count near royal, pawn shield).
- Threats (attacked-but-undefended enemy pieces).
- Piece-square tables for common pieces; generic centralization bonus for
  custom pieces.
- Variant playbook bonus when a move matches a high-winrate pattern from
  `ai_playbook_stats`.

`seeMove(state, move)` — static exchange evaluation; returns net material
gain assuming both sides keep recapturing on the destination square.

### Safety gate (`safety.ts`)

The single most important non-search component. Years of audits showed
that score-shift bonuses inside `evaluate` were not enough to *prevent*
the engine from giving away pieces. The gate is deterministic and runs
**after** the alpha-beta search returns its root candidates.

For each top-N candidate:

1. `ourGain = max(SEE, moveMaterialGain(state, move))` clamped at 0.
2. Apply the move. Compute `opponentBestGain(next)` — the largest material
   the opponent can grab in one reply (captures, archer shots, juggernaut
   tramples, royal captures).
3. `adjusted = score`
   `  - max(0, oppGain - ourGain) * 3`        ← donation penalty
   `  + max(0, ourGain - oppGain) * 0.4`      ← mild reward for trades won
   `  + (givesCheck ? 30 : 0)`
   `  - (oppRoyalThreat ? 50_000 : 0)`        ← hard veto on royal loss
4. Pick the candidate with the highest `adjusted`. If everything is a
   donation, the least-bad one wins.

Donations above 75cp are flagged `rejected` for the debug panel; that does
not prevent selection unless an alternative scores better. **The gate is
intentionally not a deep tactical solver**; it's a floor-of-competence
filter. See `KNOWN_ISSUES.md` for cases where it's still insufficient
(notably oppGain ≈ moverValue donations whose evaluation overweighs
threat/king-pressure terms).

There is also a root-level `isRoyalShuffleAtRoot` penalty (in `search.ts`)
that penalizes repeated quiet royal moves that don't escape check, create
check, capture material, or improve safety. Window is currently 36 plies
and only matches `revisitsPriorSquare` shuffles — long-range shuffle
patterns can still slip through (see Known Issues).

### Playbook

`playbook.ts` consumes a snapshot (passed in via the worker message —
workers have no `window`/`localStorage`) of `ai_playbook_stats` rows from
Supabase. The snapshot is keyed by variant signature + move and gives
prior-win statistics that bias evaluation toward known-good moves in
known positions. The snapshot is set per request and cleared after.

Writes back: `lib/ai-learning.functions.ts` records aggregate outcomes
post-game.

### Benchmarks

Two suites:

- **`benchmark.ts`** — synthetic positions covering known tactical motifs
  (forks, mate-in-2, sacrifices to avoid, etc.). Runs the production
  "hard" budget; pass/fail is "did the engine pick a move in the
  acceptable set".
- **`realGameBenchmark.ts`** — positions extracted from real game losses,
  loaded from `fixtures/real-game-*.json`. These are permanent
  regressions — once a position is in there, the engine must not regress
  on it.

Both suites are scripts; there's no CI runner yet (see Known Issues).
Invoke with `bun run --bun src/game/ai/benchmark.ts` or similar.

---

## Known weaknesses

See `KNOWN_ISSUES.md` for the maintained list. As of the last audit:

1. **ply24 Lich shuffle.** Root royal-shuffle penalty doesn't fire because
   `revisitsPriorSquare` is false for the specific lateral pattern, and
   depth-1 root scores are undifferentiated. Selected move wins purely on
   `oppGain == 0`.
2. **ply29 Dragon donation.** Safety gate's donation coefficient (×3) is
   outweighed by evaluation's threat/king-pressure terms when `oppGain ≈
   moverValue`. A proposed hard-reject when `oppGain >= moverValue * 0.8`
   has not been implemented (intentionally — needs broader regression
   testing first).
3. **Depth-1 starvation under tight budgets** on very large boards / huge
   piece sets. Mitigation in place (always-complete-depth-1 guarantee in
   `search.ts`) but candidate generation can still time-out before move
   ordering ranks all roots.
4. **Custom-piece evaluation is generic.** `evaluate.ts` falls back to a
   centralization + mobility heuristic for `u:*` pieces; no piece-square
   tables. High-value custom pieces can be over- or under-rated.
5. **Playbook is variant-signature-keyed.** Any change to a variant's
   piece set invalidates all prior stats for that variant.

## Open TODOs (from prior forensic work)

- Broaden `isRoyalShuffleAtRoot` to match lateral back-rank shuffles
  regardless of prior-square revisit.
- Add hard-reject in `runSafetyGate` for `oppGain >= moverValue * 0.8`,
  with fallback to smallest-`oppGain` candidate.
- Quiet-threat scan in qsearch (currently captures-only).
- Better TT replacement policy (currently depth-preferred; consider aging).
- Optional: real test harness (vitest) wrapping `benchmark.ts` +
  `realGameBenchmark.ts` so regressions are caught in CI.

## Debugging tips

- Toggle "AI debug" in the UI → enables `verifyZobrist` and surfaces the
  `AiDebugPanel` with per-candidate analysis from `safety.ts`
  (`CandidateAnalysis[]`).
- All candidate scores, gains, and gate decisions are in the worker
  response under `stats.candidates`.
- To reproduce a real-game blunder: capture the position into
  `src/game/ai/fixtures/`, add a case to `realGameBenchmark.ts`, then run
  the suite. The fixtures are the source of truth — do not "fix" the
  engine by tuning until the live game stops failing; the fixture must
  fail first.

## The opponent that ships with a game

- `src/game/ai/official.ts`: what a maker trained, in the shape that ships. `cleanOfficial` limits every number and string, because it comes from other people's devices.
- A new shared game takes its trained opponent along. For a game that's already out, the maker adds a newer one with "Put this opponent in the game" under Practice, in the builder or on the game's setup screen.
- The order the computer uses: the player's own copy, then the game's opponent, then the old saved lessons. Practice starts from the same place. An opponent trained on a different version of the board is ignored.
- A player's own copy stays on their device. Nobody else can see it or change it, and a newer opponent from the maker doesn't replace it. "Forget this practice" goes back to the game's own.
- Table `game_opponents`: anyone who can see the game can read it, only the game's maker can write it, and it goes when the game is deleted.
- Games that come with Prism Chess keep theirs in `official-builtin.ts`. A version goes in there only after a separate, bigger match shows it plays better.
