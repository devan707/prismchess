# Creation-tool benchmark

## Method

Run `python3 scripts/qa/creation-benchmark.py`. It starts from the visible Rook choice in the maker, uses a fresh signed-out browser per task, and never sends a request or saves a piece to an account. A native selection counts as two taps, a text entry as one. Scrolling is cumulative absolute page travel; modal travel should be counted separately when comparing a modal layout. The initial Rook tap is included. Runs use 411×738 phones and 1280×1800 computers.

This is a scripted walkthrough, not evidence that real beginners understand the labels. The earlier December comparison used matching phone dimensions, but its desktop run was shorter; desktop comparisons should not reuse those earlier figures.

## Ten tasks

1. Rook up to 3 squares.
2. Forward 3, then 1 left or right.
3. Moves straight, takes 1 diagonally.
4. Moves, then shoots diagonally 2–3 squares.
5. Freeze only on taking with this move.
6. Mixed jumps with intermediate stop and capture.
7. Two optional extra moves.
8. Two required extra moves (the Drill).
9. A scoped extra move plus side armor.
10. Find the new-ability request field.

## Acceptance

- Common movement settings require no unfolding; Add step is directly visible.
- The board, name, Try and Save remain reachable.
- No horizontal page overflow at 360 or 411 pixels.
- All three action types remain clear: alternative move, segment within a move, extra action within a turn.
- Every existing capability in `creation-capabilities.md` remains available.
- Do not claim a beginner completion time without a real beginner trial.

## Bottom-panel comparison

The actual prototype was run at both sizes and then removed. On a phone, it required 7 taps for the 3-square Rook, 9 for the turn, 10 for split move/take and 10 for mixed steps. It reduced scrolling for deep pieces but hid the main controls behind Edit step and Done, even on a computer. Inline controls keep the main levers visible and save two taps on simple editing and deep segment editing; that is the chosen layout. The prototype was a bottom editing panel, not a full-device native sheet.

This is a trade-off, not a claim that inline wins every metric: bottom panels reduce page travel for deep pieces. A real beginner trial is still needed.

## Chosen inline layout: final measured results

| Task | Phone taps | Phone travel, screens | Computer taps | Computer travel, screens |
| --- | ---: | ---: | ---: | ---: |
| 3-square Rook | 5 | 0.00 | 5 | 0.00 |
| Forward then turn | 7 | 0.00 | 7 | 0.00 |
| Straight move / diagonal take | 8 | 1.69 | 8 | 0.00 |
| Move, then shoot diagonally 2–3 | 8 | 0.88 | 8 | 0.00 |
| Freeze on this move's capture | 7 | 0.88 | 7 | 0.00 |
| Mixed jumps, stop and take | 8 | 0.61 | 8 | 0.00 |
| Two optional extras | 7 | 0.88 | 7 | 0.00 |
| Drill, two required extras | 8 | 1.66 | 8 | 0.00 |
| Scoped extra + armor | 7 | 1.75 | 7 | 0.20 |
| Find new-ability request | 1 | 1.33 | 1 | 0.00 |

Against the earlier phone walkthrough: the 3-square Rook stays at 5 taps while dropping from 6.1 screens of travel to zero; forward-then-turn improves from 8 taps/9.3 screens to 7/zero; split move/take from 14/9.7 to 8/1.69. The new scoped shooting and freezing tasks have more controls than the old global-ability tasks, so their counts are not like-for-like.

The inline prototype beats the bottom panel on direct movement access but not on deep-piece scrolling. Neither scripted test proves that a first-time maker understands the words. That requires a real maker trial.

## Verification

- 299 focused regression tests passed after the final changes.
- All 196 saved pieces round-trip without changing their rules.
- Phone walkthroughs pass at 360 and 411 pixels; computer walkthrough passes at 1280×1800.
- Real pinch, cursor-centred wheel zoom, panning, and 16×16 squares at least 44 pixels pass.
- Placing a knight and cutting mirrored squares at zoom target the right cells.
- Signed-in Save opens both visibility choices; neither choice was clicked, so the test changed no account data.
- Wizard prompt/parser checks passed; no paid Wizard call was made.
- The referee tests distinguish same-square alternatives; no live online match was played.
- No actual final save was sent, and no first-time human maker trial has occurred.


## From the first screen (January 2)
Every build starts at the blank piece. Run `python3 scripts/qa/creation-benchmark.py`. Phone, 411 x 738:

| Idea | Taps | Page moves under the thumb |
| --- | --- | --- |
| Bishop that jumps over its own pieces | 3 | no |
| Knight that then hits diagonally | 3 | no |
| Leaps ahead, bursts, jumps to the side | 8 | no |
| Up to 3 straight, then a turn | 4 | no |
| Queen that freezes | 3 | no |
| Moves straight, takes diagonally | 5 | no |
| Armor, on four squares | 5 | no |

Still to do: watch new makers use it.
