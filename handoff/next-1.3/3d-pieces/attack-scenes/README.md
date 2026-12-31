# Prism Chess cinematic captures: test scene (Dec 24, 2026)
White marble knight takes black stone pawn. A demo for 1.3, not release work. Nothing here is in the game.

- `models/`: `ludo_*_original.glb` are straight from Ludo (knight, rook, bishop, queen and king: Hero, 15 credits each; pawn: Prop, 4 credits). The `_white` and `_black` files are lighter web copies in white and black, made for free by `convert.py`.
- `page/`: the private test page. `motion.js` is the timing, `shatter.js` breaks any piece into solid chunks, `glb.js` loads the models, `scene.js` is cameras and light, three levels: quick, cinematic, epic. Needs three.js 0.170.
- `cut.py`: cuts a piece cleanly out of its Ludo picture before it goes to 3D (paths inside point at /home/user/art).
- `source-pictures/`: the marble pictures the models were made from, and the first picture of the video.
- `video/`: the same capture as a Ludo clip.
- `check/`: draws frames of the scene in Node with simplified light (`node run.mjs 480 300 3 out.png cinematic@1.8 epic@4.2`). Needs three and @napi-rs/canvas, paths inside point at /home/user/page. `lineup.mjs` draws the whole set side by side.

To add a piece: make a three-quarter marble picture from the approved drawing (0.5 credit), turn it into 3D, run `python3 convert.py in.glb out.glb white` and again with `black`, then add it to PIECES in `scene.js` with its height and the turn that makes it face +x.


The knight, pawn, Wizard and Trebuchet are on the test page. Rook, bishop, queen and king are modelled but not used yet: heights to use 1.25, 1.5, 1.68, 1.85, no turn needed. The white pawn's veins are stronger than the others and could be evened out.
`kingfix.py`: Ludo put a stray block behind the king's cross; the white and black kings have it pressed flat, the original keeps it. All six pieces pass the break test (24 solid chunks each, same total volume as the whole). Close up, the queen's crown has a solid wedge on one side inside the points, only visible from above.

## Wizard and Trebuchet, solid pieces (Dec 24, 1:35 PM)
- Wizard: one model, `FLEX.wizard` bends him, `wizardPose` is his timing. The Ludo original has a stray horn on his back; `keepmain.py` took it off the white and black copies.
- Trebuchet: two models, frame and arm. The arm turns about its own axle hole; numbers are in `build.trebuchet` in `scene.js`. `trebuchetPose` is the swing, `rolling` is the stone afterwards.
- New attackers load only when picked (`api.act(name)`).
- Solid pieces: `apart()` in `scene.js` moves the knight back to the pawn's surface each frame, `findTouch()` finds where the knock-over lands. `check/touch.mjs` measures overlap for every ending: `node touch.mjs topple,shatter,burst,sink`.
- `check/page.mjs` presses the page's buttons in a pretend browser (needs jsdom).

## Dec 24, 2:20 PM: levels and checkmates
- `page/mate.js`: checkmate from any real position (FEN + move): who covers which square, order of the falling or rising squares, cage, lid, timings. `MATES` holds eight positions; the board is flipped for Black to win.
- `page/board3d.js`: `beginMate`, `trap`, `spotlight` (lit pieces, see-through), `bestSide` (finds the camera's side), `shots`. `plan.fast` is the short on-board version of the same timeline. `aimHome` is the exact camera sum that fixed the black screen.
- `page/attack.js` `levelFor`: the one place that decides quick, close-up or epic. Swap it for move ratings later.
- Checks: `check/mates.mjs` (all checkmates, both sides and views), `check/solid.mjs` (captures), `check/turn.mjs` (turning), `check/glsl3.mjs` (shaders), `check/page3.mjs` (buttons).

## Dec 24, 2:35 PM: all other scenes, captions, new endings
- `page/moments.js`: start, check, castling, en passant, promotion, draw, resign, time out. `MOMENTS` holds the positions, `SCENES` the timelines. `both: true` scenes always stay on the board. `makeBoard(canvas, onState, onBytes, onSay)`: `onSay(word, line)` gives the caption, so the game can draw captions itself.
- `api.set({ scene: 'castle', side: 'queen' })` then `play('quick' or 'cinematic')`; `scene: null` goes back to captures and checkmate.
- `endFor(attacker, captured, side)` in `attack.js` picks the ending. `ruinPose` in `mate.js` is the white king's crumbling pillar.
- `check/moms.mjs`: every scene, both sides, both views (overlap, camera, numbers, clean-up).
- `teaser/`: made with `check/film.mjs` from the board's own code, both checkmates of the "Two rooks" position.

## Dec 24, 4:30 PM: 37 more pieces in 3D (`all-new-3d-pieces.png` shows them, except the Prism)
- All Ludo "Prop" models (4 credits), except the crystal dragon ("Hero", 15). In `models/`: `ludo_<name>_original.glb`, `<name>_white.glb`, `<name>_black.glb`. Same three-quarter pictures in `source-pictures/`.
- Custom pieces: regent, dragon, archer, lich, assassin, shadow, tower, portal, hand, shapeshifter, necromancer, juggernaut, barricade, and `prism.glb` (built from code, one glass file for both sides).
- Medieval court: king, queen (the existing ones), watchtower R, jester-hat B, mounted-knight N, shield-bearer P. Animal kingdom: lion K, peacock Q, elephant R, owl B, stag N, hare P. Curiosities: moon K, jellyfish Q, spiral-stairs R, hourglass B, winged-boot N, candle P. Singles: crystal-dragon, eagle, wolf, cobra, shark, octopus, armor.
- Repaired by code, so the white and black copies differ from the original: barricade (bricks on both sides), portal (swirl on both sides), winged-boot (second wing), octopus (Ludo made it in two halves). Scripts in `check/`: twoside.py, portal2.py, wing2.py, octo.py.
- `necromancer` is the second try; the first is kept as `necromancer-first-try`. Crystal dragon white keeps its own pale colors instead of marble.
- Weak spots: plain backs on juggernaut, cobra and the necromancer's hood, a small bump behind the tower's gate, busy veins on the white owl, a stiff back arm on the octopus.
- None of them is on the test board or in the game yet: each still needs its height, its facing turn and an attack.
