# The Road

## NOW, Dec 29, 1:05 AM (wins over everything below)
LIVE in the game since Dec 29, 12:52 AM, all three levels, main 8b6018d3 (going back: dark-prism/map/going-live.md, top). The private test page ((a private page of Devan's)) has the same level. The map is 64 rows; the rules are in the comments of dungeons.js (`parts`, `weeds`, `twos`).
1. Start: three short torches, obstacles, two hounds from the first turn.
2. Brush: walk through it a square at a time, never with a torch. Her burning arrows clear a path, relit on flames or ash. First bridge burnt behind them, a few hounds ahead, more down a trail out of the forest.
3. Skeletons in the corridor: hounds in twos until the skeletons are gone, hounds from behind after that.
4. Broken bridge: last stand, two rounds in the dark, the Wizard.
Either hero can put the torch down and take it up again. In the ground it burns on, keeps nobody away and lights her arrow.
Tools: source/four-parts/ (join: whole game, p2: the brush on paper).
The three paintings (shield, river, dark) are in. Stage by stage test: source/four-parts/join/stage.mjs.
Easy (hints in words) and Hard (clock, start over) use the same road; only the hunt differs. Wins of the first Road still count (src/quests/before).

# BUILT Dec 28, 9:55 PM: the four-part Road, Medium only, on Devan's private test page. NOT live. This wins over everything below.
Page: (a private page of Devan's) (same link as before; the jailer and brush fire version is gone from it). Branch the-road-four-parts, 3019e04, from c8dd0ba. Before going live it has to join main 30667c9 or newer (new hero piece, camp).
- One board, 54 rows by 7. Torches burn 24, 12, 5, 4 and 8 turns. Ash glows 3. Settings: levels.normal.hunt in dungeons.js; every setting is explained in the comments on top of that file.
- Part 1: hounds come one at a time, trees and rocks in the way. Part 2: six hounds behind and three ahead, more from behind every turn; brush in the way and a footbridge that burns. The second crossing, at her shooting spot, is flat stones that don't burn, or she could be stranded. Part 3: five skeletons with shields set off on turn 8; his shield lies in the ashes. Part 4: four hounds, two dark rounds, six more eyes, then the Wizard, bridge of light, END.
- Losing on Medium goes on from the last torch; after three losses at the same one also from the one before.
- CHOSEN BY CLAUDE, told Devan or small: shield found in the ashes, flat stones, all numbers.
- Practice players (samples of 24 to 100 games): part 1 together 77%; part 2, knowing a way but slipping one move in ten: 13 of 24 free to burn the bridge, 9 of 27 never burning it (so burning helps, but is NOT strictly needed on the real road); part 3 looking one turn ahead 48%, never using fire 32 to 42%, missing 3% of dangers 28%; part 4 68%.
- Checked: one whole game won by tapping, 106 turns, 393x760 and 360x600; losing and going on; reload; menu; practice; The Escape, The Gate and Dungeon Raid still open and play. 77 quest tests pass. NOT checked: a real phone, sounds and music, the full app build, other test files that need packages.
- Easy and Hard still hold the old short road with the jailer, and the shared words no longer fit them. The page offers Medium only.
- Tools: source/four-parts (base.mjs quest and settings, solve2.mjs part 2 search, bot.mjs one part, whole.mjs all four, play.mjs taps a saved game, flow.mjs loss, menu, practice, publish4.mjs page).

# The Road, level two of Dark Prism

## NEWEST ON THE TEST PAGE: the brush fire, Medium only (Dec 28, 9:48 AM). Private test page only, NOT live. The parts below still hold.
Devan, Dec 28, 9:31 AM: "Build the fire" (his idea from 9:04 AM, words in the next part). No wolf fight yet: that comes after he has felt the fire, and gets planned with him first.
- Rule: a row of dry brush closes the road in front of the second torch, for hounds too. Whoever carries a torch beside it taps it to set it on fire (takes the turn, he stays put, keeps the torch). The lit square waits one enemy turn, then the fire goes one square further every turn, 8 ways, through brush and dry grass. A square burns 2 enemy turns (the first one 3), then it's open. What burns next glows orange a turn before. A hero there when it catches is lost ("The fire got you"), a hound there is gone. No hound comes beside flames. The road itself is bare, so there's a safe place to wait.
- Medium's first torches burn 12 turns, OLD 11: at 11 the way to the Wizard was as hard as Hard. Easy and Hard: no brush, unchanged. The jailer: unchanged.
- Saved by the Wizard on Medium, newcomers best to messiest, 60 games each: 90/72/38 (before the fire, 11 turns, 30 games: 95/65/35; at 11 with the fire 65/53/32). Hard for comparison 82/56/34. The second torch is reached about turn 11. Lost to the fire: 2 to 8%. Careful player: 11 of 14 saved. Whole level: careful 5 of 12 won, beginner-like 1 of 40 (before the fire 4 of 80).
- Code: engine.js g.fire, BRUSH, GRASS, spread, catches, kindles; hunt.flame in dungeons.js switches it on; map letters b and :. Words for it (cards, guide, first people list) show only on a level with a flame.
- Branch the-jailer c8dd0ba, pushed. Quest and realm tests: 95 pass (5 new). Whole games won by taps on all three levels, no mismatch; lighting, take back, reload, losing to the fire, sideways, practice steps; The Escape, The Gate and Dungeon Raid open and play. Page version 1798480028-9ae4. Picture: fire-medium.png. Tools: source/fire/built.
- NOT checked: a real phone, sounds (it uses the dragon's fire sounds), full tests, type check, app build. Live main is now dfc58536: join it before any release.

## HOW THE FIRE WAS TRIED FIRST (Dec 28, 9:20 AM), practice games on a rough copy. Built since, see above.
Devan: "Too easy" (9:02 AM), on Medium; "The torch is so close that you can just go grab the second torch without much of a mental challenge"; "What would make it really interesting would be if you actually did have to attack some wolves to get to the next torch"; then on hounds guarding the torch: "it doesn't quite make sense that they would be guarding it... they are scared of it. Maybe there's an aspect where you have to light something on fire which creates a fire hazard for you as well. Not sure". So: no guarding pack, the fear of fire stays.
- Rule tried: dry brush blocks the whole road. The torch carrier beside it lights it instead of moving. A burning square burns 2 enemy turns, spreads to all brush and dry grass beside it every turn, then it's open. Whoever stands in grass that catches fire is lost. Hounds stay out of the light around flames. Trial `corner`: a hound in the light with nowhere to back off to crouches, and next turn jumps at whoever is beside it.
- Medium, newcomers best to messiest, saved by the Wizard, 30 games each. Today's level 100/73/50 at 12 turns a torch (95/65/35 at 11). Brush alone 83/73/30. Brush with dry grass on both sides and the road itself bare ("road") 87/67/50, burnt 3 to 13%, torch reached 1 to 2 turns later. Same with only a little bare ground ("hedgegrass") 23/3/13, a whole field of grass 0/0/0: only one hero moves a turn, so two can't both outrun it. Careful player on "road": 11 of 14 saved.
- The fight: hounds killed before the second torch hardly change with the brush (0.5 to 0.8 a game, today 0.5 to 1.2). Cornered hounds in a dead end with the torch (pit, pitroad, pitone, pitwide): 0.2 to 1.7 kills, but only 3 to 50% saved. So the fire gives a choice of when and where to stand; a fair fight with cornered hounds isn't found yet.
- Not tried: how it looks or reads on a phone, Easy, Hard, the rest of the level. Tools: source/fire (patch.py turns a copy of engine.js into the trial).
- Other places for the torch, tried first at 11 turns: far side 83/53/38, small pockets 75 to 85 for the best player, ten rows away 3 to 10. Changing the place alone makes it harder, not more interesting.

## Before that: closer torch, shorter burn, gold arrow (Dec 28, 9:00 AM). Private test page only, NOT live. The three parts below still hold.
Devan, Dec 28, 8:21 AM: "Make a little arrow at top pointing towards next torch". 8:22 AM: "Also make the torches burn out sooner but make one closer so you have to get to your next torch before the wizard saves you". (8:20 AM, on going live and installing packages: "Not yet". Don't ask again until he raises it.)
- Arrow: the marker at the top edge has a gold arrow that turns to where the next torch lies. When that torch is already in view, the arrow stands over the torch itself (under it at the very top edge). `onward` in engine.js is the torch it points at.
- One more torch per level, about 5 rows up from the start. A torch burns, old > new: Easy 20 > 13, Medium 15 > 11, Hard 13 > 8 (`fuel`). After the Wizard's light they burn as long as before (`after` 20, 15, 13), so the jailer's part keeps the difficulty he called about right.
- The Wizard saves nobody while the closer torch still lies there: he stays `wait` squares away from it. Once it's taken he comes down, no nearer to it than `halt` squares, so you have to go up to meet him.
- Words: "Get to the next torch! 11 turns of light left", "Hurry to the next torch! Yours goes out in 4 turns"; once it's taken "Both of you, up the road!" as before. Level texts have the new turn counts.
- Practice games, saved by the Wizard, three kinds of newcomers (best to messiest), old rule > now: Easy 100/88/75 > 98/88/50, Medium 98/69/39 > 95/65/35, Hard 53/30/12 > 83/60/38. So Easy is harder for the messiest player, Hard is easier to reach him than before. Whole level won, beginner-like, final numbers: Easy 20 of 80 (before 30 of 80, same day, same tool), Medium 4 of 80 (before 10 of 80), so the level as a whole got harder for them. Of those the Wizard saved, Easy 30% win (before 38%), Medium 7% (before 13%). Careful player on Medium 2 of 9 (before 5 of 16). If he finds it too hard: longer `fuel` or a smaller `halt` first. Small numbers.
- Tried and dropped: letting the jailer wait at his square until you're through the narrow part (made it harder, not easier: he then comes when the hounds are no longer stunned). Meeting the Wizard lower on the road costs wins too, hence `halt`.
- Branch the-jailer 3120c3a, pushed. Quest and realm tests: 90 pass. Three levels won in a browser, no mismatch; losing before and after the closer torch, take back, restart, reload; the practice steps; The Escape, The Gate, Dungeon Raid open and play. Page version 1798477160-dc58. Tools: source/jailer/tune.mjs (up to the rescue), mid.mjs (after it).
- NOT checked: a real phone, sounds, full tests, type check, app build. Live main is now f77358e7 (piece maker): join it before any release.

## Before that: up the road before the torch is out (Dec 28, 8:25 AM). Private test page only, NOT live. The two parts below still hold.
Devan, Dec 28, 8:12 AM, on the jailer's difficulty: "About right" (settled, don't reopen). 8:13 AM: "It needs to somehow be a tiny bit more clear that you need to move up on the road map before your torch burns out"
- Line at the top, OLD "Get both of you to the next torch", NEW "Both of you, up the road! 14 turns of light left", counting down; the last 4 turns "Hurry up the road! Your torch goes out in 4 turns".
- Torch card at the bottom, once somebody holds it, OLD "Step on it to take it. No hound goes into its light.", NEW "Yours goes out in 14 turns. The next one is up the road."
- The marker at the top edge now says "Next torch" (not on a sideways phone). The look up the road before turn 1 says "Get up here before your torch burns out" (OLD "Get to the next torch").
- No rule changed. Branch the-jailer 596610b, joined with live main ea460d5 (no clashes). Quest and realm tests: 89 pass. Three levels won in a browser, no mismatch. The Escape, The Gate and Dungeon Raid still open and play.
- Before going live, still to do: install the game's packages (needs his yes), full tests, type check, app build. A Road game begun before the release starts over, because the rules changed.

## Before that: the bridge line came too early (Dec 28, 8:15 AM). Private test page only, NOT live. The jailer part below still holds.
Devan, Dec 28, 8:01 AM: "The part that says the wizards light mended the bridge comes premature"
- Cause: the words came right after the Wizard's light (Medium turn 17, Easy 23, Hard 17), when the bridge is mended far up the road, out of view. First seen whole: Medium turn 45, Easy 38, Hard 41 in the same games. It was already whole when it came into view, so nobody ever saw it happen.
- Now (branch the-jailer aedba46): the light only says "Run for the next torch!" or "Your torch burns again. Run!". The board keeps showing the broken bridge until it's in view, or a hero is within 3 squares of it; then the view goes there, it mends in light, and a second later "His light mended the bridge". Medium turn 43, Easy 36, Hard 34. The rules didn't change: only what's drawn and said (`crossable`, `mend`, `settle` in game.js; "bridge" is kept with the cards heard).
- Same kind, fixed too: "The jailer has your shield, and he's coming" before he's been seen; "He whistled" before he's been seen; "On to the bridge"; the losing words "The Wizard's bridge goes dark" (now "The Wizard's light goes out" until the bridge has been seen).
- Tried in a browser: three won games, no mismatch; losing before the bridge; taking back past the light and playing on (it mends again at the right moment); restart; reloading; a big screen. 65 quest tests pass. Picture: bridge-mends.png. Tools: source/jailer/bridge.mjs, bridge2.mjs.
- LIVE (main ea460d5) has the same early bridge line, "On to the bridge" and "The Wizard's bridge goes dark". The jailer lines are only on the test page.
- NOT checked: a real phone, the sound, full tests, app build. Still open: how the jailer's difficulty feels.

## Before that: the jailer (Dec 27, 11:20 PM). On the private test page only, NOT live. This part wins over everything below.
Devan, 10:57 PM: "The jailer" (his pick of the three ideas in the next part). A yes to a test page, not to changing the live game.
- Page, same link: (a private page of Devan's) (story cards and princess pictures are in it now). Branch the-jailer 2feb052, pushed, from main 3bfa63e8. Main has moved to ea460d5f since (win screen and campfire): join it before any release. No database change.
- Rules: `hunt.jailer { pace, wake, whistle, pack, calm }` in dungeons.js. After the Wizard's light, from turn `wake`, he steps one square every `pace` turns toward the nearest hero (changes places with a hound in his way, never steps on a torch, stops beside somebody), turns to the nearest, strikes the 3 red squares in front at the start of his turn. Shield covers his front, also while stunned by the burst. Torchlight doesn't stop him. Every `whistle` turns he calls a hound (up to `pack`); nothing else brings any while he lives. When he falls every hound runs off, none come for `calm` turns, the Warrior has his shield.
- Numbers: Easy 2,4,9,2,7. Medium 1,2,4,6,5. Hard 1,2,5,6,5. In the practice steps he stays where he is.
- Practice games won, beginner-like player (`mid.mjs level 40 '{}' seed 10 0`), before the jailer > now: Easy 13 of 40 > 32 of 80, Medium 4 of 40 > 10 of 80, Hard 0 of 40 > 0 of 40. In those games he struck a hero 16 times on Easy, 45 on Medium, 8 on Hard; the old guard 0.
- Careful player (two turns ahead): Easy 9 to 11 of 12 > 15 of 18, Medium 11 of 28 > 9 of 27, Hard 2 of 9 > 2 of 9. A hero in danger on the turns before he falls: Easy 5 to 24%, Medium 33 to 58% (was about 18), Hard about 47 (was about 20). Small numbers.
- Won by taps on the page on all three levels, board compared every turn, no mismatch. Also seen: losing to him ("The jailer got you"), the 4 practice steps, the guide, The Escape, The Gate and Dungeon Raid opening and playing three turns. 65 quest rule tests pass.
- Tools: source/jailer. New sound sfx/jailer-whistle.mp3, made by source/sound/road-music.py `whistle`.
- NOT checked: a real phone, how the whistle sounds, full test suite, type check, app build.

## Before that: ideas for the middle (Dec 27, 10:55 PM). Only tried on a rough copy, nothing built. The Road itself is LIVE as part of Dark Prism (main 3bfa63e8).
Devan, 10:43 PM: "There is a spot after you meet the wizard in the middle of the game that nothing really happens. Also it seems like the guy holding the shield is not even difficult to defeat. What could we do to spice up the middle of the road level"
- He's right. After the Wizard's light the next hound comes on turn 4 at the earliest, then one every 6 turns, and everybody has a fresh torch. On Easy no hero was in danger in a single turn before the guard fell. The guard never moves; the Warrior steps beside him and strikes in one turn. In 59 practice games on today's rules he got nobody, not once.
- Idea 1, my pick: he comes for you. From the Wizard's light on he walks one square a turn toward the nearest hero, shield first (front and both front corners, also while stunned by the burst). Torchlight doesn't stop him. Every 4 or 5 turns he whistles for a hound. When he falls all hounds run and it's quiet for 5 turns.
- Tried (source/walking-guard, `node mid.mjs level N '{"prowl":1,"tough":1,"whistle":4,"scatter":1,"rest":5}' seed 4 1`, player who looks two turns ahead). Medium, 28 games each: won 11 today, 11 with him walking; he took a hero 8 times (today 0); a hero in danger on 18% of the turns before he falls today, 29% with him walking. Easy: 0 and 30%, still nearly always won. Hard, 9 games: about the same as today. Small numbers; not tried with a newcomer-like player.
- Idea 2, not tried: a Crossbowman in the trees who only sees whoever is in torchlight. (Dropped at the bridge on Dec 27, 12:12 AM, because it made the shield pointless there; here it comes before the shield.)
- Idea 3, not tried: a big hound that isn't afraid of fire; only the burst stops it.
- If he says yes: new branch from current main, private test page only. Not the queen, not the closer prism rule (the Castle's).

## Before that: his light grows out of the dark, and quiet hounds (Dec 27, 3:20 AM). Test page only, not live. This part wins over everything below.
Devan, 3:09 AM: "Okay that's better, but when the screen goes dark, the wizards light should be something that you see emerge and then flash ... Also, hound sounds are overdone. ... Maybe just use it less?" The difficulty is settled.
- Same page. Branch the-road 95e8a50, pushed. No rule or number changed.
- Light (game.js `lightCame`, `spark`; style.css `.spark`, `.bloom`): black and silent 0.9 s, a point at the top of his staff, grows 2 s, pulls together, white fills the board, then the rays. From the fourth rescue on a device: 0.55 s and 1.3 s. Reduced motion: a steady light, no white fill. Fixed: the black never faded, so the rays were nearly hidden.
- Sounds: `dog()` in game.js is the only way a hound makes a sound: howl once (first hounds), growl when one crouches at most every 8 turns, one growl for the first eyes, snarl on a jump, yelp at the flash, bark when a new pack comes at most every 20 turns. Steps, shooed hounds and the other eyes are silent. Four pitches in turn.
- Counted in the browser (ears.mjs): whole Medium game 49 before, 9 now; up to the rescue 25, 27, 28 before, 5 each now. Hard 10, Easy 9 now.
- light-rise.mp3 is new, made by source/sound/road-music.py `light`.
- 48 quest rule tests pass, three levels won by taps, no mismatch in three blind games.
- NOT checked: how it sounds to a person, a real phone, full tests, type check, app build.

## Before that: the Wizard comes for both heroes, Medium is fair (Dec 27, 3:10 AM). Still true, except where the part above differs.
Devan, 2:52 AM: "I just tried medium a few times and I no matter what I did I couldn't make it to the wizard with both characters. Did you test it? Is it even possible?"
- Same page, (a private page of Devan's) Branch the-road 265cd50, pushed.
- He was right about cfa9720. The numbers in the part below counted a rescue when ONE hero was near the Wizard and the hound happened to jump at that one. Both near him on Medium: 0 of 60 newcomer games, 0 of 40 games of the player who thinks a turn ahead. Newcomer saved at all: 3%. Without a single hound both could be there on turn 13 at the earliest, the very turn the torch died. And the wind blew as soon as one hero met him, so the other was always left behind.
- No mismatch between page and practice games: every turn of ten tapped games had the same board on the page as in the rules.
- Now: his light reaches 4 squares (`save`). The wind only blows once BOTH are within 4. He walks toward whoever his light can't reach yet, one square a turn, never into torchlight. `meet` is gone.
- Numbers: Easy fuel 20, walk 12. Medium 15, 5. Hard 13, 3. save 4 everywhere.
- Saved, by kind of player (both.mjs; new = heads for the next torch and avoids red squares, sloppy and messy waste more moves), before > now: Medium new 3 > 98%, sloppy 10 > 69%, messy now 39%. Easy now 100, 88, 75. Hard now 53, 30, 12. Both near him when it goes dark, Medium new: 0 > 87%.
- Whole quest won, player who thinks one turn ahead, 20 games: Easy 90, Medium 55, Hard 40%.
- He's in view for 3 to 5 turns before he saves you on Medium and Hard, longer on Easy when a player lingers.
- In about a quarter of the rescued Medium games the last dark turn did have a way out: a dash to the burning next torch.
- Tapped on the exact file that's on the page (same sha256): 6 of 6 blind newcomer tries on Medium were saved; full wins on all three levels.
- A route on Medium (blind.mjs seed 14): Warrior takes the torch on move 1; both go up together, about a move each, no waiting; first through the narrow passage on turn 13 to 14, second on 15 to 16; dark on turn 16, saved on 17.
- MINE, not agreed: reach of 4, walking to whoever is behind.
- NOT checked: a real phone, sounds, full tests, type check, app build.

## Before that: the next torch can be taken, and the Wizard walks down the road (Dec 27, 2:48 AM). Test page only, not live. Replaced where the part above differs.
Devan, 2:26 AM, main chat: "even if you reach the other torch, which you can by making a run for it, you don't even grab it" and "maybe the wizard is actually walking down the path from the other direction. You don't really see him cuz he's in the dark, and it's not super obvious, but it would be better if you could at least see him walking one square per turn down the path."
- Same page, (a private page of Devan's) Branch the-road cfa9720, pushed.
- The bug: only the first torch was real before the Wizard came. The others were drawn burning but nothing could pick them up (reproduced on all three levels in e2b3d75). Now all of them are real: stepping on the next one gives a fresh torch and more time.
- After the wind a torch can still be picked up, cold. Any torch in a hero's hand when the Wizard's light comes burns again, full.
- The Wizard comes in by the river on turn `walk`, one free square a turn toward the nearest hero, slips past the guard, waits behind a hound that's in his way, isn't a piece until his light (tale slot WALK, D.walker). Drawn as a dim shape, no words. The view leans up to show him when both heroes still fit.
- What decides the rescue: whoever the hound jumps at has to be within `save` squares of him. The old rule (both heroes near the next torch, `close`) is gone. The wind blows when he's within `meet` steps of a hero with light; otherwise it's dark when the torch burns out.
- Numbers: Easy fuel 20, walk 13, meet 3, save 3. Medium 12, 4, 2, 2. Hard 11, 2, 2, 2, then 4, most 6. Medium was 15 turns a torch, Hard 13.
- Practice games, one turn ahead: rescued Easy 100% (52 games), Medium about 75%, Hard about 80%. Before: 95, 65, 40. He's glimpsed before he saves you in all rescued games on Easy and Medium, three of four on Hard. A sloppy beginner is rescued 85 / 40 / 0%. Won 70 / 60 / 50% (20 games each; Hard was 5%, maybe too easy now, `then` 3 and `most` 7 gave 5%). The dark turn had no way out in every rescued game but a few.
- The next torch is taken burning in all games on Easy, about one in five on Medium and Hard.
- MINE, not agreed: his reach, the wind tied to him, torches burning again, the shorter torches.
- Checked: 48 quest rule tests; won by taps on all three levels (Easy sideways, Hard at 360x640); losing, guide, cards, menu, first steps; Dungeon Raid and The Escape open.
- NOT checked: a real phone, sounds, full tests, type check, app build.

## Before that: the Wizard is a surprise, and he comes when all looks lost (Dec 27, 2:22 AM). Test page only, not live. Replaced where the part above differs.
Devan, 2:04 AM: "It's a bit too easy to earn, and you kind of give away the surprise. You want it to feel like there's no way you're going to win when he shows up and saves the Day for the first time". 2:05 AM: "why do you put those blue squares? You don't know that you need to get to those blue squares yet cuz you don't know the wizard is there!"
- Same page, (a private page of Devan's) Branch the-road e2b3d75, pushed.
- The blue squares and the dash in the dark are gone. All torches up the road look lit, and the goal is "Get both of you to the next torch". No word, card or guide line speaks of the Wizard until he has come once (localStorage flag `:met`; `later`, `whoLater` in dungeons.js; a test guards it).
- When one hero is two squares from the next torch (or his torch runs out) the wind blows out every torch, 6 more hounds open their eyes around you (`ring`), and you get one turn. In every practice game that turn had no way out. A hound jumps, black in mid jump, silence, flash, Wizard, torches light up one by one.
- He only comes if both heroes are within `close` steps of the next torch (Easy 3, Medium 3, Hard 4). If not, the hound takes you, and the end says how many squares short you were, nothing about help.
- Numbers: torch 20 / 15 / 13 turns. Engine: `wind`, `nigh`, `dark`, `ring`, tale slot WIND.
- MINE, not agreed: the wind, 6 hounds, one last turn, "still 5 squares from the next torch" at the end.
- Practice games, one turn ahead, no take backs, 20 a level: rescued Easy 95%, Medium 65%, Hard 40%; won 85%, 50%, 5%. (Before: rescued 100, 92, 96.) A sloppier player: Easy 88% rescued, Medium 56%, Hard 25%.
- Checked: 46 quest rule tests; Medium and Hard won by taps (Hard at 360x640); Easy by taps past the rescue, sideways; losing on purpose, guide, cards, menu, first steps; Dungeon Raid and The Escape open. Sideways the chip at the bottom edge still covers the hound count.
- NOT checked: a real phone, how it sounds, full tests, type check, app build. Before release it joins main d726745f or later (its quest play counts: one statement in game.js after past.push, plus QuestPlay.tsx).
- Story words stay as they are until he says the canon is settled (his words, 2:02 AM).

## Before that: a rescue you have to earn, more hounds, the shield card (Dec 27, 1:52 AM). Replaced where the part above differs.
Devan, 1:33 AM: "There should be more hounds I think, and instead of the wizard showing you more torches ... you have to use your turns wisely to get to the next torch, but no matter how good you do you can't quite get to it without the wizard showing up in that moment. So the wizard doesn't necessarily save you unless you get far along enough yourself". 1:38 AM: "you acquire The shield by killing an enemy who has your shield. There might be a story card where the warrior recognizes the shield as his own".
- Same page, (a private page of Devan's) Branch the-road 89a9853, pushed.
- All torches show from the start, unlit but the first. Only the Wizard's light sets them on fire. A level opens with a look up the road at the next one.
- The first torch goes out when its turns are over, or two squares before the next one (NEXT in engine.js), so nobody carries it all the way.
- If both heroes are within 4 steps of the next torch by then (`close`, blue squares on the board), dark, eyes, flash as before. If not: "Nobody came", it stays dark, a hound comes every turn, and the Wizard only comes once both get there alive.
- More hounds: Easy 2 on the map, then every 4 turns up to 4. Medium 3, every 2, up to 9. Hard 4, every turn, up to 10. While the first torch burns they come from behind (hounds on both sides of a single file passage made it a dead end). After the light Easy every 6 up to 4, Medium every 5 up to 6, Hard every 4 up to 7.
- Turns a torch: Easy 20, Medium 15, Hard 11. The first stretch is longer.
- Whoever kills the guard, the Warrior has his shield at once. Card the first time the Warrior is within 6 squares of him after the light: "That's my shield!" "He took it when he threw me in that cell. I'm getting it back." Picture img/face-spots.webp is cut from the painted Warrior with the sword. The mission text only says "And your shield is still missing."
- MINE, not agreed: the blue squares, both heroes (not one) having to be there, 4 steps, the dash in the dark, the words on the card.
- Practice games, one turn ahead, no take backs, 24 a level: Easy 83% (rescued 100%), Medium 50% (92%), Hard 8% (96%, more than half of them only after a dash in the dark). A sloppier player on Medium is rescued only 25% of the time. Waiting never works.
- Checked: 45 quest rule tests; Medium and Hard won by taps (Hard also at 360x640 and sideways); Easy by taps up to the shield; first steps, cards, menu; Dungeon Raid and The Escape open. Sideways the chip at the bottom edge covers the hound count.
- NOT checked: a real phone, how it sounds, full tests, type check, app build.
- Tools in source/: min.mjs (fewest turns to the blue squares), grid.py (many settings at once), replay.mjs (plays a won game by taps with pictures).

## Before that: one torch, the Wizard when it dies, narrow passages, a guard with the shield (Dec 27, 1:35 AM). Replaced where the part above differs.
Devan, 1:08 AM, after playing: "This is a lot better", but the start is too easy ("too many torches", "a lot harder a lot faster"); the Wizard comes when a torch goes out, "not from dying"; own music, dog sounds; "narrow passages as a group". 1:21 AM, main chat: "Maybe the shield is being carried by an enemy on the road that you have to defeat."
- To play: (a private page of Devan's) (private to him). Branch the-road 5cedcaf, pushed.
- One torch at first (t on the map). On its last turn: hiss, black, only the hounds' red eyes, a howl, then the flash. The two nearest hounds are stunned, the rest run, the bridge is whole and the other torches show up (u on the map). Anybody taken, before or after, ends the quest: there's no free fall anymore.
- Two passages on every level where only the road goes through, 2 or 3 squares long. The maps are 23 to 26 rows tall.
- The guard: stands on the road at the last passage, never moves, turns to whoever is nearest, strikes the three squares in front (red). Torchlight doesn't stop him. The Warrior's shield covers his front, so one draws his eye and another takes him from the side or behind, or the Wizard's burst stuns him. If the Archer shoots him, the Warrior still has to step on the shield. `held` on the thing, KEEP in engine.js.
- MINE, not agreed: whoever runs ahead alone in the dark meets the next hound in front of him; how the guard turns and strikes; the wagon is only an obstacle now.
- Numbers: Easy torch 18, hounds every 4 (every 7 after the light, at most 3). Medium 14, every 3 (then 5, at most 6). Hard 11, every 2 (then 3, at most 6).
- Practice games, a player who thinks one turn ahead, no take backs: Easy 92% of 24, Medium 63% of 24, Hard 21% of 24 (before this version 100, 100, 69). Two turns ahead on Medium: 4 of 6. The simple player almost never wins without take backs now; on Easy with unlimited take backs about a third within 130 turns, the rest still going. Nobody wins without the shield, waiting always loses. Weak spot: the simple and the careful player are never caught while the first torch burns, so the start is about getting far, not about dying.
- Music and dogs: source/sound/road-music.py writes and plays road-1 (one torch), road-2 (torch nearly out, last 4 turns), road-3 (after the light) and the sounds hound-howl, growl, snarl, bark, yelp, torch-out. All made by script, nobody has listened to them. Real dog recordings would sound better, but the free sound sites can't be reached from here. Loop lengths are `loops` in dungeons.js, TUNES in page.ts.
- Checked: 45 quest rule tests; Medium won by taps in 46 turns; Easy and Hard played by taps past the guard, not to the end; first steps, take back, dragging; 393x760, 360x560, sideways; Dungeon Raid and The Escape open and start.
- NOT checked: a real phone, how it sounds, full tests, type check, app build, sharing, comments, the prize.
- Words name nobody but "the hounds" and "one of the guards who locked you up", so they fit the newest story (the dark wizard's hounds).

## Before that: burning torches on a tall road (Dec 27, 1:02 AM). Replaced by the part above.
Devan, 12:40 AM: "Build it". Going live needs his own later yes and waits for the Dark Prism map and the other levels.
- To play: (a private page of Devan's) (private to him, same link as before). Made by publish.mjs from branch the-road e1a1478 (pushed). Never merge the-road-copy.
- Rules: engine.js, "hunt" section. Hounds creep one square a turn, crouch when near (eyes red, squares they can reach red), then jump up to 2 squares. A lit torch holds every hound off its carrier's 3 by 3 squares until its number runs out; the carrier goes and strikes one square like a king, no bow, no two-square move, no shield. Passing it to the hero beside you takes the turn. The Warrior's shield is on the wagon, only he can pick it up, needed on the bridge (Crossbowman). First fall always brings the Wizard, whose light mends the bridge. All three must cross.
- The red arrows, the gate you can shut and the huge hound are gone (he turned that version down).
- MINE, told or not agreed: one turn of crouching; the torch burns out for good; close to the river before the first fall a hound comes every turn, up to 10, or a good player could wait there for ever.
- Numbers in dungeons.js: Easy torch 20 turns, a hound every 8 after turn 8, at most 4. Medium 16, every 4 after 3, at most 7. Hard 10 and fewer torches, every 3 after 3, at most 7. Maps 7 wide, 20 tall; first steps on a 12 tall one.
- Practice games on the real rules: simple player Easy 39%, Medium 15%, Hard 0%; a player who thinks one turn ahead Easy 100%, Medium 100%, Hard 69%. The fall always comes, nobody wins without the shield, waiting always loses.
- Weak spots: staying side by side still works on Easy; a thoughtful player always wins Easy and Medium.
- Checked: 44 quest rule tests; played by taps in a browser to a win on Easy (62 turns), Medium (45) and Hard (37 to 41); seven first steps; take back; passing the torch with one and two heroes beside; dragging the view with a simulated finger; phone sizes 393x760, 360x560, sideways 740x360; Dungeon Raid and The Escape still open and start.
- NOT checked: a real phone, the sounds, the full tests, type check and app build (no 26th place on Render), sharing, comments, keeping the prize.
- Tools: source/real.mjs (players on the real rules), source/fix.mjs (makes tests/fixtures/won-roads.json again, needed after any change to maps, numbers or rules), source/steps.mjs, passes.mjs and hand.mjs (play by taps).
- Story words are easy to change (dungeons.js): the story is still being talked over in the main chat, and "the Lich King's hounds" may have to become the Necromancer's. The end words leave all three safely across the bridge.

## Several torches on a tall road: practice games (Dec 27, 12:26 AM). Built since, see above.
Devan, 12:20 and 12:22 AM: more than one torch, each burning out, "like there's a fixed number of moves"; the level "a little taller and skinnier", "as you move, the view moves with you"; "You could try them in practice games". Not a go to build.
- Rough copy: source/torch/long.mjs (map d, 7 wide, 20 tall), run with lone.mjs; watch a game with showl.mjs. Picture: long-road.png (made by long-moment.mjs; the numbers are turns left).
- Rules tried: each torch lasts a set number of turns once picked up and holds off every hound until it goes out (no hound count). Torches lie on both sides of the road. Two heroes can each carry one, both then move like kings. The first fall brings the Wizard, his light stuns the nearest hounds and relights one torch.
- Settings (fuel = turns a torch lasts, every = turns between new hounds): Easy fuel 20, every 8, cap 4, start 8. Medium fuel 18, every 4. Hard fuel 12, every 5. Simple player wins 49% of 400, 29% of 300, 9% of 300. The first fall comes in 99 to 100%, turn 39, 31 and 23 on average.
- Standing still: FIXED. A player who waits never won one game at any setting.
- Always staying side by side: only partly fixed. A player who thinks ahead with 12-turn torches: 80% walking apart, 58% side by side (100 games each). With torches of 18 to 20 turns there's no difference (85 against 85, 88 against 85), and for the simple player side by side is just as good on every setting. Shorter torches on Easy (10 or 13 turns) don't change that.
- First map (26 tall, 4 torches) was far too hard: 0 to 4% for the simple player.
- Not known: whether it's fun, how the moving view feels, how many hounds are out of view. None of the players are people.

## The torch version: talked through and tried in practice games (Dec 27, 12:12 AM). NOT built. It replaces how the hounds work below.
Devan played Easy (11:45 PM): "it just doesn't feel that interesting or challenging". His direction, 11:52 PM on:
- Hounds smell you, creep one square closer each turn, and lunge from two squares away. More keep coming.
- A torch either hero can pick up. Hounds won't attack a square next to it and back away when its light reaches them. Its carrier "moves like a king. They can still strike one square away": no bow, no two-square move, no shield. Passing it to the hero beside you takes a turn.
- The Warrior needs his shield to cross the bridge.
- 12:06 AM: "Try them in practice games". Nothing in the repo or on the test page changed.

What the games showed (rough copy, source/torch; computer players, none are people; "simple" plays one turn at a time and slips now and then, "careful" checks what the pack does next):
- As talked through, waiting in the light won every time: nobody fell in 90 turns, 100% of games, also for the careful player. Sending hounds faster didn't fix it.
- What fixed it, MINE, not agreed: the torch has a number, how many crouched hounds it holds off. One more and they lunge into the light. It burns lower every 5 turns, and the Wizard's light brings it back up. Then waiting never wins (0 of 60), and the first fall comes on turn 10 on average, always.
- Easy (holds 4, one new hound every 4 turns after the light): simple 61% of 500, careful 83%. Medium (holds 3, every 3 turns): 31%, 73%. Hard (holds 3, every 2 turns, burns down after the light too): 5%, 17%; a player who looks two turns ahead won all 8 tried.
- About 30 turns a game, the torch changes hands about twice. Turns held: Warrior 20%, Archer 50%, Wizard 26%.
- The Crossbowman seeing only what's lit (my idea) makes the shield pointless: 58% without it, 61% with it. If he sees everybody: 0% without, 61% with. So that idea is OUT.
- The bridge: when the Archer walks off with the torch, the Wizard is alone in the dark. The simple player who always did that never won; giving the Wizard the torch before the Archer leaves won 69%. So the last handover is the trick of the bridge.
- One turn of crouching doesn't make it easier (61 against 60%), it only makes it fair. A torch that keeps burning when its carrier falls: 61%, gone out 47%. Hounds backing away: 61%, staying put 69%.
- Weak spots: after the light on Easy there's a quiet stretch of a few turns; up to 9 hounds on the board at once, not checked for crowding on a phone; whether it's fun only a person can say.
- 12:14 AM, Devan: "Yes build the torch version, but there needs to be some reason you can't just huddle in a little group and be safe. Maybe it keeps the wolves at Bay to a certain extent.. like if they completely surround you it stops working... Or maybe there's another enemy that's not deterred by it ... Again, let's discuss it first though". So NOT a go to build yet. Tried both (Easy, torch2.mjs, waiting player: Warrior holds the torch, Archer picks off what comes near):
  - All four sides blocked (trees and river count): still safe after 75 turns in half the games, and 7 in 10 games of the simple player never finish. You pick off one hound and the ring is open again.
  - An enemy who isn't afraid of the light, one every 5 turns: still safe after 75 turns in about 2 of 3 games, the Archer shoots him from the light.
  - A count of crouched hounds that shrinks as the torch burns: waiting always falls (turn 9 on average) and never wins.
- Settings in source/torch/one.mjs terms: litbow false, endless, every 1, grow 4; Easy brave 5, fade1 5, every2 4, grow2 20; Medium brave 4, fade1 5, every2 3, grow2 12; Hard brave 4, fade1 4, fade2 10, every2 2, grow2 10. brave is one more than the torch holds.
- Picture: torch-moment.png (turn 9 of a practice game).

## Built (Dec 26, 11:45 PM), not live. This part wins over the paper design below.
- Devan, 11:08 PM: "Build The Road" = a test copy only. Going live needs his own yes and waits for the Dark Prism map.
- To play: (a private page of Devan's) (private to him; the quest alone, nothing saved to an account). Made by source/built/publish.mjs from the branch; republish to the same link.
- Code: branch the-road f15bc5b = the-escape 332017a + main 879e4810 (burst, two squares in one tap, powers, pinch to zoom) + The Road. Branch the-road-copy = older the-road plus testcopy/, never into main. One database file, supabase/migrations/20261228030000_the_road.sql, runs before the code.
- No full test copy on Render: it refuses a 26th site. So the full tests, type check, app build, sharing, comments and keeping the prize are NOT checked. Before going live they must be.
- The Warrior carries his sword (The Escape's `war-sword`), and the gold arc is his shield once he has it. Same Warrior in the opening picture and the covers.
- Changed from paper: a gate on the other side of the map. Shut it and no hounds come in from there. Shield or gate first is now a real choice. Every level has its own map. A guard stands on the road by the shield.
- Newcomer-like practice player, 250 games each on the real rules (shield only / gate only / both / neither): Easy 54 / 56 / 70 / 28%, Medium 24 / 28 / 49 / 11%, Hard 2 / 2 / 7 / 1%. One that looks a turn ahead: Easy 50 to 78%, Medium 48 to 73%, Hard 48%. The first fall always happens. None are people.
- Seen in a browser: whole games by taps at 393x760 on Easy and Medium (won), Hard (lost); lesson; 360x560; landscape 667x375; Dungeon Raid and The Escape still open and start. 41 quest rule tests pass, with old won games of both other quests.
- Not checked: a real phone, how it sounds, a win on Hard by taps.
- To do: words that name the king, Archer and Wizard are all in dungeons.js (`story`, `words`), easy to change; add The Road to the realm map.

# The paper design (10:35 to 10:55 PM): rough rules, practice games, four pictures.

## Devan's own
- Outdoors, not a dungeon. Hounds. The Warrior finds his shield here. He and the Archer escaped together, he has his sword.
- 10:38 PM: "I think you meet the wizard on the road. He enters the play whenever your first player goes down. And make that inevitable. You cannot escape the hounds but then his burst of light saves you."
- For every level: a puzzle, think on your toes, real choices, levels look different, two squares in one tap.
Everything below is ours, not agreed. Open to him: does the fallen hero get back up? (drawn as yes)

## Pictures (phone width)
1-map, 2-hunted, 3-light, 4-bridge. 2 to 4 are positions from practice games. 2 and 3 are the same game, one turn apart.

## How it plays
- Ground 9 wide, 7 deep, then a river 3 deep with a broken bridge 1 wide. Trees, rocks and the wagon block everyone. Arrows fly over the river.
- A hound runs straight, as far as it likes (4 squares on Easy). After it runs it turns towards the nearest hero and shows its next run in red. You move one hero. Then it runs exactly that line and takes whoever is on it. Nothing is left to chance.
- So one hound is easy: step off the line, then take it. Two at once are the problem, because you move one hero a turn.
- Hounds come in where the red arrows are on the map, in bigger and bigger groups, from turn 3.
- The huge hound comes on turn 12 (13 on Easy), then another every 6 turns, up to three. It runs like a Queen, the shield doesn't stop it, and nobody can take it unless light has frozen it. It's what makes the fall certain without cheating.
- First hero taken, by anything: the hound is thrown back, the Wizard steps out next to him, the hero gets up. The huge hounds run off (one comes back 6 turns later on Hard). The nearest 2 hounds (1 on Easy) stand frozen for 2 turns (4 on Easy), the rest run into the trees.
- His light mends the bridge. All three cross. He goes last, because the bridge is his light. If anyone is taken now, it's over.
- The Crossbowman at the far end shoots the first hero who ends a turn in front of him, on the bridge or on the square before it. The shield stops it, for everyone behind the Warrior too. So the Warrior goes first and takes him.
- The Wizard's flash afterwards: enemies in straight or diagonal sight up to 4 squares, frozen for 2 enemy turns, back in 6 turns (10 on Hard, like Dungeon Raid's test).
- The pack is counted: 14 on Easy, 16 on Medium, 24 on Hard. Every hound taken before the light is one less after it (never fewer than 2).
- Nothing may read as "you lost" when the first hero falls: no end screen, no loss sound, no take back offer. Dark for a moment, then light. A second play could shorten it.

## Practice games (rough copy, computer players, none are people)
"Newcomer": sees the red lines, never thinks ahead, misses 3 in 100 (the careless one 15 in 100). "Planner": thinks two turns ahead. 400 and 60 games a row, full table in source/results.txt.
| | Easy | Medium | Hard |
|---|---|---|---|
| A hero falls before the light | always | always | always |
| Falls on turn, newcomer (planner), average | 12 (28) | 12 (24) | 12 (23) |
| Newcomer wins | 65% (careless 54%) | 37% (22%) | 6% (5%) |
| Newcomer who stands still until the light | 12% | 15% | 0% |
| Planner wins | 100% | 100% | 88% |
| Planner who gets caught at once | 100% | 100% | 15% |
| Planner, heroes close together / far apart | 100 / 100% | 100 / 98% | 80 / 58% |
| Newcomer, shield before / after the light | 65 / 37% | 37 / 19% | 6 / 2% |
| Turns in all, newcomer | 26 | 24 | 19 |
- Not a coin toss: when a newcomer lost, another move one or two turns earlier would have kept everyone alive for the next few turns, in 96% of losses on Easy, 87% on Medium, 85% on Hard (searched 2 to 4 turns ahead, not to the end).
- A newcomer's first hero falls by turn 5 in about 5% of games.

## What didn't work
- Hounds that strike without showing their line first: a newcomer won 2% on Medium (37% with lines). That's the "he's too fast" problem again.
- Only ordinary hounds: a planner held out for 90 turns, so the fall wasn't certain. Hence the huge hound.
- The shield as an extra you can skip: it made no difference to winning, because a Warrior who runs away points his shield the wrong way. With the Crossbowman on the bridge it's needed. So the choice is when to get it.
- The stream that hides your scent: left out, never tried in games. The river and the bridge do the job with one rule less.
- Hounds left standing at the light: with too many, playing the first half well was worse than being caught at once. Now most run off.

## Weak spots
- The shield early is better for nearly everyone, so "when" isn't an even choice yet. Moving the wagon or waking hounds beside it didn't fix it.
- Planners always win Easy and Medium.
- Same map on all three levels. The Escape has three boards; this could too.
- No person has played it.

## Parts (so a player's own quest can use them later)
Exists in The Escape's branch: item on a square that changes a hero (sword, now shield), guard on a round with a lantern, Crossbowman's line, goal "everyone gets out", themes, story moments, levels with their own numbers, portraits, opening. In Dungeon Raid: the shield's three sides, the Wizard, a later arrival (onLift). On its way: the Wizard's flash (Quests thread, test copy), two squares in one tap.
New:
| Part | Here | Other uses |
|---|---|---|
| Runner: shows its next run, then runs it | hounds | a charging knight, a rolling boulder |
| Waves: who comes in, where, on which turn | the pack | any siege or timer |
| Enemy only one thing can hurt | the huge hound | a boss |
| "When this happens": first hero falls | the light, the Wizard joins, hounds freeze | any rescue or turning point |
| Square that opens or closes | the bridge | drawbridge, gate |
| Last one out | the Wizard | anyone who holds a door |
| Water: no walking, arrows fly over | the river | lava, a gap |
| Forest theme: ground, trees, rocks, wagon, river | | outdoor quests |
Pieces: the hound is the wolf look the game already has. The huge hound is the same picture larger, it would need its own.

## Again
source/: road.mjs (rules), levels.mjs (map and numbers), bots.mjs (players), `node par.mjs final-games.mjs` (30 seconds), moments.mjs finds positions, draw.mjs draws (npm @resvg/resvg-js, pieces as png in img/, paths at the top of the file). earlier-tries/ holds older versions, they no longer run as they are.
