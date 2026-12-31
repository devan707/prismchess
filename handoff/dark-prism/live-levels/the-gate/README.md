# The Gate, level three of Dark Prism

## Three chains (Dec 27, 4:01 AM): built and playable, not live

- Page: (a private page of Devan's) (private, nothing saved to an account). The page he played with the slow gate stays as it was.
- Devan played it, 4:08 AM: "Works good but a little misleading because you don't have to actually match the character to the picture of them on the chain". So rules and difficulty stay, and since 4:13 AM the chains are plain; one shows a hero's face only once that hero has pulled it (the one above the hero's square, or the nearest that still hangs). The words say "a chain", never "their chain".
- Code: branch `the-gate-chains` d456d922, three commits on top of `the-gate` 4e19288f. 57 quest tests pass, no database change. The other three quests play the same step by step. Tests that need the game's packages fail the same way with and without it.
- Rule: a hero who ends a turn on one of the three stone squares and is still there after the soldiers move has pulled their chain, and it stays pulled. All three pulled wins. A hero lost before pulling loses the level. After pulling, a fallen hero (the Archer too) leaves bones and gets up against you.
- Numbers: bones count 5 on every level. Medium and Hard have a new guard row at the gate (`....g....` over `..#ggg#..`), so a blind run fails. Hard moves two soldiers a turn.
- Practice games, 300 each, Easy / Medium / Hard: beginner-like 58 / 46 / 21% (the version he played: 68 / 35 / 17). Never fighting, only dodging past: 99 / 79 / 47% (the version he played: 100 / 98 / 93). A blind run: 0 / 0 / 0. Three side by side earlier, with nearly the same numbers: 7% on Medium. Careful player, 12 games: 9 of 12 on Medium, 6 of 12 on Hard, none lost, the rest unfinished.
- Weak spot: on Easy a player who dodges well hardly needs to fight.
- Joining with `dark-prism` (tried once, thrown away): engine.js and game.js clash on a few shared lines because both sides changed them. Keep theirs and add from here: `pulled`, `chain` and the counting `held` in engine.js (and `& ALL` in the win check); in game.js the ` freed` class on heroes, the door and `w.freed` texts in the info line, and this RISE part of `stage`. `left2` and `RISE.hold` are gone.
- The page uses the new princess piece from dungeon/cover/new-princess (arc, uarc, big-arc). The branch has only the level's first picture (big-gate.webp) with her, because arc.webp is shared with the live Dungeon Raid.
- The words teach the chains only. The story cards are separate, and nothing here says who the soldiers are.
- Not checked: a real phone or browser, how it sounds, the full app build.
- Tools: source/chains (page, tap, shot, same, wins, run).

## All three heroes at the gate, tried Dec 27, 3:45 AM on a rough copy (source/three-heroes). Game and test page unchanged.
Devan, 3:36 AM: "instead of it having to be the prince, it just has to be all three of you standing there". Newcomer-like player, Easy / Medium / Hard, 200 to 400 games each. Today's rule with the same 400-game count: 68 / 35 / 17% (the 73, 39, 23 told earlier were 200 games).

| Version | wins | easy ways out |
|---|---|---|
| All three there at the same time, one turn (losing anybody loses) | 9, 1, 0% (two or three turns: the same) | always side by side is best: 39, 10, 0%. A careful player can do it, slowly |
| The same, but only those still alive have to be there | 71, 68, 44% | side by side 96, 88, 72%: huddling becomes the best way, and friends dying makes it easier |
| The same, lose when only one is left | 15, 9, 2% | side by side 55, 40, 17% |
| Faster the more there are, 6 / 9 pulls, lose when nobody's left | 85, 92, 89% / 80, 87, 70% | running 76, 81, 54%: the fall of a friend hardly matters |
| Faster the more there are, 9 / 12 pulls, lose when only one is left | 54, 67, 41% / 35, 53, 19% | |
| A fallen friend can be freed by standing on his bones, all three needed | 4, 0, 0% | the player isn't good at it, so not a fair try |
| **One after the other: each hero has his own chain, one turn there, and it stays pulled (my pick)** | 48 to 53, 35 to 37, 13 to 17% | side by side 44, 19, 5%; hanging back 4, 2, 1%; running 0, 43, 28% |
| The same, two or three turns each | 38, 2, 3% / 41, 1, 0% | |

The pick: a hero who falls before he has pulled loses the level; after that he can fall, hold the dead down or clear the way. About 9 in 10 wins end with one hero left. A careful player won 3 of 4 on Medium (1 unfinished) and 4 of 4 on Hard.
Weak spot: running straight there works too often on Medium and Hard. Asking for 4 turns at the gate in all brings Medium to 32% but not Hard (29%); needs work on the map when it's built.
What it takes away: the prince's three turns alone at the gate while the bars go up, and that you can lose the Warrior or the Wizard early and still win.

## Played by Devan, Dec 27, 3:14 AM: "It's good. It's fairly challenging". The difficulty stays as it is.
**Who opens the gate** (tried Dec 27, 3:20 AM on a rough copy in source/any-hero, the game and the test page unchanged): the newest story dropped "it opens only for the king's family", and the main chat had the idea that any hero could turn a wheel. In practice games that breaks the level: whoever is nearest opens it, and a newcomer wins 99% on Easy, 92% on Medium and 92% on Hard in about 8 turns; with the Warrior as the one who opens it 91, 94, 92%. With only the prince, same player, 73, 39, 23%. (200 games each; this player is a little better at it than the one below, because of how it was adapted.) So the rule that only the prince opens it has to stay. The story needs a reason for it: that's the main chat's. Asked him: keep the rule?

## BUILT on a private test page, Dec 27, 1:55 AM, on Devan's "Build it" (1:33 AM). NOT live. Wins over everything below.
Page: (a private page of Devan's) (his own private page; nothing saved to an account).
Code: branch `the-gate` 4e19288f in devan707/prismchess, from the-road 5cedcaff. The Road has moved on since (89a9853 or later): join it before going live. Going live waits for the map, the other quests and his own yes.

**How it's made.** Data in `src/quests/frame/dungeons.js` (goal "gate", `rise`: down, sooner, hold, moves, leash, slips; every story word in `story` and `words`), rules in `engine.js` ("The dead who won't stay down"), the field and the gate in `land.js` field(), looks under `.field` in style.css.
- The soldiers' whole turn is one move without dice, so the same moves always get the same answer and a win is checked by playing it over.
- One change from the rough rules: the number never counts on the turn somebody falls or the turn a hero leaves him, so the number on screen is always the moves you have left.
- On Easy one move in ten just wanders; Medium and Hard never.
- Red ring or dot = the Archer, or whoever you move, could be taken right after. First steps: 7, on their own small board.
- Prizes: bronze, silver, gold helm (src/assets/badges/*-helm.webp, drawn by source/real/art.mjs). Clock on Hard: 8 minutes.

**Practice games on the real rules** (newcomer, 200 each): Easy 64%, Medium 30%, Hard 20%. Runs for it: 5, 0, 2%. Side by side: 37, 9, 12%. Hangs back: 10, 8, 3%. A careful player who knows the soldiers' answers won 4 of 5 on Medium and 4 of 4 on Hard.

**Checked**: 55 quest tests pass (10 new). Dungeon Raid, The Escape and The Road draw and play exactly as before, step by step (source/real/same.mjs). Whole games played by taps on the finished page, all levels, first steps included (tap.cjs).
**Not checked**: a real browser or phone (the look was judged from drawings made from the page, shot.mjs), the sounds, the parts of the full tests that need the game's packages, the app build.
**Mine, for him to judge**: the frozen field, bars that go up with a lamp a turn, helms as prizes, all words, music borrowed from Dungeon Raid.
**Left before going live**: join The Road, badges.ts, quests.ts, covers, a database file for the three helms, its own music, the agreed story cards.
Tools: source/real (page.mjs + publish.mjs make the page, players.mjs + run.mjs practice games, tap.cjs, same.mjs, shot.mjs, wins.mjs, art.mjs).

---

Story, newest (Devan, main chat, Dec 27, 1:11 AM, as passed on by the main chat): the villain is a dark wizard, NOT the Necromancer, and the final boss of level five. The soldiers here, and a fallen hero who gets up, serve him. The king is not the Lich King yet; he left alone to destroy the Dark Prism, and the heroes come to The Gate to warn and save him. This wins over every "the king's soldiers", "the Necromancer's" or "the king is the Lich King" below. The rules of play don't change. "Kneel to the prince" as an ending needs another look.


## Decided by Devan
- The king is the Lich King (12:27 AM). The Archer is his son, the prince. He already suspects it (12:28 AM, main chat).
- Levels two and three are outdoors. Every level is a puzzle with real choices, think on your toes, and they look and feel different from each other.
- Standing still must not be safe, and neither should always staying together (said about The Road, 12:19 AM).
- He turned down for The Road: red arrows that show where an enemy runs, traps, choosing who falls, short stages.
The story is talked over in the main chat, not here.

## Practice games, Dec 27, 1:16 to 1:30 AM, on Devan's "Try them" (1:15 AM). Rough copy only, NOT built. Newest, wins over what's below.
Computer players, none are people. "Newcomer" sees what can be taken right now, plans nothing, misses 6 in 100. "Careful" knows the soldiers' answers and looks 2 turns further.

**What broke: the prince could run straight past everybody.** Running wins 61% on the small map and 68% on the tall one, in 9 to 11 turns, friends unused. He jumps two squares, so nothing stops him.
**What fixed it, MINE, not agreed: the gate opens slowly.** He has to end 3 turns on a square right in front of it (4 on Hard). Running then wins 4, 11 and 2%. So the end is his friends holding the field while the count runs down.

**Turned hero: an ordinary soldier plays better than his own moves (my pick was wrong).** Test: the Warrior is already bones at the start and gets up after 5 turns, 500 newcomer games each.
| | Own moves | Ordinary soldier | Doesn't get up |
|---|---|---|---|
| Easy | 34% | 57% | 60% |
| Medium | 18% | 42% | 52% |
| Hard | 6% | 23% | 33% |

**Proposed levels** (turned hero as soldier; bones 5 turns, one less each time the same one falls)
| | Map | Gate | Soldiers move | Newcomer (500) | Runs for it (300) | Always side by side (150) | Hangs back (80) |
|---|---|---|---|---|---|---|---|
| Easy | 9 x 11, 6 soldiers | 3 turns | one a turn | 68% | 4% | 43% | 9% |
| Medium | 9 x 13, 8 soldiers | 3 | one | 36% | 11% | 18% | 1% |
| Hard | the same | 4 | two | 21% | 2% | 19% | 1% |
About 17, 22 and 24 turns a won game. Careful: Easy 16 of 16; Medium 24 of 24; Hard 22 of 24, the rest unfinished after 60 turns.
- The three do get spent: in about 7 of 10 wins no friend is within two squares of the gate, and in 7 of 10 turns somebody stands on bones.
- "A turn sooner each time" matters: hanging back on the small map lost 92% with it, 55% without (60 games each, one-touch gate).
- Soldiers staying down for good: 65% against 39% on Medium, so getting up is what makes it hard. 4 turns instead of 5: 27%.

**Not solved**
- A careful player can stand on three piles of bones in the middle and be safe for 60 turns (never lost in most tries), but hardly ever wins that way. Tried: bones that shake a hero off after 3 to 8 turns, new soldiers every 3 to 8 turns, all soldiers moving at once. None ends it. New soldiers every 6 turns plus two moves a turn: loses 44%.
- On Hard, side by side is as good as walking apart for a newcomer.
- Fun, and whether it feels different from The Road's torches: only a person can say.
- Up to 8 soldiers plus bones on a phone board not looked at.

Tools: source/gate.mjs (rules, maps `medium` = Easy, `long` = Medium and Hard; settings open, movers, keepOwn, down, less), run.mjs and par.sh (many games), show.mjs (watch one), find.mjs + moment.mjs (picture moment.png: turn 27 of a won Medium game, seed 11), results.txt.

## DECIDED Dec 27, 12:56 AM, Devan: "Yes, they get up too"
A Warrior or Wizard who falls leaves bones with a number and gets up on the enemy's side, unless a friend stands on them. The Archer falling ends the level.
Filled in after that, NOT agreed, to try both ways in practice games:
- He gets up with his own moves (green, as the Necromancer's raised heroes in Dungeon Raid), so a turned Warrior still walks two squares. Milder choice: he gets up as an ordinary soldier.
- If he falls again he's bones again, like everyone.
- The whole rule on one line for a player: whoever falls gets up for the enemy, unless somebody stands on the bones.

### What the practice games should answer (only on his go)
1. Can a waiting or side by side player stay safe or win? Must be no.
2. Does the prince really finish alone, or is there a shortcut past everybody?
3. How many soldiers and which count (5, 4, 3?) for Easy, Medium, Hard.
4. Does a turned hero make a lost game certain, or can you come back? With his own moves against as a soldier.
5. Is it a new feeling beside The Road's torches: how often is the count what decides a move.

## DECIDED Dec 27, 12:41 AM, Devan: "They won't stay down" (idea 1 below). Ideas 2 and 3 are out.
Still talk only: nothing built, no practice games until he says so.

### Rules thought through after that, put to him 12:45 AM, NOT agreed
- Each turn you move one hero, then one soldier moves, like chess and Dungeon Raid. Some soldiers come for you, a few never leave the gate.
- Bones start at about 5 turns, then 4, then 3 for the same soldier. Guesses, for practice games to settle.
- Holding a soldier down costs you a hero, because he has to stay on the bones. So the three get spent one by one on the way (Warrior first, then Wizard) and the Archer does the last stretch alone, with only arrows, which buy turns and hold nobody. This is the answer to "always staying together", and the shape of the level.
- The Warrior's shield covers three sides while he stands on bones, so his back is the weak side: which way he stepped on matters.
- Asked him (answered yes, see above): does a hero who falls get up as one of the king's soldiers? Same rule for both sides: his bones count down, and a friend standing on them keeps him down. My view: yes. Cost: harsher, one mistake can turn into two; on Easy the count could be longer. The green raised heroes from Dungeon Raid's Necromancer exist as pictures. The Archer falling still ends it.
- To try once he says so: newcomer, careful, waiting and side by side players; with and without the fallen hero getting up; all soldiers coming against some holding the gate.

## The ideas put to him at 12:35 AM
Team: Warrior with sword and shield, Archer, Wizard with his burst. The Archer has to reach the gate himself. If he's taken, it's over.

### 1. They won't stay down (Claude's pick)
- The soldiers are Skeletons as they are today: one square straight, strike one square diagonally. No new enemy.
- One that falls is a pile of bones with a number, the turns until he gets up. Bones that say 3 = three moves of yours before he stands.
- A hero standing on the bones keeps him down. The number starts once the hero leaves.
- So the heroes differ without a new rule: the Warrior and the Wizard land on whoever they take, so they hold him down for as long as they stay. An arrow leaves the bones free, so the count starts at once.
- The burst (as it is live: 4 squares, two enemy turns, 10 turns to recharge) stops standing soldiers. Open: does it stop the count on bones too?
- Every time the same soldier falls he gets up one turn sooner. That is what should stop picking them off from the back, or in a huddle.
- Each turn: knock one down now or later, stay on the bones or go, is there time for the Archer.
- Example told him: bones say 3, the Archer needs 2 moves, the Warrior stands on the other soldier's bones and a third comes up behind him. Burst first, then two Archer moves = exactly 3.
- Ending idea: he touches the gate, it opens, every soldier kneels to his prince.

Weak spots
- Not tried. Whether huddling is really unsafe needs practice games: a waiting player, a side by side player and newbie-like one, as for the other levels.
- The Road's torches count down too. Difference: there one clock runs out on you, here you start each clock yourself. May still feel alike.
- Many numbers on a phone board. Perhaps 4 or 5 soldiers on Easy at most.
- Getting up a turn sooner needs to be seen (cracks on the skull?), or it feels unfair.
- Dungeon Raid's Necromancer raises the fallen too, but only next to him.
- Could be won by running straight for the gate if the field is too open.

### 2. They won't touch him
- The soldiers never strike the Archer, only the other two. Crossbowmen on the wall won't shoot through him, so the Warrior and the Wizard cross in his shadow, and all three have to get in.
- Each turn: whom do you cover, and who is left open. The player works out why they won't strike him.
- Weak: gives the secret away early, he's never in danger, and nothing stops waiting behind him. The Escape already has two Crossbowmen.

### 3. The marching line
- The whole front rank steps one square towards you every turn, like pawns, striking only diagonally. So the square right in front of a soldier is safe. Break the line where nobody covers a soldier, slip the Archer through, next rank comes.
- Waiting can't work, they reach you.
- Weak: one trick, repeated for every rank. Could be joined to 1 later.

## Dropped before showing him
- Two wheels held by two heroes while the third walks: two of three heroes stand still.
- Shadows of catapult shots: the same as the red arrows he found dull.
- Light that turns soldiers back: too close to the torch.
- Fallen heroes come back as the king's soldiers: dropped at first, now asked (see above).

## To weigh when he answers (coordinator's thought, 12:30 AM; not told to Devan)
Joining 2 into 1: the soldiers never strike the Archer, as a clue.
- If they only block him, he's in no danger and the level loses its king-in-chess tension. So not that way.
- Works without a new rule: they still take him like any hero and it's still over, but it shows as two hands seizing him, not a blow. "They want him alive." Same danger, and the clue is there. The other two are struck down as usual.
- Fits: he already suspects (decided 12:28 AM), and Devan's idea that breaking the Dark Prism in level five frees the king's soul (12:29 AM) explains why a sword can't keep the soldiers down.
