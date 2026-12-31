# What our pieces can do, open to players: the list and the plan
Dec 29, 2026, about noon. **SETTLED: Devan said "Yes, build it" at 11:56 AM.** Going live needs his own separate yes. Part 5 (12:15 PM) adds the 2 by 2 size, sides and armor, and wins where it differs from part 2. Read against live main cdd68525, Juggernaut fix from 7d9b2f1.
DECIDED = Devan's own words. MINE = Claude's proposal, not agreed. CHECKED = played on the game's own rules (scripts in checks/, run with bun, nothing in the repo changed).

## What Devan decided
- Dec 29, 11:44 AM: "all the capabilities of pieces that we have made should be available to users who want to make similar pieces including pieces that are more than one square and rotationality". Two squares is the limit for now, "We may expand that later".
- 11:46 AM: the maker picks how a piece faces, one of three: "You can use a turn to rotate it", "facing whichever way it lasts moved" (Warrior), or "always facing One direction" (Juggernaut).
- 11:46 AM: it goes into building by hand as well as the Wizard.
- 11:55 AM, on how far one turn goes: "I think that this is one of the parameters that creators can set. They can either give it free rotation, or maybe they have a slower vehicle that can only rotate a quarter turn at a time. This seems like more of a piece setting than a choice for us to make. We are building customizable rotationality". So: **where two ways both make sense for some piece, it's a setting for its maker, not a question for Devan.**
- 11:45 AM: "get the mechanics and how they interact with other pieces right so we're not creating lots of bugs here".
- Dec 27: "a modular creation system not just tag on additional abilities that clog up the creation tool", "enrich classes of abilities".

## 1. The list
How it was CHECKED: each piece was built from the maker's own sentences and both versions were played on 400 random boards with chess pieces and 400 with all our pieces, comparing every board that can follow.

### Can already be built by hand: 9 of our 15
| Piece | Note |
|---|---|
| Archer, Dragon | Same on all 400 chess boards. Tiny differences: our Archer can't break a Barricade from the side, theirs can. Their Dragon flies with a button instead of a tap. |
| Assassin | Same on all 400, with 9 ways to move (10 is the most). By hand only: the Wizard has no word for "turn right, then left", so he can't make it exactly. Small fix in spell-extras.ts NEXT. |
| Wizard | Same on all 400. A Prism turns theirs but never ours. |
| King's Hand | Same (25 of 25, 33 of 33, 39 of 39 results). |
| Regent, Lich King | A two-step piece with the crown: same on 300 of 300 boards. |
| Shapeshifter Pawn | Yes, except taking in passing. |
| Prism | Yes ("Flip"). |
Of the chess pieces only the Pawn's taking in passing and the King's castle with a Juggernaut can't be made. MINE: leave both, they are chess, not ours.

### Only ours can do this
| Piece | What a player can't make | Where it would go (no new kind of ability) |
|---|---|---|
| Juggernaut | Two squares. Taking everything in its way in one move. Its front armor CAN be made ("can't be taken from the front"). | "Size", see 2. A new choice under "What about pieces in between?": "It takes every enemy in its way". |
| Shadow Knight, Twin Tower | The twin can take too, and if one falls both fall. Today a player's twin only follows onto empty squares, stays when it can't, and lives on alone. | Team up, Mirror: "They share one life": the twin takes as well, one can't go without the other, both fall together. |
| Necromancer | Bringing an enemy that fell over to your side, on the square where it fell. Players bring back only their own, on any free square in reach. | Place, "a lost": add "whose" (yours, theirs, both) and "where it fell" as a place. |
| Portal | Moving your King. A player's swap never works on a King (CHECKED). | Team up, Trade places, and Carry: Kings allowed when they don't land in check. |
| Barricade | Only goes down right in front of your own piece. A player's wall goes on any free square (62 against 1 in the check). | Where it starts: "right in front of one of your pieces". |
| Wizard, Necromancer, Portal, Juggernaut | A Prism can't turn them. | Armor: "a Prism can't turn it". |
| Knight, and anything called "Trebuchet" | Take through front armor. A player's own knight can't. A piece with trebuchet in its NAME can, which nobody knows. | Armor: "goes through front armor". The name goes on working for old pieces. |

### Dark Prism
| Who | What a player can't make | General? |
|---|---|---|
| Warrior | A shield that faces the way he last stepped | Yes: "Faces", see 2. |
| Wizard's burst | Stuns EVERY enemy within 4 squares in view for 2 turns. Players freeze one at a time. | Yes: Magic gets "one, or all of them". |
| Soldiers at The Gate | Get up again some turns after they fell, unless somebody stands there | Yes, later: Change, "when it's taken", "gets up again after 3 turns". A strong idea for players, but big for the computer opponent. |
| Raid's Assassin | Can't slip past a square beside a hero | Maybe later. It helps in a dungeon and is hard to explain in one line. |
| Archer, Skeleton, Crossbowman, Dragon, Lich King, Necromancer | Can be built, or the same as above (the first three have no problem in the maker, CHECKED) | |
Stay in the quests: torches, fire and brush, lanterns and guards on rounds, the hounds' crouch, bones as a level rule, the chest and doors, the king and queen who obey the closer prism. They are rules of the place or of how the enemy thinks, not of a piece, so in a player's variant they would need a board made for them. The Warrior's shield is also down while he carries the chest or a torch: that stays there too.

### Also worth doing: "Starts like" our own pieces (MINE)
The maker offers only the six chess pieces to start from. Once every piece of ours is also written as sentences, "similar pieces" is one tap: start from the Archer and change it. The same sentences are the test that ours and theirs stay equal.

## 2. The plan (MINE unless marked)

### Faces: one setting, three answers (DECIDED)
1. **Always toward the other side.** As every piece today, so nothing saved changes.
2. **The way it last moved.** No turn spent.
3. **You turn it.** Turning is that turn's move. It may also move without turning.

One rule each:
- **Forward, back, left and right in all its ways and attacks go by the way it faces.** So does its front.
- **The front is everything ahead of it.** One formula (facing and direction point the same way) gives today's Juggernaut rule AND the Warrior's three sides, for all 8 ways (CHECKED). Only difference from the quest: an L jump from slightly ahead counts as ahead.
- **Only its own move turns it.** Shooting, teleporting, and being thrown, pulled, swapped, carried or mirrored don't.
- "The way it last moved" is the straight line from where it started to where it landed, nearest of the 8 ways (an L jump counts as slanted, there are never ties). In a turn of two steps, the last step counts, so out and back turns it round, like the Warrior.
- Whatever comes onto the board faces the other side. What changes sides keeps the way it faces, except kind 1, which always faces the other side.
- A turn never takes, isn't allowed while frozen or when you must take, and can give check, because the piece may now face the King.
- **"You turn it" has two settings of its own**, seen only then (the first is DECIDED as a setting, values and the second one MINE):
  - How far it turns: any way (default), a quarter, or an eighth. A two-square piece has any way (a quarter or right round, as it needs the room) or a quarter.
  - When it turns: instead of moving (default), or after it moves, in the same turn. Uses the two-step turn the game already has for abilities "after it moves"; nobody has to use it.

### Size: 1 square, 2 side by side, or 2 in a line
How it goes round follows from "Faces", so there's nothing more to set:
| Faces | Side by side | In a line |
|---|---|---|
| Always one way | Moves as a block (our Juggernaut) | Moves as a block |
| The way it last moved | Not offered: it would sweep over squares nobody sees | **Follows like a train:** the front goes, the back takes the square behind it, round corners too. Always fits, because the front has just been there. Straight ways only. Going back, the back end leads. |
| You turn it | Swings a quarter round one half, or turns right round | The same |
- **No room to swing:** that quarter isn't lit. Turning right round always works, since the two halves only change places. CHECKED on 1,340 spots in random middlegames, 8 by 8: no room for either quarter on 14 percent. Straight only without turning, a long piece is stuck on 28 percent of them; swinging makes that 5 (0 with turning round); following 2. So a long piece that never turns gets a warning in the maker.
- Both squares have to be there and be free or hold an enemy it takes. Edges, cut-out squares and own pieces stop it.
- Taking either half takes the whole piece (told Devan 11:42 AM, no objection).
- A shot or a "forward" move goes from its front: one half in a line, both side by side. "Beside it" means beside either half.
- Two at most (DECIDED). The rule for a train works for three and more later: each part takes the square of the one before it.

### How both meet everything we have
The rule that keeps bugs out: **a player's two-square piece is treated like the Juggernaut wherever the Juggernaut already has an answer.** That's the tried path in both rule engines.
| It meets | Facing | Two squares |
|---|---|---|
| Being taken, shot, blown up | Front counts by where it faces | Either half is the whole piece, and it counts once |
| Front armor | Turns with it | Counted from the half that is hit, as today |
| Freeze, shield, turning to the other side | Frozen can't turn. Changing sides: above | No effect, like the Juggernaut |
| Prism | Changing sides: above | Never changes sides, like the Juggernaut |
| Portal, trade places, throw, pull, castle, come along, mirror | Keeps the way it faces | Not possible, either way round |
| Carrying (being built) | Carrying doesn't turn it. Set down facing the other side | May carry one piece, set down beside either half. Can't be carried |
| Teleport itself | Keeps the way it faces | Left out |
| Its own attacks and blasts | Direction goes by where it faces | From its front. Its own blast rings both halves |
| Go again, resting moves (being built) | Turning is not a step of "go again", and doesn't use up or need a rested move | The same |
| Turn into something | Keeps the way it faces if the new piece has one | Can turn into a one-square piece on its front square. Nothing turns into a two-square piece |
| Far end | Faces the other side | When its front gets there |
| Putting down, bringing back, leaving behind, waiting beside the board | Faces the other side | Left out at first: it only starts on the board |
| Necromancer | Faces the other side | Can't come back, like the Juggernaut |
| Crown (as the King of a game) | Fine | No |
| Pieces kept to put down later, must take | Fine. Turning isn't allowed when you must take | Can't be kept, like the Juggernaut |
| Goal squares | | Either half on it counts |
| No move left | A turn is a move, so it can save you from being stuck | The same |
| Same position three times | The way it faces is part of the position | The same |
| Take back, saved games, online | Nothing stored on a piece that faces the other side, so old games read as before | Each half knows which one it is |

### What it touches, and how big
| Part | Facing | Two squares |
|---|---|---|
| Rules (types.ts, moves.ts, rules.ts positionKey) | Medium. `turnedToFace` already turns every way to move by color, so it becomes one of 8 | Big. All of `special: "juggernaut"` and `id === "J"` (about 40 places) become "has two squares" |
| Computer opponent (ai/core.ts) | Medium to big. Pieces are 32-bit numbers with 3 bits free; facing alone needs 3. So a second number for each square, see the note for the abilities session. Ways are worked out ahead by color, now by 8 facings | Big. Also what it's worth and where it likes to stand |
| Online (match-rules.ts) | Small: same rules, one new field in `choiceKey` | Small |
| 2D board, phone | Medium: a gold arc like the Warrior's. Kind 3: a "Turn" button, then tap an arrow | Medium: the Juggernaut's two-square tapping exists, it has to work lengthwise and light both landing squares |
| 3D board | Nothing: only normal chess has it (GameBoard.tsx) | Nothing |
| Pictures | Small: the picture stays upright, only the arc turns | Medium: a picture twice as long, drawn from above so it can turn. For in-line pieces without one: the normal picture on the front half and a plain body behind it |
| Shared pictures, small previews, attack animations | Small | Medium |
| Description (explain.ts), Wizard's words (wish.ts vocabulary writes itself, spell-extras.ts), points | Small | Small to medium |
Order: facing first, on its own, then two squares, then the small enrichments of the list (each separate, each small).

### By hand, on a phone
Picture: 2-settings-on-a-phone.png (a slow tank and a train).
- One card under "How it moves", **Size and facing**, closed until tapped: "1 square, always ahead". It opens to two rows, Size and Faces. "You turn it" adds How far it turns and When it turns. So a player who doesn't care sees one line, and nobody sees more than four rows.
- Under the rows, one plain sentence of what it does now, as for every other setting.
- The board on top shows the arc, and both halves.
- "It takes every enemy in its way" sits behind More.

### Tests
- `coreCheck.ts` plays random games on both rule engines and stops at the first difference. Extend its random pieces with the three facings and both sizes, and the abilities session's mixed-abilities test the same way. A row of the table above isn't done until random games hit it.
- The Juggernaut: record its moves on some thousand random boards BEFORE the change and compare after. Same everywhere, except for the bug below.
- Every piece of ours against its sentence version, as in checks/t1.ts.

## 3. A live bug found on the way
Two Juggernauts of one side standing side by side pull each other apart. CHECKED with legal moves only on a 12 by 12 board: they walk to columns 4 to 7, a charge from column 5 takes halves 5 and 6 along and leaves 4 and 7 standing as halves that can't move. Taking the half on column 5 removes 5 and 6 as well.
Why: the picture pairs halves in order (juggernautPairs.ts), the rules take the first neighbor (findJuggPartner, juggHalfAt, `partner` in core.ts, which agrees, so coreCheck can't see it).
Fix: each half knows which one it is. That's the first piece of the two-square work, and can go out before it. 
**FIXED Dec 29, 12:10 PM on branch `juggernaut-halves` (3639ac7), LIVE since Dec 29, 12:30 PM.** No need to store anything on a half: every Juggernaut is whole, so an unbroken run splits up in only one way (`otherHalf` in juggernautPairs.ts, now used by the rules and the computer's board too).
Found with it and fixed on the same branch: a Dragon's breath from 2 squares away, a Shadow Knight and a Twin Tower took only one half and left the other standing, unable to move. Now whoever takes one half takes both. CHECKED: 6,000 random boards full of Juggernauts, no half left alone (before: hundreds); both rule engines agree in 7 runs of 45 seconds. Two more runs stopped at an old crash without any Juggernaut in it, handed to the abilities session in its note. The tests that run without the game's packages pass, the rest (22 files) couldn't load here, before or after.

## 4. Decisions
1. How far one turn goes: DECIDED Dec 29, 11:55 AM, a setting for the maker (see 2).
2. The rest that was going to be asked (follows like a train, side by side or in a line, room to swing) is settled the same way, as settings with a default.
3. NOT offered, because it would bring bugs or squares nobody sees coming: side by side together with "the way it last moved"; freezing, swapping, throwing, carrying or bringing back a two-square piece (like the Juggernaut).
4. ASKED Dec 29, about noon: is the whole plan settled, so it can be built after the abilities being built now? Going live needs its own yes later.
Order of building: the Juggernaut halves (and the bug), facing, two squares, then the small ones of the list.

## 5. Added Dec 29, 12:15 PM: 2 by 2, sides, armor
### Devan's words
- 11:58 AM: "If it wouldn't create too many bugs [...] I'm considering also allowing a piece to be four squares in a square". 12:00 PM: "Let's make 2x2a size option".
- 12:00 PM: "we need to have certain abilities associated with its direction. Such as its ability to move, shoot or defend in the direction it's facing. And also there may be certain vulnerabilities [...] in the directions it's not facing either on its sides or its back or both". 12:01 PM: "there may be directions where it is armored". "Speaking of armored, that should be another ability that pieces have potentially".
- MINE (main chat's, told him): armor that breaks; armored sides show while choosing a move; at least one side open for armor that never breaks. Everything below is MINE.

### Sides: one rule, for facing in all 8 ways
**Ahead of all of it is the front, behind all of it is the back, and what is left is its left or right side.** Every square belongs to one side.
- One square, facing up: the three squares ahead and everything above that row = front (today's front armor, unchanged). Exactly beside it = left or right. Facing slanted: the same with the slanted line through it.
- Bigger pieces: measured from the whole body, not the half that is hit (replaces "counted from the half that is hit" in part 2). The same for our Juggernaut, whose halves share a row. A 2 by 2 has two rows that count as beside it.
- What counts is where the attacker stands before it attacks, jumpers too.
**Moving and shooting by side needs nothing new:** ways to move and attacks already pick their directions out of eight, one by one. With "Faces" those directions go by where it faces. So a cannon that shoots ahead and rolls back is two lines a player can write.

### Armor: one card, more choices (the kind "guard")
- **What does it do?** Can't be taken / Can't be shot (as today) / Shoots 1 further (only for others, as today).
- **From which sides?** Front, left, right, back, tapped on a small picture of the piece. Default: front. Old pieces with "can't be taken from the front" become exactly that. "Can't be shot" gets the same picture, default all sides, as today.
- **How strong?** Never breaks (default) / Breaks after one hit. All four sides only with "breaks". Not for a King, and not for armor given to pieces beside it.
- An open side is the weak spot. No setting of its own.
- On the board: a thin line on each armored side while choosing a move, dashed once it's cracked and gone for good.

**Armor that breaks, in one line:** the first attack on an armored side breaks the armor, and the attacker stays where it was.
| It meets | Rule |
|---|---|
| Attack from an open side | Takes it at once, armor or not |
| The hit | It's that player's move. Nobody moves, nothing is taken. The whole armor is gone, on every side, for good |
| Shots, attacks from where it stands | Break it the same way. "Can't be shot" still stops them altogether |
| An attack on several at once | Each armored one loses its armor, the others are taken |
| Knight, Trebuchet, "goes through front armor" | Take it at once |
| A Juggernaut's charge, moves of pairs, bites | Stopped by armor as today, they don't break it |
| Blow-ups of a taken piece, Atomic games | No armor helps, as today |
| Shield | Nothing touches it, so nothing breaks either |
| Freeze | A frozen piece keeps its armor |
| Check and mate | A hit takes nothing, so hitting the piece that gives check doesn't end the check. No breaking armor on a King, so mate stays mate |
| A King hitting | It stays where it is. Allowed whenever it isn't in check afterward |
| Must take, "when it takes", go again after taking, kept pieces | A hit isn't taking |
| Two-step turns | A hit is that step, and ends the turn |
| Changing sides, being moved, turning | Keeps its armor as it is, cracked or not |
| Turning into something, coming back, copies | The new piece's armor, whole |
| Big pieces | One armor for all of it |
| Same position three times | Broken or not is part of the position |
| Take back, saved games, online | One mark on the piece, only once it's broken, so old games read as before |
| Computer opponent | Worth a bit less without it; a hit counts as a forcing move when it looks ahead |
Needs one more bit in the second number per square (with facing).

### Size: 1, 2 side by side, 2 in a line, 4 in a square (2 by 2 DECIDED)
Built as "covers these squares" from the start: a list of squares around one corner, turned with the piece. Pairs are the list of two. Nothing larger.
**One rule for all big pieces:** every square it would stand on has to be there and be free, its own, or hold an enemy it takes. Going far, it stops at the first enemy it touches. It takes everything it lands on.
- Tapping works like the Juggernaut: the square you tap is the one that goes where you tap next.
- Attacks go from any of its squares, never through its own body. (Replaces "from its front".)
- 2 by 2 turns on the spot, needs no room. All three answers of "Faces" fit, "the way it last moved" too, since nothing swings.
- Jumps: only the landing squares matter.
- Left out for every big piece, as for the Juggernaut: King, castling, being frozen, swapped, thrown, carried, brought back, turned by a Prism, put down later. Also turning into something else, at first (replaces the row in part 2: nobody could see on which of its squares the small piece would stand).
- Boards narrower than 4: not offered.
**What 2 by 2 costs: little once two squares work.** Same moves, taking, armor, check. Extra: placing it in the board editor, a picture twice as big, and tables for the computer's board with four corners in place of two. CHECKED on random middlegames: on 8 by 8 it can't move from 2 percent of its spots one step any way, 4 percent straight up to 3 or jumping like a knight, 14 percent when it only goes ahead (10 by 10: 1, 2, 2 and 7). Less stuck than a 2 in a line that never turns (28). So the builder warns only for a big piece that goes one way only.
Goes in only when the mixed random games are clean on it; otherwise two squares go first and Devan is told so.

### Order
Juggernaut fix (done), facing, armor by side, two squares, 2 by 2, armor that breaks, then the small ones of the list. Facing starts on the abilities session's branch once it's finished.

## 6. What's built (LIVE since Dec 29, 4:27 PM, main 9dbaf790; way back: git revert -m 1 9dbaf790, push, publish; two small fixes live at 5 PM, main 7cdbfb3d, revert that one first)
Rotation, armor by side, two squares and 2 by 2 are built and agree in both rule engines, also mixed with every ability in random games. Where it differs from the plan above:
- A big piece may carry others. It can't hop, promote, teleport, swap, castle, throw, bite, copy moves, become or grow.
- A pair swings a quarter round the half you tap, or turns right round. Two side by side can't face "the way it last moved"; two in a line that do go only straight, like a train.
- A king always stands on one square. In Make, a big piece that's swapped in makes room: the cheapest neighbor goes, never a king.
- No warning for a big piece that goes one way only.

Since then, all on the same branch, each one a setting in a sentence that was there already:
| Of ours | In the maker | Checked against ours |
|---|---|---|
| Armor that breaks (new) | Armor, "How strong is it?" | Part 5's table, one test a row |
| Knight, Trebuchet | Armor, "Goes through armor" | |
| Wizard, Necromancer, Portal, Juggernaut | Armor, "A Prism can't turn it" | |
| Portal | Trade places and Carry, "And a King?" | Same squares |
| Barricade | Stand, "right in front of" your own piece | Same squares |
| Wizard's burst (Dark Prism) | Magic, "How many?" all at once | |
| Juggernaut's charge | How it moves, "It takes every enemy in its way" | Same boards, 300 random ones |
| Shadow Knight, Twin Tower | Mirror, "And when one is taken?" both are gone | Same boards, 160 random ones. Only difference: a player's twins can't go right through each other (which changes nothing on the board) |
| Necromancer | Place, "One the other side lost" or either side, "Where it fell" | Same squares and pieces, 50 random games |
**Starts like one of ours:** "One of our own pieces" under the six chess pieces: Archer, Dragon, King's Hand, Juggernaut, Necromancer, Shapeshifter Pawn, Assassin, Wizard, Shadow Knight, Twin Tower. Each plays as ours (tests/our-pieces.test.ts). Differences left: the Dragon flies with a button; the King's Hand may leave a King in check with its first step and cover it with the second, a player's can't; taking in passing. Left out: Regent and Lich King (a King's Hand with the crown), and Barricade, Portal and Prism, which are the kinds of structure already. The Wizard is told what one of ours does when a wish says "like your Archer".
**Left for later, as planned:** getting up again some turns after it's taken.
