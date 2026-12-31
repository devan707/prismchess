# BUILT Dec 28, 9:55 PM, Medium only, on the private test page, NOT live. What was built: top of README.md.

# The Road, new plan (started Dec 28, 9:53 AM). PLANNING ONLY. Build nothing, test page included, until Devan says the plan is settled and to build it.

# HIS REWRITE, Dec 28, 1:43 PM (typed). This wins over everything under "OLDER PLAN" below.
HIS words, whole:
> Actually I think I figured out what might make sense and be fun. I think the first part of the level you're just trying to get both characters to the next torch in a way that is difficult because there's obstacles that you have to go around and you have to keep them grouped together so that they are safe from the wolves. It's not super difficult but you do have to think about the way that you move them so you can get to the next torch. Once you get to the next torch not far down the road after that there is a tree down across the road and you can't you can't stay on the road and you have to go around The way around is overgrown with brush vines weeds etc. You can walk through them but you don't want to light them directly with the torch. At this point, your torch is starting to run out as you make your way through the brush, and and the princess / Archer has the idea that she could light her arrows with the torch and clear the way. This could also be the point where they cross a small creek on a bridge and have to burn the bridge behind them. So all of the hounds coming after them at this point are coming from up ahead of them. Maybe there's like a stone wall or something so there's no hounds coming at them from the left and to the right of them there's a forest so the hounds are coming from ahead and you can see them up ahead and she has to shoot an arrow at the right moment to clear that path so that they can pass through in the dark with the fire burning its way outward from the path that they have cleared with the arrows. It will require a diagonal path since she can shoot arrows diagonally and you're going to have to shoot them in the right place. In the right order so that the path burns in such a way where it keeps the wolves off away from you but you can go through the parts that have already burned. To make it even more challenging we can make it so that she has to re-light her arrows on the burning brush to get all the way through that part of the level, cross another small bridge on the creek and get back on the road where there's another torch they can grab. At that point they see the small army coming through a narrow corridor with the leader having a shield and this is the part where you have to get you have to separate the two characters so that one of them draws the skeleton army towards him with the torch while the other one sneaks over to the side so she has the right angle to shoot the brush at the right moment as the army crosses it, meanwhile the hero probably has to be fighting off pounds that are coming up the road. Then once again they have to cross that corridor that she just shot with the arrow and get to the next torch. Finally, they get to the river that the creek feeds into and the bridge is down across the river and they have to fight wolves off until the torch goes out and then continue fighting the wolves for two more rounds until the wizard comes and saves them and builds the bridge of light across the river. We will get rid of the werewolf part of the story so that the wizard saving them is actually the end of the level. What do you think about that as a rewrite

In short: (1) both to the next torch, together, around obstacles. (2) fallen tree, off the road, brush she burns a path through with arrows, first creek bridge burnt behind them, hounds ahead, relight on the burning brush, second bridge, torch. (3) skeletons in the corridor: he draws them with the torch, she sneaks to the side and shoots, he fights hounds from the road, both cross the burnt corridor to the next torch. (4) broken bridge, last stand until the torch dies, two rounds in the dark, the Wizard, bridge of light, END.
OUT: the werewolf, his fight, the horn, the new line at The Gate (its live lines stay). Older decisions that still stand: you can lose in the dark (1:18 PM), start again from the start only on Hard, no Crossbowman, one move a turn.
Coordinator's ideas, told him, NOT agreed: about three shots with one relight in part 2.
Part 3, CHANGED by him, Dec 28, 1:52 PM (typed): "Maybe one of the skeletons is carrying a torch and you have to shoot that skeleton at the right moment which drops him and lights the brush they are crossing through on fire. What makes that challenging might be if The warrior has to be close to them for some reason or fighting something off while this is happening so that the timing and placement of your characters becomes more difficult to gauge". No planted torch ("overcomplicating it"), no shield for the hero yet. Also: "You don't have to agree with every idea I have", so say plainly when something doesn't work.
Part 3, CHANGED AGAIN by him, Dec 28, 1:55 PM (typed), this one counts: the battalion marches through the weedy corridor "either way. You don't need to draw them with the flame"; a torch stands where she needs to fire from, she lights it in place and it isn't picked up because she needs it for her arrow; the old torch has burned out; "in order to protect her from the hounds, a requires active movement of the hero to go out and face the wolves"; "he can't just stand there next to her now he's fighting off hounds as they come keeping them away from her. I think that this fits best with the way the game mechanics always work already work. What do you think? Zoom out take a look at all the options and what makes the most sense, creates an interesting and challenging puzzle etc and also fits with the story".
Coordinator's two fixes for "both can just stand in the torchlight", NOT agreed: (1) her clear angle is just outside the light; (2) too many hounds come into the light anyway.

DECIDED by him on the call, Dec 28, 1:57 to 2:04 PM: a torch keeps hounds off only while somebody carries it (his correction, it is how the engine works); a torch burns down once taken, so taking it early in part 3 costs you the light ("Yeah, I mean that exactly"); part 2 has about three shots with one relight ("Yeah"); "each stage should be difficult but doable", part 1 the gentlest; what the first stage teaches must be used later.
THE SHAPE, agreed 2:03 PM ("I think so, yeah"): stage 1, stay in the light together, hounds crouch before they jump, a hound or two you really fight; stage 2, the same with a dying torch, and her flaming arrow; stage 3, crouch and arrow together: he reads the crouch to protect her while she times the shot; stage 4, all of it at the broken bridge, then dark.
HIS ask, 1:59 PM: "test how many different ways there are to beat the level": never burning the army, too early, too late, taking the torch; "pretty challenging where you have to actually think about the right sequence of events". Then all four joined, start to finish.

## ALL FOUR PARTS, tried on paper, Dec 28, 2:45 PM (pictures parts-1-2.png and parts-2-3.png). Wins over the section below it where they differ.
Searches keep only the best few hundred positions a turn, so "none found" is not proof. Win rates are samples. "Usual" = a practice player who plays sensibly and slips now and then; "beginner-like" slips more and misses more.
PART 1, map A2 in brush.mjs, torch 24 turns, three hounds, a new one now and then, never more than two extra (pack 8, pmax 2). 200 games each:
- Staying together in the light 73% (usual turn count 20), beginner-like 55%. Split up 46%. Without the torch 8%. Never taking a hound 15%, so you do fight one or two (2.2 a game).
- Two ways around: left past the hound, right through the trees.
PART 2 with the first bridge BURNT, map BS in brush.mjs, torch 10 turns, ash glows 4 turns (was 5), one more hound from behind every turn:
- He burns it by hand with the torch from the far side (about turn 6 to 9), either right before her first arrow or right after it. Then three shots, relight on the glowing ash. Quickest found: 21 to 23 turns.
- Without burning the bridge: none found. With the ash at 5 turns you could still skip it (win at 20), so 4 is what makes it needed.
- Three walls in another order after the bridge, or only two shots: none found.
- Somebody who knows the trick and slips one turn in ten: 20 of 31 (without the bridge, map K3: 15 of 21). NOT known: somebody who still has to find the trick.
PART 3, map Z5, march from turn 8 (was 5), torch 4 turns once taken (was 5). 50 games each unless noted:
- Shot on turn 13: 64% of 100 (tried with the 5 turn torch; she leaves the torch standing, so it makes no difference). Turn 14: 58%. Turn 10 to 12: 0%. Turn 15: 0%, 16 and 17: about 40% (she catches the ones at the back and he fights the rest). Beginner-like 33% of 100.
- Never burning: 4%. Taking the torch: 38 to 44%. Fighting far off: 44%.
- The open shortcut (dodge, take the torch on turn 6 to 8, never fight) is CLOSED by the later march alone: none found with the torch at 5, 4 or 3 turns.
- "Whoever holds a torch can't shoot" is NOT a new rule: The Road's rules already say it for her. Nothing else new is needed here.
PART 4, last stand and two dark rounds, last.mjs, a fixed pack of four, 100 games each: with 8 turns of light left 68%, beginner-like 30%. Fewer turns left is worse (earlier samples: 5 turns 55%, 2 turns 35%).
JOINED. Not one board played through: the results of each part carried to the next, since each part starts at a fresh torch. All four in one go, usual player who knows the trick: about 20%. Beginner-like for parts 1, 3 and 4 alone: about 5%. On Easy and Medium you go on from the last torch (about one and a half tries a part), so only Hard asks for one go.
What joining showed:
- The torch in part 3 dies in the corridor, so there has to be a last torch at its far end (his rewrite has it). Its turns are what you bring to the bridge: arriving sooner = more light to kill hounds in.
- The burnt bridge cuts off every hound left from part 1, and part 3 ends with all its hounds dead. So killing hounds pays only inside parts 1 and 3 and at the bridge, never later. Not a problem, but don't promise the player otherwise.
- The engine takes a board of at most 36 rows. The four parts need about 60. Two boards fit: parts 1 and 2 (29 rows), parts 3 and 4 (33 rows).
TEACHING CHAIN: crouch and staying in the light, 1 -> 2, 3, 4. Flaming arrow, 2 -> 3. Nothing teaches these before they're needed: (a) glowing ash keeps hounds off and lights an arrow again (part 2, second shot), (b) a torch can burn a footbridge (part 2). Each needs one line or a hint where it happens. The skeletons' shields come from The Escape.
ASSUMED, not his word yet: he finds his shield in the ashes of part 3 and has it at the bridge. All part 4 and joined numbers above are WITH the shield. Without it, pack of four: 43% (beginner-like 15%); pack of three: 55% (24%). He stays unarmored on The Road (decided Dec 28, 2:33 PM), the shield is separate.

## Parts 2 and 3 tried on paper, Dec 28, 2:20 PM (picture parts-2-3.png). Searches keep only the best few hundred positions a turn, so "none found" is not proof. Win rates are samples of 60 to 100 games by a simple practice player.
Part 2, map K3 in brush.mjs, 8 turns of light, hounds ahead in the gaps:
- Narrow way (three squares), three walls of thick brush, dry grass behind each. Grass you can walk through, thick brush you can't. Wide field: you slip past the hounds without fire, so it has to be narrow.
- Quickest win 18 turns: shot 1 at the near wall, 2 from the ash of the first, 3 with the torch already out, relit on the glowing ash of the second. First shot turn 2 or 3, second 6 to 12, third 12 to 19.
- Shortcuts: no fire, none found; two shots only, none; without the relight, none; third wall before the second, none; second wall first, then the first, works but 24 turns.
- NEW RULES it needs: ash glows for about 5 turns, keeps hounds off and lights an arrow; a burning arrow only catches on grass or brush; whoever holds a torch can't shoot, so he carries it and she lights the arrow beside him.
- HOLE: burning the first creek bridge behind you. The hounds behind never caught up, the search won without it (19 turns) and found no win with it, because it costs a turn of a dying torch.
- NOT known: how often ordinary players get through (my practice player plays this part badly).
Part 3, map Z5 in corr.mjs (one bridge over the creek to her bank, 5 skeletons, grass as long as the army, all with shields as in The Escape, three hounds, march starts on turn 5, this torch burns 5 turns once taken). Win = all skeletons gone, both alive:
- Shot on turn 10 or 11: 65 and 69%. Turn 6 to 9: 0%, and none found. Turn 12: 1%, 13: 26%, 14: 42% (late still wins sometimes, he fights the ones who got out). Beginner-like, turn 10: 36%.
- Never burning them: 4% (best found 19 turns against 13). Never fighting a hound: none found with the torch left standing.
- Taking the torch at once: 48% (with an 8 turn torch and an earlier march it was 79%, better than playing it right; that is why the torch is 5 turns and she can't shoot with it in hand). He takes it on turn 6 to 8 after dodging: still a perfect-play win without a fight. STILL OPEN.
- He runs far off and fights there: 55%.
- The army has to be no longer than the grass. With seven on five squares of grass nearly everybody lost to the ones left over.

# OLDER PLAN (until 1:43 PM), for reference only

## His words (Dec 28, 9:53 AM, on the brush fire, Medium)
"It's a little too easy still, and I realized that the wizard should probably come towards the end of the level. I think you should have to get to a few torches, get your shield back, and defeat some enemies before the wizard saves the Day." / "the wizard should save the day at a moment where it is literally impossible to get to the next torch. You feel like hope is lost. We don't need to show him coming either. It should be a surprise... Maybe when you're trying to cross the bridge and you're just getting overrun with so many wolves and there's just not enough fire left on your last torch." / "when you're trying to get to the second torch and the third torch there should be more enemies coming in on you. Maybe skeleton guards or something." / "it should be more of a puzzle aspect where you need to figure out the right route and which bushes to burn. If you do it wrong... you won't win"

## DECIDED by him
- Wizard comes near the end, as a surprise, not shown coming, when the next torch can't be reached. Before that: a few torches, the shield back, some enemies beaten.
- More enemies on the way to torch 2 and torch 3. Puzzles: which route, which bushes. A wrong solution loses.

## DECIDED: the order ("Use this order", Dec 28, 9:58 AM)
1. Torch 1 to 2: first bush puzzle, hounds. 2. Torch 2 to 3: second puzzle, skeleton guards join the hounds. 3. The jailer, for the shield, with the two heroes only. 4. The river: bridge broken, the next torch burning on the far bank, light running out, hounds everywhere. 5. All goes dark, the Wizard's light bursts, mends the bridge, all three cross.

## What it removes from today's level
- The Wizard's dark shape walking down the road; the dark moment halfway; the jailer fight with three heroes and the burst (he called that fight about right, so it needs tuning again with two); most of playing the Wizard here (his burst is then learned only at the crossing, or in The Gate).

## To settle, one at a time
1. The order above: DECIDED.
2. ASKED 10:00 AM, what makes the bushes a puzzle: (1) walls, each one holds something back; (2) a maze, only one way is short enough for the torch; (3) traps, lure enemies onto dry grass and burn them. MY PICK, not agreed: 1 for the first puzzle, 1 plus 3 for the second. More on 1: a bush is a wall, so it also holds enemies back; each one burned opens a way for you and for whatever is behind it. Hounds fear torchlight, skeletons don't, only flames and bushes stop them.
3. Losing by a wrong solution must show within a few turns, not 30 turns later. Losing near the end sends you back to the start: should each torch be a place to go on from?
4. The hopeless moment must run by itself, or players restart just before the rescue. What earns it: both heroes at the river, with the shield.
5. Crossbowman on the bridge: keep for the crossing?
6. Same puzzles on Easy and Hard, or their own?
7. The puzzle maps on paper, then practice games (a solver counts the right ways through), then the test page.

## Checked against the story
- "A hawk brought me your message." / "You're late." / "I know." fits better with a late rescue. Campfire comes right after, unchanged.
- Skeleton guards: the jailer already looks like one, and The Escape's guards do too. Nobody may say who they were: The Gate reveals that.
- "That's my shield!" stays word for word, before the Wizard.

## How he wants each decision put (9:58 AM, The Castle's thread)
The options, how each would affect the level, which one I like best, then he answers.

## DECIDED Dec 28, 10:11 AM: "Walls, then traps". 10:19 AM, his guide for every choice: "The main thing is that the level is fun challenging and makes sense".

## First puzzle: DECIDED Dec 28, 10:22 AM, "The dry field" (number 1) (picture first-puzzle-options.png, maps in source/puzzles/maps.mjs, solver solve.mjs tries every move up to a limit a turn)
- Finding: hounds behind a bush hardly punish, because two heroes beside one torch walk through them. So the teeth must be the fire and the torch running out.
- 1, the dry field (F5h), MY PICK: the open way leads through dry grass; the right way is to light the near bush from outside first, let the field burn off, then walk through. Torch of 12 turns: the solver found only that first bush winning, about turn 15 incl. gathering at torch 2. 13 turns: other ways from turn 17. 14: more ways. The same fire frees the hounds.
- 2, the wrong door (K3): two doors, hounds visible behind one. Both take 11 turns, even with guards who ignore light. Clear, but too easy.
- 3, the fuse (G1h): short lane full of grass that opens the pack's pen near torch 2. The short lane still won (11 to 13 turns, far lane 14), so it doesn't punish yet.
- Bug on the test page: the Archer can jump over one bush (and flames) without burning it, though the card says nobody gets through. Fix goes in with the next build (one line in the Archer's moves, see engine-trial.js).

## Second puzzle, ASKED Dec 28, 10:50 AM, NOT agreed (picture second-puzzle-options.png, maps T4, T6, T9 in source/puzzles/maps.mjs)
- Practice guards: one square a turn straight at the nearest hero, take slantwise, torchlight doesn't stop them, shields cover the front and both front corners (same rule as The Escape's guards), burn if the grass under them catches. Six of them. NO hounds in these runs yet.
- 1, the lane (T4): they march down a grass lane at you, one bush at its mouth. Torch 11 or 12 turns: every win found lit the bush; lighting works on many turns (4 to 10). Without the trap 17 turns.
- 2, the dead end (T6), MY PICK: the bush is in a side pocket, so the torch bearer waits in a dead end while the other hero is the bait. Torch 12: wins found only when lit on turn 5 or 6; 13: turns 5, 6, 7 or 10. Without the trap 17 to 18 turns.
- 3, the locked yard (T9): burn the gate yourself, run back over the grass, burn the field. Needs about 16 turns, and the quickest win skipped the trap.
- With only three guards (T1) two heroes beat them without fire, so it needs about six.

## Second puzzle: DECIDED Dec 28, 10:47 AM, "Yes that sounds good" = the dead end (number 2), torch running out, hounds behind, skeletons in front
- 10:48 AM, HIS rule: "it's the only way to beat it is to separate the two heroes one of them has to fight off hounds while the other one waits for the skeletons to enter the brush". So these must all LOSE: heroes staying together, never fighting a hound, not using the grass. Hounds keep fearing fire.
- 10:57 AM, SETTLED as told by the main chat, "if done correctly": the Archer's flaming arrow is the way to beat the dead end. Rules still to prove: a turn beside a torch lights it, it goes out unless shot next turn.
- 10:58 AM, HIS idea: a skeleton carries the hero's shield, found in the burnt pile. Jailer after it or not: asked in the main chat, NOT answered.
- 10:59 AM, HIS shape of the level: three parts, not called stages: torch to torch without being eaten or going dark; the dead end; then the Wizard, "maybe defeat one final boss", and the bridge.
- 11:00 AM, HIS idea: combine the jailer with the dead end. He leads the skeletons through a narrow corridor, shield forward, so he can't be attacked from the front; the shield is found in the ashes. Asked in the main chat, NOT answered: does he come back at the bridge as the boss, or no boss.

## The dead end as it works on paper, shown to him Dec 28, 11:15 AM, NOT agreed yet (picture dead-end.png, map Y2)
- Corridor ONE square wide, all dry grass. The jailer in front with the hero's shield, three skeletons behind. They come while they see somebody, go back when they don't, and he never leaves the corridor, so nobody passes him and nobody hits him from the front.
- With only the jailer shielded and a corridor he walks out of, the Warrior cut the others down one by one and no fire was needed. Two wide: the ones beside him are open too. So one wide.
- The Archer carries the torch into the pocket. Over the pond is the only line to the grass. A burning arrow only catches on dry grass and goes out anywhere else: when it burned on bare ground, she won from the open yard on turn 3 or 4 without a hound being fought. So it does NOT hold hounds off on bare ground.
- Lighting the arrow takes NO extra turn. With one, the Warrior stands idle in the dark and dies.
- Two hounds, one after the other (about turn 3 and 5), go for the Warrior, who has to stay in sight of the corridor.
- Torch 14 turns: wins when shot on turn 5 or 6 only. 13: turn 5. 15: turns 5 to 7. 16: turns 5 to 10. No win found at 14 without a hound fought, without fire, or with the two within 3 squares of each other. (Search with a limit a turn, not proof. No beginner-like players yet.)
- First puzzle with the arrow: 12 turns in place of 15, and shooting on turn 2 already wins, so she learns it AFTER the dry field. Reason: she has just seen how fast dry grass goes up. First easy shot: one dry bush across the road right after torch 2, nobody around.
- Shield: today's card stays true ("He took it when he threw me in that cell"). It lies in the ashes. His whistle and "when he falls they all run off" go away; the hounds keep coming to the river.

## Dead end, beginner-like players (Dec 28, 11:35 AM; 300 games each, they know the idea but slip one move in seven and miss some hounds)
- First try wins: 14 turns of light 10%, 15 turns 21%, 16 turns 21%, 18 turns 30%. Without slips: 65%, 86%, 96%. More than half of the losses are hounds, not the shot, so more light alone doesn't help much.
- 15 turns: she can shoot on turn 5, 6 or 7. Still no win found together or without fire. ONE way without killing a hound (shoot on turn 5, dodge, arrive on the last turn). At 16 there are two. MY PICK: 15.
- So whether you go on from the last torch after losing matters a lot: next decision to put to him.

## The werewolf at the bridge, thought through on paper, NOT played and NOT agreed (his idea, 11:08 AM)
- Moves: springs like a knight, over anybody, so he feels different from the hounds (which creep and jump straight). Shows where he'll spring a turn ahead, as the hounds do. Not afraid of fire.
- Why not beatable before the burst: he only appears in the moment it goes dark. He knocks the last torch out of her hands. That also closes "why doesn't she shoot fire to the far torch". No extra rule needed.
- In the fight he's too quick to hit unless stunned. Two ways to stun him, both already in the game: the Wizard's burst, and springing into the hero's shield (today: a hound that jumps into it is stunned for 2 turns). So the shield from the ashes pays off here. Two hits: after the first he howls and hounds come.
- Goes away: the Crossbowman on the far bank (two dangers at once would hide the wolf). He was the reason the shield was needed; the wolf takes that over. ASK before removing.
- Story clashes: (1) if he's the king's huntsman, saying so here gives away The Gate ("These are the king's men") and the campfire (the prism turns people). So on The Road only a thing you see, like the royal hunting horn round his neck, and the Warrior names him later. (2) The turned come back once both prisms are together, so he shouldn't die: he goes into the river. (3) "A hawk brought me your message" / "You're late." / "I know." must wait until he's beaten. (4) Why a wolf when the soldiers only got empty eyes: nothing in the canon says so; if he is just a monster there is no such question.
- "Will they come after us?" / "Not tonight." at the end still fits.
- Length, rough: first part 15 to 20 turns, dead end about 18, the bridge going dark about 6, the fight 10 to 15: 50 to 60. The Road's bridge came into view about turn 40 before.

## The werewolf is the king's huntsman: DECIDED Dec 28, 11:20 AM ("I like the Kings huntsman story. That's cool."). How the holes close is asked in the main chat, NOT agreed. Checked against the canon Doc, story.md, cards.md and the live lines of The Gate (tales.js). No canon file changed.
FITS
- Why a wolf: the canon already has this once. "A healer who spent years saving those soldiers now can't stop bringing them back" (the Necromancer). A huntsman who can't stop hunting is the same rule, so it's not a new one. Leave the king out of it ("his power" isn't in the canon; he guards because his brother put him there).
- He isn't dead: the turned are living, and only both prisms bring them back. So the river is right.
- They fight him without knowing who he is, like the Lich King later.
- The horn with the king's mark can pass as loot on The Road: the jailer carries the hero's shield, and the castle has just fallen. So nobody has to say anything there.
- "Will they come after us?" / "Not tonight." still works, for the hounds.
CLASHES
1. He has to have ridden out with the king to be turned. The Doc lists the army, bodyguards and a healer: add him there once agreed.
2. The campfire comes BEFORE The Gate, and there the Wizard says the Dark Prism takes the light out of people. If anybody has said a word about the horn on The Road, the hero should work it out at the campfire. So on The Road only a picture, no line.
3. The Gate, where he realizes it. NOT on the card when the first soldier gets up: "I know that man. I trained him." is short and lands by itself. Better in the ending, which stays the big one:
   OLD Warrior: "These are the king's men. All of them." / Princess: "Then where is he?"
   NEW Warrior: "These are the king's men. All of them." / "The wolf too. That was his huntsman's horn." / Princess: "Then where is he?"
   Needs its own versions when the Warrior or the princess has fallen (four of them are live).
4. The Castle's ending: if the huntsman comes home, players will ask about the soldiers and the healer, who come back by the same rule. So show him among them, in the last picture, no words.
5. "Everyone they fight is the king or someone he brought" is the Doc's line for Dungeon Raid. With him it's true on The Road as well, which is a reason never to say who he is there.

### DECIDED Dec 28, 11:21 AM, Devan: "Maybe instead of giving away the story, he's just a clue about what happened"
On The Road nobody explains him. Open, asked in the main chat: the horn is noticed, or only seen.
Checked for the noticed version, with the coordinator's wrong guess (the wolf killed the huntsman). The guess holds and does solve the campfire. NOT agreed, three fixes:
1. "This is the king's horn." sounds like the king's OWN horn, so the princess, standing there, would have to think her father is dead. Name the huntsman. Warrior: "This is the king's huntsman's horn." / "The wolf got him first."
2. The horn can't hang on the wolf during the fight, or the guess looks foolish. It's only seen lying on the planks after he has gone over the edge.
3. The Gate: the line has to come BEFORE the live ones, or "Then where is he?" seems to ask about the huntsman (my first version, clash 3 above, had that fault). Both live lines stay word for word:
   OLD Warrior: "These are the king's men. All of them." / Princess: "Then where is he?"
   NEW Warrior: "The wolf on the bridge was the king's huntsman." / "These are the king's men. All of them." / Princess: "Then where is he?"
   Warrior fallen, Princess: "The wolf on the bridge was my father's huntsman." and then her two lines. Princess fallen: Warrior as above, Wizard asks. Only the Wizard left: leave the wolf out.
Where it stands on The Road: as the first lines of the ending card (all three are back on their feet there), not a card of its own, because two cards never come back to back. Then "Will they come after us?" as it is.

## The creek in the dead end (Devan, Dec 28, 11:26 AM), planning only
HIS words: "I like it, except one random water square is kind of stupid, I'd rather it be a creek that is a tributary to the river at the end and it has a small footbridge.. maybe you have to burn the footbridge after you cross it to or something like that. That might be interesting. Or maybe it has a few foot Bridges and you have to be strategic about which ones to cross when and which ones to burn". So the dead end is AGREED apart from the pond.
Picture creek.png, map G2 in maps.mjs, played with tr.sh. Two streams meet and run up beside the corridor to the river. Three footbridges: left (to the hero's bank), right (to the Archer's bank), middle (between the banks).
What I tried (searches with a limit per turn, NOT proof; no beginner-like players yet):
- Burning a bridge as a turn of its own: hardly ever worth it. The turn and the walk cost more than the hounds it stops, and players who ignore the bridges win sooner. Tried with one stream and with two, two to six hounds.
- MY PICK, "the fire follows the torch": a footbridge catches fire behind whoever carries the torch over it, so it carries the torch only once. Costs no turn. With 2 hounds and 25 turns of light the way that wins: Archer over the right bridge (burns), flaming arrow over the creek on turn 9, 10 or 11, home over the middle bridge (burns), while the hero stays behind on the road, in sight of the jailer, fights the hounds and comes over the left bridge, which still stands because no torch went over it.
- No win found: together (within 2 squares), over the left bridge first with the torch, over the middle one first, or with 23 or 24 turns of light (shots on 8 to 10 only).
- Loose ends for tuning: a way that dodges both hounds, and one that shoots the left bridge (all three burn). 25 turns is long next to 15: shorten the corridor and her walk.
Two rules this needs, both only in the trial engine: hounds go for whoever is out of the light (`dark`), and only the jailer in front sees, down the corridor (`ahead`). Without them she's her own bait and the two win side by side.
ASKED: does the fire follow the torch (1), do you choose when to burn (2), or does nothing burn (3)?

## DECIDED Dec 28, 11:57 AM: you choose when to burn, and the pack makes it necessary
HIS words: "I think you can choose to burn the bridge behind you, and there needs to be some reason why it's necessary. Maybe because there's so many hounds building up behind you". Replaces "the fire follows the torch" above.
Works on paper (picture creek-pack.png, map R2 in maps.mjs, pk.sh with PF=1 PE=2), NOT agreed yet as drawn:
- Two footbridges: one over the creek across the road, one between the banks. 20 turns of light (was 25). The pack behind grows by a hound every 2 turns, up to ten.
- Two hounds ran ahead over the bridge. The hero goes first and fights them, she follows with the torch, burns the bridge behind her (one turn), goes over the second bridge to her spot, shoots on turn 10, 11 or 12 while the hero stands where the jailer sees him, comes back over the second bridge, and both go up the burnt corridor.
- No win found (searches with a limit, not proof; no beginner-like players): the bridge left standing, no hound fought, the two together, no fire, or the second bridge burnt as well (that cuts her off).
- With a third bridge for the pack to come round by (map QQ1) the fight falls while she waits, but it takes 22 to 23 turns and there were ways without a fight.
- Costs one of his rules a little: the fight comes at the start, before the wait, not during it. Told him.
Rules it needs: as above, plus the growing pack, and skeletons that don't turn back once the jailer has fallen.

## AGREED Dec 28, 12:21 PM: the dead end as drawn in creek-pack.png
HIS words: "Yes, like this" (to: fight first, as drawn). The dead end is settled.

## Dead end, beginner-like players (Dec 28, 12:30 PM, newbie2.mjs, 200 games each, they know the plan but slip one move in 14 and miss some hounds)
- First try wins: 20 turns of light 19%, 22 turns 44%, 24 turns 54%. Without slips always (shot on turn 11). At 22 and 24 still no win found without burning, or with both bridges burnt. MY PICK: 22 for Medium. Most losses: hounds before the bridge burns.

## The werewolf fight, practice games (Dec 28, 12:45 PM, own small program source/puzzles/wolf/wolf.mjs). NOT agreed, asked him
Rules tried: three heroes, no torches, one move a turn. He springs like a knight over anybody. One turn he springs, the next he crouches and the squares he can hit glow, then he strikes whoever is on one. (Springing every turn is too much: careful players win only 7 in 10 of the bridge version.) Swords and arrows don't hit him. Shield stops him, burst holds him two turns, recharges in 6. A hound comes every 6 turns, three at most.
| | shortest win found | beginner-like | usual | careful | 
| 1. Last one on the bridge: shield, standing on the bridge, throws him in the river | 10 turns | 34% | 55% | 100% in 12 |
| 2. Stop and strike: shield or burst stuns him, then hit him, twice; after the first hit he howls for two hounds | 5 | 36% | 74% | 100% in 5 |
| 3. Outrun him: he can't be beaten, all three cross, Wizard last, the bridge goes dark under him | 9 | 31% | 62% | 100% in 10 |
300 to 400 games each, 30 for careful. Beginner-like slips one move in ten and overlooks one danger in five.
- MY PICK: 1. In nearly every win the other two were already across, though no rule says so: he goes for whoever has no shield. It uses the shield from the ashes, the bridge and the river he has to fall into.
- What 1 changes: today the Wizard has to cross last. There the hero is last. He can't leave the bridge while the wolf stands.
- A first version of the numbers was wrong (the hero stood on a rock and couldn't move, then he could simply walk off the bridge). Fixed before this table.
Picture: werewolf-bridge.png.

### DECIDED Dec 28, 12:32 PM, how the werewolf is beaten. HIS words: "To beat the werewolf, you have to stun him with the wizards staff, and then shoot him with a flaming arrow"
Replaces the three ways above. To work out: where her fire comes from after the dark, how many times, what the hero does.
His follow-up, 12:32 PM: "With the light burst of the wizard though" (the stun is the burst, not another staff power).
Tried in practice games (source/puzzles/wolf/wolf2.mjs, mode 5; same rhythm as before: he springs, crouches a turn, strikes; one hound every 6 turns, three at most; burst ready again after 6 turns). Picture werewolf-light-and-arrow.png. NOT agreed yet: where her fire comes from.
| fire | shortest | beginner-like | usual | careful |
| the torch on the far bank, too fast in the ground to carry | 11 | 19% | 51% | 100% in 11 |
| same, she may carry it | 11 | 19% | 58% | 100% in 11 (he fell on the bridge in 74% of the usual player's wins) |
| a torch on this bank that his light set burning again | 8 | 74% | 92% | 100% in 8 |
| her own torch still in her hand | 8 | 77% | 92% | 100% in 8 |
- MY PICK: far bank, stays in the ground. From beside it her arrow only reaches ground on the bridge, so he's always on the bridge when it hits, and the burning wolf jumps into the river. It's the torch they were running for. Nobody sees him die: the river puts the fire out.
- Parts: hero keeps the wolf and the hounds off (without his shield the usual player drops from 51% to 42%; so it helps, but it isn't required), Wizard lights him up when he's on the bridge, princess crosses and shoots.
- To fix: average players need about 27 turns, waiting for him to step on the bridge. He should come onto the bridge sooner once she's across. Beginners lose mostly to hounds.

AGREED Dec 28, 12:35 PM: "Across the river" = her fire is the torch on the far bank.
Shorter fight (Dec 28, 12:45 PM): once she's across, the wolf heads for her and prefers the bridge (chase 3 in wolf2.mjs). Usual player 64 to 69% (was 51), about 25 turns, 17 of them before she even reaches the fire. A player who thinks one turn ahead: 87%, 16 turns (10 to the fire, 6 after). So what's left of the length is players dawdling, not the rules. He's on the bridge in more than half of the turns after she's there.

## ASKED Dec 28, 12:45 PM: where you go on after losing. NOT agreed
Today: always the start. Usual players: dead end about 44%, wolf about 65%, so both in one go about 3 in 10, first puzzle not counted.
1. from the last torch you reached, MY PICK (three places: the start, the torch before the dead end, right after the Wizard's rescue, so the surprise isn't repeated). 2. always the start. 3. last torch on Easy and Medium, the start on Hard.
After this, in this order (coordinator, 12:35 PM): the Crossbowman, the horn, then the whole plan start to finish for his yes to build. The hopeless moment before the Wizard has to be settled too: a few turns he can play but not lose, or a scene by itself.

DECIDED Dec 28, 1:08 PM: "The start only on Hard" = Easy and Medium go on from the last torch (start, torch before the dead end, right after the rescue), Hard goes back to the start.

## ASKED Dec 28, 1:12 PM: the Crossbowman on the far bank. NOT agreed
Live: he shoots four squares down the bridge, the burst doesn't reach him, so the hero has to lead with his shield. Tried in the wolf fight (wolf3.mjs, bow 1; 200 games): usual player 57% (69% without him), about 20 turns, next to nobody is hit by a bolt; in the best line found the Wizard takes him on turn 2. So he adds little and hides the wolf.
1. leave him out, MY PICK. 2. keep him on every level. 3. only on Hard.

DECIDED Dec 28, 1:12 PM: "Leave him out" = no Crossbowman on the far bank, on any level. Next asked: how the horn is found.

## DECIDED Dec 28, 1:15 PM: "He guesses wrong" = the horn is left on the bridge. First lines of The Road's ending card, Warrior: "This is the king's huntsman's horn." / "The wolf got him first." The Gate's ending gets "The wolf on the bridge was the king's huntsman." in front (princess: "my father's huntsman"). Exact lines as shown to him at 1:14 PM.

## ASKED Dec 28, 1:17 PM: the moment all hope is lost. NOT agreed
Same in all: bridge broken, the next torch burns across the river, about six turns of light, hounds close in a ring just outside it. On the last turn of light the wolf springs out and knocks the torch away, all black, then the Wizard's burst, the bridge mends, the fight.
1. you keep playing and can't lose, MY PICK: the ring only closes in, because they fear the light and wait for it to die. 2. you keep playing and can lose. 3. it plays by itself.
After this: the whole plan, start to finish, for his yes to build on the private test page.

## HIS idea, Dec 28, 1:17 PM (by voice): "maybe you should have to like fight in the dark a little bit for maybe like one or two rounds before the wizard saves you." Replaces the three options for the hopeless moment. The coordinator asked him in the main chat, NOT agreed yet: two rounds; torch out, only glowing eyes; more hounds keep coming; in round two the wolf knocks the hero down, the burst comes right then, he gets back up.
CHECKED (1:25 PM, wolf4.mjs, 200 games), it fits, with three fixes, MINE, not agreed:
- It fits the hounds' own rule: a turn to crouch, then the jump. Round one they crouch, round two they would jump. So two rounds need no cheating. It's also close to his first idea (Dec 26: the Wizard comes when your first player goes down, and you can't escape it).
- The torch goes out by itself, so the wolf no longer knocks it away.
- HOLE 1: the pack. With 4 hounds left around them after the light, only stunned, the usual player wins 12%, with 8 of them 0%. So his light has to drive the pack off into the woods, and only the wolf stays, stunned for two turns. Then: usual 86%, beginner-like 38%, 13 turns, shortest 8. That's shorter and easier than before (69%, 24 turns), so there's room for more hounds later (tune).
- HOLE 2: the shield. The hero has it back, so the wolf has to spring at him from behind, where it doesn't cover him.
- HOLE 3: while the torch still burns, the usual rule holds: whoever leaves the light can be taken. Only the two dark rounds can't be lost.
- The Wizard's burst is used up by the rescue and is ready again 6 turns later, which is what the fight was tried with.

DECIDED Dec 28, 1:18 PM, by voice: "I think you should be able to lose there. Because I think there needs to be some incentive on the road to actually kill some of the hounds." So: one or two rounds in the dark, losable. The coordinator asked him in the main chat, NOT agreed: the hounds still alive are the ones that come in the dark; enough road after the last torch to take some out first.

HIS correction, Dec 28, 1:19 PM, by voice: "you get to the bridge and you can't go on any further and there's no more torches. So the sooner you get to the bridge and start fighting off the wolves, the more that you can kill." = the bridge is a last stand, speed on the road buys light to kill hounds there. Replaces extra road after the last torch. Asked in the main chat, NOT agreed: hounds dart into the light one at a time (coordinator's pick) or you step out to the edge to hit them.

### The last stand, tried Dec 28, 1:40 PM (last.mjs, 40 games a cell; rough players, not proof). His follow-up 1:20 PM: "You're facing a werewolf and the hounds coming in on you, right?"
Coordinator told him the order (hounds while the light lasts, the wolf in the dark, the Wizard's light, the wolf fight) and suggested, NOT agreed: the light scares the pack off, the hounds left alive come back one at a time during the wolf fight.
1. Hounds left alive, coming back one at a time in the wolf fight (sv.mjs, 200 games), usual / beginner-like: one every 3 turns: 0 left 96/86%, 1: 91/56, 2: 78/38, 3: 74/31, 4: 67/22, 5: 64/19, 6: 65/24. Every 2 turns: 96, 91, 75, 64, 49, 48, 46. It works: every hound killed early helps.
2. HOLE: if new hounds keep replacing the ones you kill, arriving early doesn't pay, it even hurts (usual 15% with 8 turns of light, 23% with 3). So the pack at the bridge has to be a fixed number, all there from the start.
3. Stepping out against darting: darting helps the usual player with a pack of 4 or 6, NOT clearly with 8 (20% against 30% at 8 turns). Many games (30 to 40%) are lost in the light either way. A hound that darts into the light and out again (no bite) can be hit from inside. If it bites the next turn, nearly everybody loses (87 to 92%).
4. Fixed pack, darting without biting, two dark rounds, usual player, light left at the bridge 2 / 5 / 8 turns:
   pack of 4: 35 / 55 / 65%, pack of 6: 15 / 25 / 48%, pack of 8: 0 / 5 / 20%. Kills: about 1 / 3 / 5. A careful player with 8 turns of light killed nearly the whole pack and won 12 of 12 at every pack size, darting or stepping out.
   Stepping out instead: 4: 30/43/40, 6: 5/20/33, 8: 0/15/30.
   MY PICK, not agreed: Easy 4, Medium 6, Hard 8, about 8 turns of light for somebody who walks straight there.
5. The hounds left when it goes dark decide it (counted from the 18 runs with darting, two dark rounds, usual player): 0 left 49 of 49, 1: 20 of 26, 2: 16 of 32, 3: 13 of 44, 4: 8 of 30, 5: 1 of 19, 6 or more: 0 of 51. (Corrected 1:50 PM: the first tally written here was not a real count.)
Still weak: beginner-like players lose most games here (15 to 30%), mostly by leaving the light. Easy needs more help. Not tried: the whole level in one go.

## Cleaning up, Dec 28, 1:24 PM. HIS words, after hearing the whole level: "there's just a little bit too much going on now on this level. What can we cut, consolidate, or clean up"
DECIDED 1:28 PM, his words: "I like the small creek with the bridges. And the way that you have to get over off of the road in the side of the forest so that you can shoot a flaming arrow to burn all of the skeletons." = the dead end stays as in creek-pack.png, burning included.
ASKED in the main chat, NOT agreed: (a) the dry field becomes a short fire lesson that also teaches her flaming arrow (no separate stop); (b) the Wizard's light drives the hounds off for good, so none come back in the wolf fight.
Tried on paper (picture fire-lesson.png, map LB, 14 turns of light):
- Lesson: three dry bushes close the road, grass around them. She takes the torch, shoots on turn 2, it burns off, both walk through: 9 turns at the shortest. Shooting on turn 3 or 4 still wins (10, 12). No way through found without fire. The two hounds behind it run from the fire. The dry field took about 12 to 15.
- Wolf fight without hounds, usual / beginner-like (nh.mjs, 200 games): spring, crouch a turn, strike: 96 / 86%, about 11 turns. Without the crouch turn (he springs, and strikes next turn): 77 / 57%, about 11 turns. Burst every 10 turns in place of 6: 92 / 83%, little change. MY PICK, not agreed: with the crouch on Easy, without it on Medium and Hard.
- Whole level then, rough estimate: lesson 9 to 12, dead end about 22, river 10 to 16, wolf about 11: about 55 to 60 turns.
- Dead end with one footbridge, no burning, no growing pack (map S3), tried before his answer: 72% at 20 turns for the player who wins 30% of the agreed one at 22 (slip .07, see .8; at see .9 the agreed one is 44%). Dropped on his word; only useful if Easy turns out too hard.

### Why an arrow? Dec 28, 1:34 PM. Devan, thinking aloud on the call, not decisions: "why would you have to shoot an arrow to get there? What causes that?" / hounds crossing a bridge, "not going to be able to reach it on time"
The first lesson map (LB) had that hole: lighting it by hand wins too (12 turns against 9).
- (a) hounds coming over a small bridge, maps CA (from the side) and CB (from behind): nothing makes the shot necessary. Hounds stay out of torchlight, so the two just walk on (6 and 5 turns, bridge ignored). It also gives away the creek's answer (burn the bridge) before the puzzle. Two maps tried, not proof.
- (b) MY PICK, not agreed, map CF, 13 turns of light, picture fire-lesson-2.png: the same dry bushes with THREE rows of dry grass in front. By hand you wade in, light it, have to run back out of your own fire and wait: no win found at 12 or 13. Her arrow from the edge: shot on turn 2, 3 or 4 wins in 11, 12 or 14 turns. No fire at all: no way (bushes close the road). With two rows (CD) by hand still wins at 12 (turn 16).
- Cause in the world: dry bushes grown over the road, grass all round, the torch nearly out. It teaches both things the dead end needs: grass burns in a run, and she can light it from afar.
