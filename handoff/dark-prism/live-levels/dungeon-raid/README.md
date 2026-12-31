# Dungeon Raid, first playable (Dec 25). Claims to check, never permission.
- Asked (Devan): one-player quest. 3 heroes, grab the chest, carry it back to the door. 11 rows, 11 wide. Dragon on the way out. Three story stages with music.
- page/ is what is published. engine.js = rules and computer; quests.js = every dungeon as one drawing plus story and what turns up; words.js = card texts; scenes.js = story moments and music; game.js = screen.
- tools/: sim.js plays practice games (par.sh runs many), tap.cjs taps through the page in happy-dom, art.py builds pictures, one.mjs makes one file to look at in Chrome.
## Rules settled by trying
- 8 enemies plus the Dragon (was 10 and no Dragon). One Assassin, not two; one Skeleton in the left hall, the Assassin guards the right. No hero can take anything on turn 1 (old layout gave away an Assassin).
- Dragon lands 2 enemy turns after the chest is first lifted, middle of row 8 or nearest free square. Flies up to 3 squares, not anywhere: with full flight careful players won 1 in 100.
- Landing on the chest = carrying it, for both sides, so whoever takes the carrier has it. Arrow or fire leaves it on the floor. Dragon can't carry. Enemies can't enter the door. Lich King and Dragon can't be raised.
- Shield covers 3 sides, also against arrows and fire; down while carrying.
- Assassin, Devan's pick (Dec 25, 4:22 PM: "the best version ... can only move one square not attacking"): walks 1 square, strikes with 3 crooked steps. The strike can't pass a square next to a hero, other than the hero it strikes; that is his rule from 3:47 PM against forking, confirmed by him at 4:25 PM ("Yes, keep it"). Two heroes side by side: it forks from 8 squares, was 26 (tools/fork.js). Only in this dungeon, the Assassin in Prism Chess is unchanged.
- Tried and dropped: resting a turn after a move; "Spotted" (1 square a turn within 2 squares of a hero); 1 square without the no slipping past rule (forks a lot); 3 steps every turn; walking up to 2 steps like the Lich King (runs away too well, caught in 83% of games; with 1 step beside a hero, 94%); a hero with a friend beside it can't be struck (two together become untouchable).
- Take backs (Devan, Dec 25, 3:43 PM): none on Hard, 2 a game on Normal, no limit on Easy (BACKS in game.js). Undoing the Warrior's first step is free everywhere. Changing between Easy and Normal keeps the game going. Going to Hard in the middle of a game asks first, then starts over at turn 1 (Dec 25, 5:15 PM), so nobody can take back or think on Easy and finish on Hard.
- The Archer is a person with a bow (Devan, Dec 25, 3:33 PM), pictures from cover/new-archer. Only in this dungeon, the live game keeps its bow.
- Music, made in tools/music.py: suspense-1 (way in), suspense-2 (chest), suspense-3 (dragon), since Dec 25, 4:50 PM. Devan asked for "more like suspenseful and dungeon like" and approved them ("Yes, that's it", 4:50 PM). Their lengths are LENGTH in scenes.js. Give new music a new file name, so no phone plays an old saved copy. Restart button beside the menu. The Assassin's whole path is drawn after its move. Raid length (about 40 turns): Devan says about right, Dec 25, 4:51 PM.
- Danger squares (Devan, Dec 25, 6:46 PM: "should be shaded red on dungeon behind a piece"): a plain red shade under the piece, no stripes. Now also under enemies that another enemy covers (before, squares with an enemy were never marked). While danger shows, the square of the last capture gets a light edge (.risks .hit) so the two reds differ. Files changed Dec 25, 6:50 PM: game.js (risky, draw, two texts), style.css (.risk, .risks .hit). The red under guarded enemies stays (Devan, Dec 26, 7:41 PM: "Keep it").
## Practice games (computer against computer, cut off at 120 turns)
Newest, on the page (Dec 25, 5:50 PM: start square 1 back, rule on; no clock): Normal careful 19% (240 games), sharp 45% (120). Hard careful 6% (120). Assassin caught in 23%, 36% and 14% of games.
With the rule off (tried 5:41 to 5:50 PM): Normal careful 11% (200), sharp 38% (120), Hard careful 4% (120).
Devan was offered an easier Normal and said no (5:45 PM). Don't ask again.
Before and after the first smarter Assassin (Dec 25, 5:15 PM; 160 to 400 games each, no clock). Careful = looks 2 moves ahead with small mistakes. Sharp = looks 3 ahead, no mistakes. None of these are people.
| | wins before | wins after | Assassin caught before | after |
|---|---|---|---|---|
| Normal, careful | 68% | 27% | 82% | 33% |
| Normal, sharp | 79% | 49% | 86% | 45% |
| Hard, careful | 23% | 7% | 73% | 10% |
| Hard, sharp | 41% | 15% | 78% | 8% |
| Easy, careless | 69% | 56% | 88% | 68% |
A player who only hunts the Assassin (tools/hunt.sh, Normal): caught in 95% of games, median turn 8.5, now 83%, turn 19.5.
tools/duel.js plays many games on every core and says what happens to the Assassin. tools/early.js looks for ways to catch him in the first 2 or 3 moves. tools/clock.cjs tries every pause of the clock on the page (needs happy-dom).
## The Assassin's own head (Dec 25, asked by Devan: "make sure ... that he plays his best. Especially on hard mode")
- His rules are unchanged. How the computer uses him changed, all in engine.js: `sneak` in W.foe (he's worth much more, keeps 5 squares from heroes, stays near friends, likes a strike ready), `lurk()` scores that, `plot()` gives him his own search: 5 turns ahead on Normal and Hard, no slips (`ass` in LEVELS). On Easy he slips like the rest. `hope` in think(): if he's lost whatever he does, he still takes the move that held out longest.
- Fixed: the bait (Wizard stepping out, he strikes and is taken back), which worked on every level before.
- Better, not gone: a hero right beside him (Devan's way). tools/beside.js, Normal: Wizard beside him, taken next turn 12% of times (was 26%). Warrior beside him, still about 80% (was 88%), but the practice player gets there a third as often.
- He starts 1 square further back than before, beside the stone (Devan's yes, 5:28 PM; map in quests.js). The old start lost him by move 3 to one Warrior opening (row 8, one right of the middle) whatever the enemies did. tools/opening.js: now only a trade is left (he takes the Warrior, the Archer shoots him).
- To answer that opening he looks 5 turns ahead on Normal too, and his friends cover him when leaving him alone would cost him (`cover` in LEVELS, the end of plot()).
- RULES.slip in engine.js: false = his strike can't pass a square next to another hero. Devan had it removed at 5:28 PM and brought back at 5:45 PM. The card text in words.js goes with it. Forks two heroes side by side from 8 squares with the rule, 26 without.
## The clock on Hard (Devan, Dec 25: "Hard mode should also have a timer", "Maybe 5 minutes?")
- 5 minutes for the whole raid: CLOCK in game.js, in seconds, per level. At 0:00 the raid is lost.
- Runs only on your turn with the board in view. Stops while enemies move, in story moments, in the background, and with a sheet open; the board is hidden then, so nobody thinks behind the menu. Closing the page keeps the time left.
- Shown in the top left corner with the turn under it. Gold in the last minute, red in the last 15 seconds. A Hard raid takes about 40 turns in practice games, so 7 to 8 seconds a move. The practice numbers don't include it.
## What changed in each file, Dec 25, 5:15 PM (for the app version)
engine.js: W, LEVELS, score, lurk, think (skip, hope), plot, answer. game.js: the clock block at the top, done() in place of D.over(G) on the screen, level changes (setLevel, fromStart), ending, saving `left`. index.html: id turnword. quests.js: story.late. style.css: last lines. words.js and scenes.js not touched.
Since then (5:50 PM): engine.js (RULES.slip, LEVELS, think: eyes, first; plot), quests.js (start square), game.js (a raid saved on an older map starts fresh with the whole clock).
## Weak spots
Lich King has to fall in nearly every win. Archer often dies early. Games may run long.

## Since Dec 25, 9 PM PT: live as the first Chess Quest
The raid's source is now src/quests/frame in the repo (main faabc53). The page/ folder here is the older private version. See ../quests/going-live.md.

## New Hard and Impossible (LIVE Dec 26, 7:48 PM, main 28b9e0d8)
Impossible = the old Hard, unchanged (others look 4 ahead, cover 150, 5 minutes). New Hard = others look 2 ahead like Medium but never slip, cover 250, 10 minutes. The Assassin plays the same on Medium, Hard and Impossible (5 ahead). Easy and Medium untouched.
Practice games, no clock, cut at 120 turns. Careful = 2 ahead, small mistakes. Sharp = 3 ahead, none.
| | Careful | Sharp |
|---|---|---|
| Medium | 17% (371 with the earlier 240) | 45% (120, earlier) |
| New Hard | 11% (222) | 28% (65) |
| Impossible, was Hard | 4% (253 with the earlier 120; tonight alone 2 of 133) | 20% (64) |
Sharp wins take about 60 turns on new Hard, about 90 on Impossible: 5 minutes is then 3 seconds a move.
Tried and dropped (careful, small samples): 3 ahead with cover 150: 3%, 3 ahead without extra cover: 5%, 2 ahead cover 150: 4%, cover 200: 8%, cover 300: 19%, no extra cover (350): 24%. So how much they protect the Assassin (cover) matters more than how far they look.
Tools: levels.mjs (runs beside the repo's engine.js and dungeons.js), levels-tell.py.

## The Wizard's prism flash (practice games only, Dec 26, about 11 PM; nothing in the repo or on a test copy)
Devan's idea: instead of moving, the Wizard stuns every enemy he can see within some squares, then recharges. "A very slight advantage." 1,931 practice games, no clock.
Built in a copy: tools/flash/fl.js (FLASH settings at the top; run.mjs, tell.py, uses.py, games.jsonl beside it). Stone blocks the light, pieces don't. Not while he holds the chest.
**Main finding: a stun of one enemy turn is worth nothing** (range 5, every 6 turns: 10%, same as no flash), because the flash costs your own move. Two enemy turns gives one free move, and that is what helps.
| Two turn stun, all ranges and recharges together | Without | With |
|---|---|---|
| Medium, careful | 17% (454) | 24% (147) |
| Hard, careful | 9% (312) | 16% (822) |
| Impossible, careful | 4% (336) | 3% (145) |
| Hard, sharp | 37% (147) | 44% (145) |
| Impossible, sharp | 20% (145) | 28% (82) |
"Without" adds tonight's games to the earlier ones.
Hard, careful, by setting (62 to 90 games each, plus or minus 7 to 10): range 2 every 10: 14%, 3/10: 19%, 4/10: 17%, 5/10: 15%, 4/6: 17%, 4/15: 19%, 3/15: 18%. No real difference between them. Charged only after 10 turns: 8% (83), after 15: 16% (61): unclear. Bosses immune: 16% (83). Enemies that don't know about it: 18% (62).
How it's used: about once a raid (4 in 10 raids never), at most 9. Hits 2 enemies. 6 in 10 with a hero under attack, 7 in 10 before the chest is lifted. 1 in 5 is followed by taking a stunned enemy, mostly a Skeleton, then the Lich King. The Assassin is hit by 1 in 4 flashes but taken after it in under 1 in 100, so he isn't easy prey. With a two turn stun and 6 or more turns to recharge, flashes can't be chained.
Rules used: a stunned enemy can be taken and guards nothing; it works on the Lich King and the Dragon; the enemies know when it's charged.
Pick: 4 squares, two enemy turns, 10 turns to recharge, ready at the start. Runner-up: the same with 15.
Limits: the computer player looks only 2 or 3 turns ahead, so a person may plan better flashes. Settle by playing.

## The burst, BUILT on a test copy (Dec 26, 11 PM; on Devan's "Build the burst", 10:46 PM), LIVE Dec 26, 11:14 PM
LIVE on his "Put both live" (11:07 PM), with the Warrior's two steps in one tap: main e9a4e897, 577 tests pass, no database change. Seen live as a visitor on Hard: both work. Going back: `git revert -m 1 e9a4e897`, push, publish. What follows was written before that.
Try it: (a private test copy) (free Render site, branch quests-copy, never merged into main).
Branch prism-burst 6b0722be, on top of two-steps-one-tap ca210357 (so it also has the Warrior's two steps in one tap), from main eaab37af. 563 tests pass, no database change.
**For any quest:** `powers` in dungeons.js, by the hero's letter: `powers: { Z: { name, call, range, turns, recharge, first } }`. The board, the button, the cards and How to play all read their numbers from there. A quest without `powers` plays exactly as before (checked move by move).
- engine.js: Dungeon.lights(g, square) = the enemies it would hit, Dungeon.burst(g, square) = the move, or 0 while it can't. g.stun = turns each enemy still misses, g.rest = turns until each hero's power is ready. A burst is written down as a LIFT that stays on its own square (kind BURST).
- game.js: the block "Powers". burstShow(square) is the light and sound, so a story moment (The Road) can play it too: play the move with D.play, or show burstShow alone.
**On screen:** tap the Wizard: the enemies it would hit glow in prism colors, and a button beside the Wizard's words says Burst, stuns 3. One tap does it. Gray with "hits nobody" or "in 7 turns" otherwise; a tap on it says why. Stunned enemies keep the glow and carry the number of turns they still miss. A small staff stands beside the Wizard: its prism shines when ready, and counts the turns while it recharges. One line the first time it would hit somebody. With animations off, the light is still.
**Raids from before:** a raid begun before the release can be finished and its win still counts: the check also accepts enemies that didn't reckon with the burst.
**Going live (only on Devan's own yes):** join main, run the tests, merge prism-burst (not quests-copy), publish. It takes the two-steps move live with it, so his yes has to cover both. Going back: revert -m 1 the merge, publish; a raid with a burst in it then stops at that move.
Not checked: a real phone, how the sound sounds.
