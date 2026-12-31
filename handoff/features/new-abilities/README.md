# Abilities players asked for: moves that rest, several pieces at once, carrying
Written Dec 29 by the session that builds them. Claims to check, not decisions of Devan's. Replaces the 11:26 AM version.

**LIVE for all players since Dec 29, 2:14 PM (main 899d697d), on Devan's typed yes.** Played on the live site as a visitor: resting moves, several at once and carrying all work, the computer uses them too. Not checked: a real phone, online against a person.
**The last polish is live too since 3:17 PM (main bee0c95b), on his 3:05 PM yes:** the spoken "Last moves" line names every piece that came along, a clearer sentence for "gets off close by", the purple ring on the tiny board (not seen live: no player piece rests yet). Nothing waits on a branch. Start new work from main.
The lines below were written before the release.

## State
- **Moves that rest: built.** The "When?" setting of a way to move also has "Every 3 turns", "Once a game" and so on. No new kind of ability in the list.
- **Several pieces at once: built.** "Where does it go?" of Place also has "Several at once", then "Where around it?". Also when it's taken. One single square (only in front of it) works the same way.
- **Carrying: built** as two choices under "Come along", see the end. The coordinator decided it, no question to Devan.
- Rules, computer opponent, online referee, card words, worth, builder, the Wizard's words and the plain reader know both.
- **Clicked through, not SEEN:** resting moves and several at once were built by hand, tried and saved in a pretend browser next door (clicked-through.md). Looks, widths and the animations are unchecked. Carrying was clicked too, no findings. Open all three at phone width before the release.
- **Tried with the real Wizard once** (wizard-try.md): 8 of 9 new wishes right, the 43 requests 31 right, 9 honest, 3 wrong. His instructions and his check are changed for all four, and the instructions are about 2,500 characters shorter (long lists of choices are written once); second round (1:10 PM): 8 of 9, and of 19 requests 15 right, 3 honest, 1 wrong, 0.40 cents an ask. The other 24 were not tried on the shorter version.
- Today's pieces: 365 random games side by side with `juggernaut-halves`, 17,666 positions, no move and no position different.

## The simple rules
**A move that rests**
1. It's a way to move, so it takes, gives check, promotes and is blocked like any other. It counts as one of the three abilities.
2. First ready on its owner's Nth turn, like every ability. After use, N turns.
3. A square it can reach without it never uses it up.
4. Only moving that way itself starts the rest.

**Several at once**
1. The same piece on every named square that is empty. The rest is left out, never a reason to refuse. With none free it can't be used.
2. It's one move.
3. What comes has no abilities of its own (unless "keeps its abilities"), but keeps its ways to move, resting ones start resting.

## Where they meet everything else
| | Move that rests | Several at once |
|---|---|---|
| Freeze | Can't move at all. The rest goes on counting | Can't put down. Taken while frozen, it still leaves them |
| Shield | Can't take what's shielded, like any move | Can't be taken, so leaves nothing. New ones have no shield |
| Armor, Juggernaut, Barricade | Not from the front, like any move | A Barricade put down can stop a Juggernaut, another piece can't |
| Blow up | What it takes blows up as usual, with it | The blast comes first, then they come on the free squares. First taken, first served |
| Push, pull, throw | Isn't its own move: rest unchanged | Theirs to push like any piece |
| Swap, Portal | Same: rest goes along unchanged | Not on a taken square |
| Teleport | A separate ability. The wait goes on where it lands | From where it stands then |
| Turn sides (magic) | Keeps the way, starts resting | Turned pieces have no abilities, so leave nothing |
| Copies, brought back | Keep the way, start resting | A copy leaves nothing |
| Infect (bite) | It may infect that way too | An infected piece leaves nothing |
| Prism | Turned, and rests on as before | Each one that lands beside it is turned |
| Promotion | Turns into the new piece, which starts fresh | A Pawn is never put on the last row |
| Castling | Ready, it guards squares a King would cross. Resting it doesn't | They can stand between and be in the way |
| Check | Ready gives check, resting doesn't | Can block a check |
| Several moves in a turn | Rest counts turns, so once in a turn | One of the moves |
| Go again, before, after | The second move may be the resting one, and the other way round | May come when it takes, before or after it moves |
| Come along, mirror | The one that comes along doesn't use its own | Theirs to take along like any piece |
| Pieces to put down (hand) | Starts resting when put down | Doesn't touch the hand |
| Run over by a Juggernaut | - | Leaves nothing, as today with one |
| First move of a Pawn-like piece | A resting way has no "first move only" | What's put down has had its first move |

## The test that mixes everything: `tests/every-ability.test.ts`
Pieces made out of random sentences, every ability with every other one (435 pairs), on random boards with cut squares, structures, hands and game rules. After each move: both engines allow the same moves and get the same position, the computer's undo gives the same board, no piece doubled or lost, every move can be tapped and has words and an animation, somebody can move or it's over. At the end the whole game is played again from its saved list, as undo and online do, and the referee is asked. About 30 seconds.
More: `ROUNDS=3 SEED=7 bun test tests/every-ability.test.ts` (about 2 minutes). One game: `SHOW=1 ONLY=<seed> SEED=.. ROUNDS=..`.
The random settings are in one place: `EVERY` and `anyLine` (a new choice in a sentence gets its games by itself), `piece()` for facing (today a coin toss for `facesForward`; put the three facings and two sizes there), `board()` for the rest.
About 17,000 games so far on the way. After main 9bf4e080 was joined in: four seeds (901 to 904) of three rounds, about 5,200 games, nothing found. It found eight rare mistakes, six of them in the rules from before, all fixed here: a crash of the computer opponent (blast + left behind, the one in note-from-facing 2); the order in which pieces that blow up leave others behind; the Juggernaut's catch in games where taken pieces change sides; a Prism put down from the hand turned pieces without saying so, and could expose the own King; a left-behind piece's first move in the check test; a Barricade that stops a Juggernaut wasn't offered as an answer to check; two mistakes in the new abilities.
Seen, left alone: some of a player's own pieces may walk through their own Barricade, and the move list doesn't say it's gone (as in the live game).

For the facing and sizes session: core.ts now uses bit 19 (a raised piece with a way that rests) and move bits 29 and 30. There's no second number per square yet. If you add one, you're free to choose its bits.

## Carrying: how it is
"Come along" as it was: one friend beside it moves by the same shift, and stays behind when its square isn't free. A piece that has it today plays exactly so (about 1,140 random games side by side with the old rules, 48,000 rides offered, no difference).
Two settings, both off until the maker picks them:
- **How many come along?** One, or everyone beside it.
- **And with no room on its side?** It stays behind, or it gets off on the nearest free square beside where the carrier lands.
Rules: they set off together, so one may land where another stood. One that has to stay is in the way like any piece. One that's still beside the carrier stays put. A Pawn never gets off where it would be stuck, so it gets off before the last row.
In the code: `matesFor`, `matesOf` and `applyMoveToBoard` in moves.ts (`Move.mates` are all but the first), `bringMate` in core.ts, `all` and `near` of a Power.
| | Carrying |
|---|---|
| Freeze | A frozen friend doesn't come, a frozen carrier doesn't go |
| Shield, rests | Go along as they are |
| Armor, Barricade, Juggernaut, King, Prism | Never ride. The carrier takes like any piece |
| Blow up, several at once | The riders land first, then the blast, then what's left behind |
| Push, pull, throw, swap, teleport, portals, attacks | Not a move of its own, so nobody comes |
| Turn sides, copies, brought back, infected | Those have no abilities, so they carry nobody. They can ride |
| Prism | Turns each one that lands beside it |
| Promotion | The carrier may turn into another piece, its riders come. A rider never promotes |
| Castling, check | A rider that leaves a line opens it, one that lands there closes it. Your own King can't be left in check |
| Several moves in a turn, go again | Each move brings them along again |
| Hand | Nothing |
| A friend that carries too | Rides, but doesn't bring its own |
| Facing and sizes | Being carried doesn't change how a piece faces. A piece on two squares may carry, but can't ride |
Left out on purpose: riding INSIDE a piece and getting off later (hidden cargo on the board, in saved games, online and for the computer), and the Plane, which is an attack on what it flies over.
Mixing test with carrying in it: 31 kinds, 496 pairs, about 9,900 games over 12 seeds, nothing wrong.
