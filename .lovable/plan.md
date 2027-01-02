# The piece maker and board maker, rebuilt around moves and steps

## The goal

Anyone can make their first piece in under a minute, and an expert can set every detail, on the same screen, on a phone or a computer. Each step and each move carries its own settings and abilities. Everything you can make today stays possible, and you can ask for something new wherever you get stuck.

## What I measured

I ran the December 27 version and today's version side by side and made the same pieces in both, on a phone screen (411 × 738).

| Task | Dec 27: taps / screens scrolled | Today: taps / screens scrolled |
|---|---|---|
| Rook that goes up to 3 squares | 5 / 6.1 | 5 / 0.5 |
| Forward 3, then turn and go 1 | 8 / 9.3 | 10 / 1.6 |
| Moves straight, takes diagonally | 14 / 9.7 | 11 / 3.4 |
| Moves, then shoots | 6 / 6.8 | 12 / 2.5 |
| Freezes enemies | 6 / 6.8 | 5 / 1.4 |
| Find "ask for something new" | 2 / 4.5 | 2 / 1.4 |

Choosing from a drop-down counts as two taps. Today's count starts after "Build it yourself". These are scripted runs, so they measure effort, not whether a real beginner is confused.

**So your feeling was right about some of it.** Steps and shooting after a move both got harder. Scrolling got much better.

| | |
|---|---|
| **Bring back from December** | Numbered moves with their steps in plain sight. Direction and distance next to each other. "Add step" always visible. Short labels instead of questions. |
| **Keep from today** | The board, name, Try and Save always in view. Starting from a known piece. The compass, any distance, and every newer ability. The Wizard. |
| **Was wrong in both** | Move or take is set for a whole path, not per step. Abilities belong to the whole piece. Only one extra action can follow a move. |

Players are already running into this:

- 22 of 193 saved pieces that move have a path beyond a simple knight jump. They come from 12 makers.
- 51 pieces have a move that only moves or only takes.
- One player asked for a piece that goes 2 squares like a Queen, but jumps exactly 4 only when it takes.
- Another asked for a Drill that must move three times in one turn.

**The board maker:** there is no zoom at all. Squares on a phone are 35 pixels wide on 8×8, 23 on 12×12 and 21 on 16×16. A comfortable tap needs about 44. The first piece you can place is about 2.5 screens down.

## The new piece maker

One page that reads top to bottom, like the December version, but short.

```text
PHONE
+--------------------------------------+
| [ board ]   Name                     |  always in view
|  [bigger]   Look  Try  Save          |
+--------------------------------------+
| Starts from: Rook            Change  |
|                                      |
| MOVES                                |
| 1  Forward 3, then 1 left or right   |
|    (1) Forward 3  (2) Turn 1  (+)    |  steps, in order
|    +------------+  Distance  - 3 +   |
|    | \  ^  /    |  Up to | Exactly   |
|    | <  o  >    |  Pieces in the way |
|    | /  v  \    |  Blocked | Jumps   |
|    +------------+  On this square    |
|                    Pass|Stop|Take    |
|    When: Any time                    |
|    Then: + Add what happens next     |
| 2  Jumps 4, only to take          >  |
| + Add another move                   |
|                                      |
| INSTEAD OF MOVING   + Add            |
| ALWAYS              + Add            |
| Can't find it? Ask for something new |
+--------------------------------------+
```

- **Moves and steps.** Each move is a numbered card. Its steps are a row of small chips, and tapping one shows its settings in the same place, so nothing below moves. A simple piece is one step.
- **Every step has its own settings:** direction, distance, pieces in the way, and what it may do on that square (pass, stop or take).
- **Draw it.** Make the board bigger and tap squares in order. Each tap becomes a step. Then choose whether it goes only that way, mirrored, or in every direction.
- **Where an ability sits says when it happens.** This replaces today's confusing "When?" and "there" questions:
  - *Then*, under a move: after that move, or when that move takes something. One tap applies it to all moves.
  - *Instead of moving*: freeze, teleport, summon, shoot and so on.
  - *Always*: armor, size and facing, what happens when it's taken, turning into something at the far end.
- **The board shows what you're editing:** the path is numbered step by step, with different marks for pass, stop and take. Each move has a plain sentence under it.
- **Nothing is hidden.** Common choices are visible, and rarer ones sit behind one "More" in the same card, which shows when something in it is set.
- **Asking for something new** is at the bottom of the page and in every "Add" list. Your request says which move or step it was for, so you know what the player meant.
- **On a computer** the board is large on the left and stays put. The moves are on the right, with the chosen step's settings open.

## What pieces will newly be able to do

1. Jump on one step and be blocked on the next.
2. Take or stop partway along a path, not only at the end.
3. Have an ability that belongs to one move, such as "freezes only when it takes diagonally".
4. Do several things in a turn, in order: move, then shoot, then move again. Up to three extra actions.
5. Move a set number of times in a turn, optional or required. That covers the Drill.

If two moves reach the same square but lead to different things, the game asks the player which one they mean. The limit of three abilities stays for now.

## The board maker

- **Zoom:** minus, plus and Fit buttons, pinching, and scrolling with Ctrl on a computer. A hand button drags the board around, so moving it never places a piece by accident.
- **Board size on screen:** small, medium or large, remembered on your device. Small leaves room for settings, and large is for placing pieces.
- **Pieces right under the board.** A row of pieces to tap and place comes first, and the tabs become Pieces, Board, Rules, Looks and More.
- The quick game maker and the full editor get the same controls.

## Order of work

1. **Turn the comparison into a repeatable test.** Ten pieces from simple to deep, with taps, scrolling and how many taps deep each setting is. Record a checklist of every ability that exists today.
2. **Board maker zoom, size and piece row.** It stands alone, so you get it first.
3. **The new layout, with today's rules.** I build the step settings two ways, inside the card and as a panel from the bottom, run the ten pieces through both, and keep the better one.
4. **Settings per step:** mixed jumps, stopping and taking partway, and Draw it.
5. **Abilities per move, and turns with several actions.** This is the riskiest part, because online games and the computer opponent must follow the same rules.
6. **The Wizard, piece cards and the ask box** learn all of it. Then the full comparison runs again and I show you the scorecard.

Each stage works on its own, so you can try it on your phone before the next one.

## How we'll know it's better

| On a phone | Today | Target |
|---|---|---|
| Rook up to 3 squares | 5 taps, 0.5 screens | 5 taps, 0.5 screens or less |
| Forward 3, then turn and go 1 | 10 taps, 1.6 screens | 7 taps, 1 screen |
| Moves straight, takes diagonally | 11 taps, 3.4 screens | 8 taps, 1 screen |
| Moves, then shoots | 12 taps, 2.5 screens | 7 taps, 1 screen |
| Getting to a step's settings | 2 taps | 0 taps |
| First piece to place on the board | 2.5 screens down | In view |
| Square size when zoomed, any board | 21 to 35 pixels | At least 44 |

If a stage misses its target or makes another task worse, I fix that before moving on. Nothing on the checklist may go missing.

## What stays safe

- Saved pieces and games keep their exact rules, and open in the new maker without changing. I check every saved piece before each stage goes live.
- Unfinished pieces on someone's device still open.
- Prices, sharing, looks, sounds and animations stay as they are.

## Technical details

- **Model.** `Line` in `src/game/sentences.ts` stays the single source for the maker, Wizard, cards and requests. Ways get a stable id. Steps gain `stop` and `take`. `Power` gains optional move ids (left out means every move), an order, a count and `must`. Missing fields keep today's meaning, so there is no data migration.
- **Compiler.** `compileMovement` already honors `jumps` per step, and only `StepsEditor` forces one value for all. Stopping partway expands to shorter paths. Taking partway needs captures along a `Leap`, reusing `took` on `Move`. Hops that need a piece to jump over stay on one-step moves.
- **Turns.** `abilityNext` in `src/game/moves.ts` stops after one follow-up and picks the first that fits. It becomes an ordered queue, with a position and a remaining count next to `pendingUse`.
- **Same square, two moves.** `goWays` drops duplicate destinations. Keep both when their follow-ups differ, add the move to `choiceKey` in `src/lib/match-rules.ts`, and add a chooser to the board.
- **Computer opponent.** `src/game/ai/core.ts` mirrors the rules with packed 32-bit moves and three ability slots. Stage 5 starts by proving the extra information fits. `coreCheck.ts` and `tests/every-ability.test.ts` must agree before any of it is offered.
- **Saved pieces.** A test rebuilds every stored definition through `linesOf` and `build`, and compares it with `sameRules`.
- **UI.** New `MoveCard`, `StepChips`, `StepPad`, `ThenList` and `DrawPath` replace `Settings`, `Way` and `StepsEditor`. `SceneBoard` gains numbered paths. The form for changing a piece inside a game uses the same parts.
- **Zoom.** One `BoardViewport` wraps `DesignerBoard` in `/make` and `/sandbox`. It zooms around the pointer, uses a non-passive wheel listener, and keeps cutting and marking accurate at any zoom.
- **Wizard.** Update `wizard-rules.ts`, `wish.ts` and `wish-check.ts` together, so he only offers what the rules can play.

## Optional ideas

- Ask three to five of your active makers to try the new maker before everyone gets it. It's the only real test of "can a beginner work it out".
- Raise the limit of three abilities later, if players hit it.
