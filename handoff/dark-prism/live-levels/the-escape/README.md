# The Escape, first quest of the realm (drawn Dec 26, 2026). Drawings only, nothing built, repo untouched.
Devan's own words: quests are a series, called a realm; Dungeon Raid needs a prequel; the Warrior escapes captivity; he frees another prisoner, the Archer; he finds his shield in the second quest; the name is The Escape. Everything else below is a suggestion, not agreed.

## Pictures (phone width)
1-map, 2-title, 3-story, 4-alone, 5-before (rescue), 6-free, 7-together (after), 8-alarm, 9-out. Boards 4, 5, 7, 8 are positions from one practice game, dots and red squares worked out by the rules.

## How it plays
- Goal: both heroes through the gate. Lost if either one is taken ("They put you back in the cell.").
- Quiet: the guard walks 8 squares, one a turn. The three others stand still. A guard still takes a hero who ends a turn where he can reach (a Skeleton: 1 square diagonally).
- The Archer's door: the Warrior steps on it, the Archer joins. That is the whole turn.
- Alarm: the first guard that falls rings it. From then on all enemies move as in the raid (one a turn), and the Assassin comes in by the gate after 3 enemy turns.
- Teaches: the Warrior's two steps, then danger squares, then the Archer's shot, then staying together against the Assassin.
- Levels: the same as the raid (Easy they miss a lot, Medium slips and 2 take backs, Hard no slips, no take backs, a clock). Clock drawn as 3 minutes, a guess.
- Prize: a bronze, silver or gold key instead of a chest, since no chest is won here.
- Ending leads to The Road: the Lich King is ahead with the treasure and the shield.

## The map (dungeons.js style; k the Archer's door, c the Archer's cell, p the walking guard)
See source/practice/f.json. walk = the guard's round. onLift there = what the alarm brings.

## Practice games (computer against computer on a rough copy of engine.js, 32 to 100 games each, about 25 to 30 turns a game; none are people)
Careful player, wins. Sneaks to the Archer first: Easy 92%, Medium 93%, Hard 84%. Fights straight away: Easy 98%, Medium 69%, Hard 47%. The rest are mostly unfinished after 50 turns when sneaking, lost when fighting. Hard thought for 0.3 s a move here, 2 s in the real game, so it will be harder.
Without the Assassin the careful player won every game. With the Assassin coming in from the hall instead of the gate, sneaking lost nearly every time.

## The Warrior without a shield
Engine: one switch per quest in shielded(). Art: nothing, the piece is a helmet and the shield is only the gold arc, which isn't drawn. His card needs its own words. The raid's cover shows him with a shield, so The Escape needs its own cover.

## What has to be built
New rules (about 30 lines in the rough copy, plus tests): reach the gate instead of carrying the chest, both heroes out, the door that frees the Archer, the quiet phase with the walking guard, the alarm, how the computer weighs it all. Engine changes must not alter the raid: wins waiting on a phone are checked with it.
New on the screen, the bigger part: game.js, scenes.js and page.ts are written around the chest, the dragon and the name Dungeon Raid (page.ts has the name in its header; game.js says chest about 50 times). Texts, story moments, end screens and How to play have to move into each quest's description. Bars, cell doors, the guard's round.
Around it: three key pictures as badges with their database rows, a cover and share picture, one row in builtin_games, the win check for the new goal, a next quest button, later a page for the realm.
Used as it is: the board, tapping, danger squares, the computer player, levels, take backs, clock, saving, music, sharing, likes and comments, all piece art.
Size: a medium job, clearly more than a new map, clearly less than Dungeon Raid was. The Road and The Gate get cheaper after it.

## Would touch something live
The raid's story screen says "Your mission". Devan now calls each story a quest, so it would read "Your quest". Ask before changing it.

## Drawing again
source/draw.mjs with @resvg/resvg-js, images as png from src/quests/frame/img, fonts in source/fonts. states.mjs makes the positions.

# Concept 2, Dec 26, about 6:45 PM (concept-castle-at-night.png). Replaces the map above, not the story or the end.
Devan, 6:35 to 6:36 PM: something in the cell to escape with; get your sword before you can attack; "What makes good chess like game play?"; the level "should be more distinct from the other dungeon level"; "Right now we should just do game design concepts". So: no building, no build question.
- Map: castle yard at night, water in the middle, four ends: Warrior's cell south, sword west, Archer north, gate east. Source: source/practice/v2.json (w sword, ~ water). Purple night tiles exist in the game (boards/night_*).
- Without the sword the Warrior walks but takes nobody. Arrows fly over water, not through stone (new rule).
- A loose bar in the cell opens the lock. Not in the practice games.
- Practice games on a rough copy, careful player, 24 to 32 each. Sword first: Easy 97%, Medium 91%, Hard 75%. Archer first: Easy 84%, Medium 91%, Hard 71%. About 20 turns. On the first map with a sword added the two orders were also even (Medium 79% and 80%).
- My earlier key grab idea is dropped: waiting for the guard isn't a choice.

# Rules a player could pick for their own quest later
Devan, Dec 26, 6:39 PM: players should eventually be able to build realms too, with "characters and other themes and levels that tie together with maps"; a single quest stays fine on its own. So The Escape should be described by parts like these, not by code of its own. Suggestions, nothing agreed or built.

| Part | In The Escape | Other uses | Reusable? |
|---|---|---|---|
| Goal | every hero reaches the gate | bring an item to a door (the raid), take one enemy, last some turns | yes, pick one |
| Item on a square | the sword: gives a hero its attack | the shield on The Road, a key, a bow | yes: which square, which hero, what it gives |
| Locked door | the loose bar opens the cell | any door and the item that opens it | yes, the same item part |
| Hero to free | the Archer, by stepping on the door | any hero joins when a square is reached | yes: hero, square |
| Water | blocks walking, not arrows | lava, a pit, a gap | yes, a kind of square beside floor and stone |
| Guard on a round | circles the water | any enemy with a drawn path | yes: enemy, path |
| Alarm | the first guard that falls wakes the rest | a square stepped on, an item taken | yes, as "when this happens" |
| Arrival | the Assassin, 3 turns after the alarm | the raid's Dragon after the chest is lifted | yes, exists today as onLift, needs other starts than the chest |
| Theme | night tiles, castle walls | the raid's stone | yes: tiles, walls, music |
| Story moments | start, Archer free, alarm, out | start, chest, dragon | yes: words tied to "when this happens" |

One-off, to avoid or turn into a part: the text in game.js that names the chest, the dragon and the raid; how the computer weighs a position, which must follow from the goal and items so it also works for quests nobody tuned by hand.
Between quests of a realm: which heroes come along and what they carry (Warrior with sword, no shield, plus Archer into The Road). Nothing does this today.

# BUILT on a test copy, Dec 26 (replaces both maps above; not live)
Devan: a corridor 4 wide with 2x2 cells on both sides; build level one on a test copy. Copy: (a private test copy) . Release branch: the-escape (from main 0ac8014d). Copy branch: the-escape-copy, never into main.
- Board 8 wide, 11 long: gate at the top, five cells a side, Warrior bottom left, sword in a cell on the left, Archer in a cell on the right.
- Enemies: three Skeleton guards (one walks a 14 square round), one Crossbowman (Devan: one square diagonally, shoots 3 straight; my rule: not at a hero right next to him). The first that falls rings the alarm, the Assassin comes through the gate after 5 enemy turns.
- Loose bar opens the lock, no attack without the sword, no shield, both out of the gate wins. The gate only opens once you have the sword AND the Archer: without that rule, skipping the sword won more practice games (88 to 100%) than getting it, so there was no choice. Bronze, silver, gold key as badges. Hard has a 4 minute clock.
- Practice games with the final rules, computer against computer, 12 to 16 each at full thinking time: Medium 81% sword first, 56% Archer first; Hard 58% both ways. Easy 75 to 88%. Sword first takes about 31 turns, Archer first about 25: slower and safer against quicker and riskier. None are people.
- Dungeon Raid: about 250 practice games on old and new rules, 19,000 positions, no difference; saved wins still count.
- The quest is data in src/quests/frame/dungeons.js: map, rooms, things (what they open, arm or free), walk, onAlarm, goal, clock, words, look.

## Second version, Dec 26, 7:50 PM (after Devan played Easy; replaces the guards, map and numbers just above)
- His words, 7:31 PM: "a bit too easy, although I did try it on easy mode", "you should have to get a key before freeing the Archer", the other guards "should be coming for you", "we need a better symbol for the crossbowman". He likes the interactive tutorial.
- Three guards (2 Skeletons, 1 Crossbowman, was 4) start by the gate and hunt from turn 1. The walking round and the quiet phase are gone.
- Key: a thing that opens another thing's square. It lies in the bottom right cell, the sword moved to the third cell on the left (closer), the Archer's cell stays. Order is still the player's choice.
- Easy misses less than in Dungeon Raid (slack 80 against 140), through `levels` in the quest's data. Raid's levels are untouched.
- Practice games, 60 each, a middling computer player: Easy 85% sword first, 75% key and Archer first; Medium 33% and 38%. A strong one: Easy and Medium nearly always, Hard about 63%. About 23 turns for a strong player, 40 for a middling one. (The first version: middling 94% on Easy.)
- Crossbowman redrawn: before-and-after picture crossbowman-before-after.png, source crossbowman.mjs.

## Third version, Dec 26, evening: a sneaking puzzle (replaces the guards, maps and numbers above; version 2 is kept on branch the-escape-v2)
- His words, 7:51 to 7:53 PM: version 2 on Easy "felt boring and easy". "each level should feel a little bit more like a puzzle that you have to solve, including how to get past or defeat enemies. There should be more guards, and maybe you're trying to sneak past them undetected", "maybe you pry the door open which alerts the guard near you who will be chasing you until you get your sword or whatever", "you should have to choose between freeing the Archer and getting your sword", "It should make you have to think a little bit more on your toes".
- What was wrong, measured: in version 2 nobody was near you on 52% of Medium's turns (Dungeon Raid: 11%). Now 13 to 26%.
- How it plays: every guard walks a fixed round, one step on every enemy turn, all at once. A light shows what he sees (1 square ahead, then 3 wide; 2 squares deep on Easy, 3 on the others), an arrow shows his next step, tapping him shows the round. End a turn in the light and he shouts (!), then chases, 1 step a turn. He gives up after 2 turns without seeing anybody (`quits`, 0 is never). Prying the cell door open and a sword fight are loud: the nearest guard comes. An arrow is silent. Skeletons carry shields: only from the side or behind. A fallen guard is relieved through the gate after 8 turns. New Wait button. Nothing is left to chance.
- Three boards, one per level: Easy 4 guards, Medium 5, Hard 6 (6 minutes). No alarm and no Assassin any more.
- My picks, not agreed by him: shields, the shape of the light, relief guards, giving up after 2 turns, three boards, the Wait button, no Assassin.
- Practice games (careful computer player): Easy 98% in about 35 turns, Medium 96% in 30, Hard 83% in 45, rest unfinished. A player who looks less far ahead: Medium 70%, Hard 56%. Every board can be won sword first and Archer first, with and without a fight.
- Portraits (Devan's "Add them", 8:26 PM): warrior-captive when the story opens, warrior-sword when he takes the sword, archer when he's freed; 720 wide, 56 to 84 KB each. `faces` in the quest's data, img/face-*.webp. Dungeon Raid's story is unchanged.
- Checked: 23 quest tests; Dungeon Raid old rules against new, 93 games (7,229 positions), no difference; on the test copy the computer won Easy (36 and 30 turns), Medium (26 twice) and Hard (42). Not checked: a real phone, a person playing.
- Test copy only: the first steps show once more for somebody who has played before, since the game changed.
- Tools: source/puzzles (gen.mjs makes and tries random boards, judge.mjs judges one, solve.mjs finds ways through, games3.mjs plays the real quest and writes won games for the tests).

## Going live (only on Devan's own yes; he said 7:55 PM "Wait for the map": together with the map, once every quest before Dungeon Raid is made)
1. Join the newest main into the-escape first (the Quests thread has a "suggest a quest" link waiting), tests green.
2. Run supabase/migrations/20261228010000_the_escape.sql before the code (three badge rows, one builtin_games row).
3. Merge, publish, look as a visitor. Going back: revert the merge, publish, leave the database.
Afterwards: suspend the Render site.

## Devan on the third version, Dec 26, 8:50 PM (discussion, change nothing until he agrees)
- His words: "This is a lot more fun. I feel like the crossbow guy is not really much of a threat, but the guards are a lot harder. It's not clear how they can see you or when they stop trying to find you. That part of the game could be a little bit better. Before you make any changes though, let's discuss that".
- What the code does: light() is empty once a guard chases. After that he "sees" anybody in the corridor at any distance and in any direction (all corridor squares share ROOM -1), or in his own cell, or on a neighbouring square. He also walks towards the nearest hero while not seeing him, until `quits` (2) runs out. Nothing on the board shows this.
- Suggested to him 8:55 PM, not agreed: light stays on in a chase and is the only way he sees; when he loses you he walks to the last place he saw you under a "?" that counts 2, 1; then back to his round. Trade-off told: easier to shake off, light may need to reach further in a chase.
- Crossbowman, practice games with a careless player: 98 of 3,033 catches on Medium (3%), 1% on Easy, under 1% on Hard. He only ever looks down from the gate. To discuss next, one subject at a time.

## Fourth round, Dec 26, 8:56 PM: he said yes to the light being the only way a guard sees
- His words: "Yes, and maybe the guards light needs to be explained in the beginning tutorial a little bit better, it's not clear that it's a dark dungeon and he has a light. It seems like he should be holding it so that he can see in a triangle out in front of him".
- Built: light() works in every mood, a triangle 1, 3, 5 wide; raised (3, 5, ...) and one square longer once he's after somebody. Six numbers a guard in g.men (search and last square added). Lost: he walks to where you slipped away (`trails`), looks around for `quits` 2 turns, turning clockwise, then goes back. On the board: lantern in his hand, dark stone, "!" sees you, "?" lost you, then 2, 1.
- My pick to keep it a fair fight: once he sees you he runs, up to 2 squares a turn (`pace`). Without it a careless computer player won 80 to 95%.
- Practice games now, careless player: Easy 69%, Medium 54%, Hard 47% won (before: 46, 41, 16). Careful: Easy 95, Medium 93, Hard 89 (before 99, 70, 53).
- Crossbowman idea put to him 8:57 PM, NOT agreed: paces from side to side at the gate with a long narrow beam straight down the corridor; aims a turn, then shoots whoever is still in it. The engine already understands `beam: true` on a guard, no level uses it. In practice games with it he made about a quarter of the catches on Easy and Hard, but only 4% on Medium, where the map keeps you out of his line.
- Tool: source/puzzles/try.mjs (practice games with changed numbers).

## The opening, Dec 26, 9:14 PM: his "Add the intro"
- The 17 second clip's four scenes, words and music, rebuilt in the game instead of shipping the 5 MB video: four pictures (img/open-1 to open-4 .webp) and music/opening.mp3, about 0.7 MB. The camera moves and the words are drawn live. Data: `opening` in dungeons.js; `openingScene()` in scenes.js.
- Plays once per player, before the story screen and the first steps. Skip is there from the first second. Again from How to play, "Watch the opening". Sound follows the game's switch. Animations off: straight to the story words.
- Story screen still says "The Lich King took your castle in the night.", which repeats the clip's first line. My pick: drop that sentence there (somebody who skips the opening then never reads it). He said "Drop it" (9:27 PM): it is out (4815378).
- Tried on the test copy (the-escape-copy 6c27050, live 9:19 PM): opening to the end, watched again, Skip in the first second; the computer won Easy (31 turns), Medium (28) and Hard (34). Not checked: a real phone, a person playing, how the music sounds, animations off, switching sound during the opening.

## Fifth round, Dec 26, 9:34 PM: "I can't even escape the first guard. He's too fast"
- His words (main chat): "The game is a lot better, but it feels really hard now. I can't even escape the first guard. He's too fast".
- Why: the running guard was my pick, and the practice players used to judge it think ahead. source/puzzles/newbie.mjs is a first-time player: sees only the light on the board, doesn't guess what a guard does next. On the old version, prying the door at once, the first guard caught that player 100 times out of 100 on Easy and Medium. Always judge a level with newbie.mjs too, not only with try.mjs.
- Now on Easy and Medium: a guard who is after you takes 1 square a turn (you take 2), his light keeps its size, he walks to where he saw you last and not to where you slipped away. Rounds moved so no guard starts next to your door. Hard is unchanged: 2 squares, wider light (pace, reach, raised, trails now stand in Hard's own settings).
- The way out: run to the cell above yours and hide there. Tried at 24 different moments: always works on Easy, never gets you taken on Medium.
- First-time player wins, with a random pause before the door: Easy 15% before, 49% after; Medium 0%, 24%; Hard 0%, 0%. Taken by the first guard: Easy 53% before, 7% after (0% when he pries at once); Medium 81%, 1%. Computer players that think ahead: Easy 100%, Medium 97 to 100%, Hard 61% careless and 91% careful.
- The first steps are now played for real on the Easy board: take the bar, pry the door, run, hide, watch him give up (`go` and `rest` steps in `intro`). 12 steps instead of 8, Skip works at any time.

## Sixth round, Dec 26, 10:03 PM: "Build him" (the tougher Crossbowman)
- On Medium one Crossbowman paces the whole width at the gate; on Hard two of them mirror each other (outer columns, then inner). Easy keeps the old one who stands watch.
- `beam: true` on a guard: his light is one long line down the corridor. End a turn in it and he stops and aims (red dashed line, "He's aiming! Get out of his line"); end the next one there too and he shoots. Out of it, he lowers his crossbow for a turn and paces on. Walls, bars and anyone in between stop it. He never leaves the gate and doesn't come for noise. No shield.
- His card differs per level: words.bow.beam in dungeons.js, wordsOf() in game.js.
- Beginners (newbie.mjs now has two: careless, and CARE=1 careful; the numbers in the fifth round are from an earlier careless one). Medium: shot in 21% (careless) and 24% (careful) of games, was 8% and 5%; won 30% and 42%, was 27% and 43%. Hard: shot 8% and 10%, was 4% and 4%; won 0% and 2%, was 1% and 14%. Players that think ahead: Medium 97 to 100%, Hard 62% careless (61% before), all of 25 careful games.
- So Medium is about as winnable, he just matters now. Hard got harder for a careful beginner.
- Two fixes found while playing it: when a guard stands between him and you, the red line stops at the guard and the words say "He's aiming, but a guard is in his way" (the Crossbowmen are listed first in dungeons.js on purpose, so they act first and that is always true). And the "You were caught" screen said "Your Archer was taken" even when it was the Warrior; it now names the right hero, and says "The Crossbowman shot your Warrior" when he did.

## Seventh round (Dec 26, 10:24 PM on, Devan's words: "a clean triangular beam", "move two squares at once")
- Light: one clean triangle straight out of the lantern, which now hangs in front of the guard. It covers the middle of every square he sees and of no other square, and only walls, bars and people cut it off. The Crossbowman's is one long thin triangle. It goes dark while the guards walk.
- The Warrior goes two squares with one tap (small dots). One step, then the second, still works. Taking somebody on the first step still has to be done step by step.
- The same for Dungeon Raid, where the arc on a dot shows which way his shield will point. Alone, on live main: branch two-steps-one-tap. Not live.
- 10:45 PM, Devan: "cannot kill a guard two steps away". Cause: the shield covers a guard's front and both front corners, so a guard facing the Warrior two squares away can't be taken, and nothing said so. Also, a tap near the edge of such a guard could count for the dot beside him and walk the Warrior there. Now a tap on an enemy is only ever about him, and he says why: shield, no sword yet, or a wall between. A second tap shows who he is. The rule itself is unchanged. Same in branch two-steps-one-tap.
- 11:10 PM, Devan: "soften the light beams of the guards so they look more like light in a dark room". Now each light has three layers (a wide soft triangle, a narrower bright one, a round glow at the lantern), blurred and fading out with distance; the outlines on lit squares are gone. Which squares he sees is unchanged. He also said "Keep the shields" (11:09 PM).
- 11:28 PM, Devan: once the Warrior has his sword, his piece on the board should have one; the raid's Warrior "just doesn't have a sword in that one, but should". One new drawing, `war-sword.webp` and `big-war-sword.webp`, used by both. In The Escape it shows from the moment he picks up the sword (`artOf` in game.js), in the raid always. His shield is the gold arc the game draws, not part of the picture, so sword plus arc is "sword and shield": The Road gets it by itself once it gives him his shield. Drawing and scripts: `../warrior-symbols/` (draw.py, draw.mjs, pack.py). The Necromancer's raised Warrior is unchanged.
- The raid's part alone, on live main 879e4810: branch `warrior-sword` 40467a0. Not live; only on Devan's own yes, released by the Quests thread.

## Dec 26, 11:33 PM, Devan: "It still feels like the crossbow doesn't quite do enough or make enough of a threat. Maybe there just needs to be two of them?"
- Practice games (newbie.mjs, IDLE=1, 300 and 400 games each, careless / careful beginner), Medium: now shot 21% / 25%, won 28% / 43%. Two at the gate: shot 51% / 68%, won 2% / 11%, too hard (the same without one Skeleton). One at the gate plus one pacing the bottom row looking up, in place of the Skeleton on row 3: shot 31% / 38%, won 44% / 45%. One shooting across the corridor: shot 22% to 37%, won 33% to 66%. A player who thinks a turn ahead was never caught in 60 games.
- Easy: today's standing Crossbowman never shot anybody. Pacing at the gate (beam): shot 10% / 12%, won 44% / 63% (now 42% / 65%), so not harder.
- Suggested, NOT agreed, nothing built: Medium with one at each end (`{ is: "x", walk: [[10, 6], [10, 3]], look: [0], beam: true }` in place of `[[3, 3], [3, 6]]`), Easy with the pacing one. Scripts: source/puzzles/crossbow-trials/. If built: words (levels, card "at the gate"), row 10 and the first steps on Easy need a look.
- 11:39 PM, Devan: "Sure, I'd like to try it". BUILT, d333491 on the-escape (d50001a on the-escape-copy). Medium: the second one paces [10,6] to [10,4] looking up, not to [10,3], because there he could stand in front of your cell door. 400 practice games each: careless beginner shot 37%, won 36%; careful one shot 34%, won 57%. Easy: the one at the gate paces too. Hard unchanged. The first steps still always work on Easy.
- Then d6568ba (copy 4bae6d7): the red aiming line points the way he looks; "You slipped out of his light" only when nobody else sees you.
- 11:57 PM, Devan on the two Crossbowmen: "Yes, that's better". Settled.
