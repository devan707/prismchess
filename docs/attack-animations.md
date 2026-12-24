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

## The player's switch

`<AnimationSwitch />` sits in the game settings, in the pieces and board panel
(solo, online and history) and on the profile. It is kept on the device. Until
someone touches it, it follows the device's reduce motion setting. Off means no
pictures are loaded and pieces change squares at once.

## Adding or changing art

```sh
python3 scripts/pack-fx.py <animations folder> <effects folder> src/assets/fx
```

Needs Python and Pillow. To add one: list it in `pack-fx.py`, run it, then add it
to `FX` in `src/fx/catalog.ts` and to the choices there. `gone` is when the
captured piece disappears, in milliseconds.

All the sheets together are about 520 KB, and the largest is 83 KB. A game loads
only the ones its pieces can use, once the page is idle.

## Tests

`bun test tests` covers the choices, the timing, playing once, and random games
on every built-in board.
