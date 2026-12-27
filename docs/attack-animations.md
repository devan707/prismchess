# Attack animations

What plays when a piece attacks. Display only: the rules, the clocks and the
computer opponent never read any of it, and a move is final the moment it is
made. The code is in `src/fx` (data and planning) and `src/components/fx`.

## How a move becomes an animation

1. `Board` calls `useMoveFx(state)`.
2. When the board goes forward by exactly one move, `planMove(before, after)` in
   `src/fx/plan.ts` lists the cues: what plays, where, and when. It is a plain
   function with no React in it.
3. `FxLayer` draws the cues over the board (and a few under the pieces). Sizes
   are in board squares, so it fits any board, any screen and either side.

Nothing plays when a game is opened halfway, on an undo or a step back, when the
server sends a move the player already made, or when several moves arrive at once.
If the next move comes early, the picture finishes but a captured piece is gone
at once, so the board is never behind.

## What a maker can pick

```ts
interface PieceDef {
  fx?: {
    shot?: AttackFx; // attacks from a distance and stays put
    capture?: AttackFx; // captures by moving
    exit?: CaptureStyle; // what becomes of the pieces it takes
    move?: MoveSound; // heard whenever it moves
    captureSound?: CaptureSound; // heard when it captures
  };
}
```

`AttackFx` is a name from `src/fx/types.ts`. It is saved inside the piece's own
JSON, so there is no database change. Never rename one. An unknown name falls
back to the usual animation.

| | Usual animation |
|---|---|
| Ranged attack | Glowing arrow |
| Capture by moving | None, the piece just slides |
| Dragon's ranged attack | Fire breath |
| Wizard | Sparkles when it moves, a burst when it captures |
| Trebuchet from Castle Siege | Flying boulder |
| Portal, Necromancer, Juggernaut charge | Their own, not a choice |

`<AttackFxPicker value={fx} onChange={setFx} piece={def} />` is the picker in the
piece builder. It plays the pick on a small real board.

A variant with different animations is not a different variant: `rulesOf` in
`src/lib/social.functions.ts` leaves `fx` and `look` out of the duplicate check.

## How a captured piece leaves

A captured piece doesn't just vanish. `exit` on each entry of `FX` in
`src/fx/catalog.ts` names how it goes, and `EXITS` there holds the timing, the
art and the sound of each way.

| Hit by | The piece |
|---|---|
| An ordinary capture, an arrow, a dagger, a snowball | Is knocked over |
| A cannonball, an exploding arrow, an explosion | Shatters like glass |
| Ice | Freezes, then shatters |
| A boulder | Crumbles |
| Fire | Burns up |
| Lightning | Turns to ash |
| Magic | Dissolves into light |
| A shark | Is dragged under |
| A chomp | Is swallowed |

`planMove` lists it as an `exit` cue and `PieceExit` draws it from the piece's own
picture, so it works for uploaded pieces too. What is left stays behind the piece
that moves in. The computer doesn't wait for it. When a maker picked it, the piece
moving in waits up to a third of a second (`seen`), so the pick isn't hidden behind it. Normal chess, and pieces whose
maker picked no capture animation, stay plain.

A maker can choose instead of leaving it to the attack:

- **One piece:** `fx.exit`, the third choice in the piece builder. It counts for
  both ways the piece attacks.
- **The whole game:** `design.art.capture`, under Captures in the looks of a game.
  It covers the normal pieces too.

The piece's own pick comes first, then the game's, then the attack's usual way.
"none" makes pieces disappear at once. `EXIT_CHOICES` in the catalog is the list.
Being swallowed isn't in it, because it needs the jaws. Both are left out when games
are compared for duplicates, and neither needs a database change. A player's own
look never changes them.

The seven sounds for this are made by `scripts/make-exit-sounds.py`, not recorded.

## The player's switch

`<AnimationSwitch />` sits in the game settings, in the looks panel
(solo, online and history) and on the profile. It is kept on the device. Until
someone touches it, it follows the device's reduce motion setting. Off means no
pictures are loaded and pieces change squares at once.

## Sound

`planMove` also lists the sounds: at most one when a shot leaves, one when it
lands and one as the captured piece goes, timed from the same numbers as the pictures. `soundsOf` decides what is
heard: nothing on an undo, a reload or several moves at once, and one sound at
once when animations are off. `useMoveFx` plays them, plus check and checkmate.

- **Files:** `src/assets/sfx/<name>.mp3`, with the names and loudness in
  `src/audio/sounds.ts`. A missing file falls back to the plain capture or move,
  and those to a soft tone. A game downloads only what its pieces can use, after
  the player's first tap, and nothing when effects are off.
- **Adding some:** name the originals after their sound and run
  `scripts/pack-sfx.sh <folder>`.
- **A piece's own sounds:** `fx.move` and `fx.captureSound`, step 6 of the piece builder
  (`<PieceSounds />`). The choices are `MOVE_SOUNDS` and `CAPTURE_SOUNDS` in
  `src/fx/catalog.ts`. A picked capture sound replaces the hit and the sound of the
  captured piece leaving; a shot still leaves with its own. Four of the moves are made by
  `scripts/make-move-sounds.py`, not recorded.
- **Music:** put a calm loop in `src/assets/music`. The music control stays
  hidden until there is one, and music starts switched off. Those tracks are for every
  game. Our signature games each have one of their own in `src/assets/music/signature`,
  matched by name and board size in `src/audio/signature.ts`. Their music starts by itself,
  softly, after the first move, unless the player has switched music or sound off.
- **Settings:** `<SoundSettings />` has a switch and a volume for each, on the
  profile. `<SoundButton />` opens the same from a game's top bar and the piece
  builder. Kept on the device.
- `<Board quiet />` is for a second board that shows a game already on screen.

## The look

Fun, but grown up: thin light, fine sparks, glass, smoke that fades, and weight in
the way pieces move. No cartoon stars, thick outlines, bouncing or screen shake.
Prism colors stay soft and hazy, never full rainbow stripes.

## Adding or changing art

```sh
python3 scripts/draw-fx.py          # draws all of them
python3 scripts/draw-fx.py shark    # or just one
```

The effects are drawn by that script, so there is no art to license or keep
elsewhere. It needs Python with Pillow and numpy; the game itself doesn't. To use
a hand-drawn one instead, save it as `src/assets/fx/<name>.webp`: one row, with
the number of frames `sheets.json` gives. To add one, draw it there, then add it
to `FX` in `src/fx/catalog.ts` and to the choices. `gone` is when the captured
piece disappears, in milliseconds.

All the sheets together are about 1.5 MB, and the largest is 170 KB. A game loads
only the ones its pieces can use, once the page is idle, and a normal chess game
loads none.

## Tests

`bun test tests` covers the choices, the timing, playing once, and random games
on every built-in board.
