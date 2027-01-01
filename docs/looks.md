# Piece looks and chess sets

How a piece moves and how it looks are kept apart.

- **Piece**: the rules. A `PieceDef` in `src/game`. The engine and the computer
  opponent only ever read this.
- **Look**: a picture for White and a picture for Black. One picture can serve
  both sides.
- **Set**: a family of looks, keyed by piece id. A set may be incomplete.

The code is in `src/looks` (data and lookup) and `src/components/looks`
(pickers). Nothing under `src/game` reads a look. It only carries two optional
fields for storage: `PieceDef.look` and `Design.art`.

## Which look is shown

`resolveLook` in `src/looks/resolve.ts` takes the first one that exists:

1. The look the variant's maker picked for that piece in that variant
   (`design.art.looks[pieceId]`).
2. The set's picture of that piece.
3. The piece's own look: `def.look`, then the older `def.imageUrl`.
4. The Emerald picture for a built-in piece, or `def.glyph` for a custom one.

A missing picture or an unknown id moves on to the next line, so a piece always
shows something.

The set comes from the player's own choice, then the maker's (`design.art.set`),
then Emerald. The board works the same way, and falls back to the board that
goes with the set.

### Telling the sides apart

A look with two pictures is drawn as it is. With one picture, or an emoji, the
piece stands on a round base in the set's colors, light for White and dark for
Black, with a thin outline in the same `finish`. The picture keeps its full
color. `Stand` in `PieceGlyph.tsx` draws it, and `drawOutfit` in
`share-image.server.ts` does the same for share pictures. An outline alone isn't
enough: a pale picture with a dark edge looks like a White piece.

In the "Classic symbols" set, built-in pieces and emoji look the way they did
before sets existed.

## What is stored

```ts
type PieceLook =
  | { from: "set"; piece: string }                    // follows the set showing
  | { from: "library"; id: string }                   // "animals/fox"
  | { from: "upload"; white: string; black?: string } // the maker's pictures

interface PieceDef { look?: PieceLook /* ... */ }

interface Design {
  art?: {
    set?: string;
    board?: string;
    looks?: Record<string, PieceLook>; // by piece id, for this variant only
    capture?: CaptureStyle; // how taken pieces leave, see attack-animations.md
  };
}
```

Every field is optional. Older games and pieces have none of them and need no
change. `design.art` is left out when two variants are compared for duplicates,
because the rules are what make a variant different.

A player's own choice is `{ set, board }`. It is kept in `localStorage` under
`play:looks`, and in `profiles.look_prefs` when they are signed in. `null` means
"use each game's own".

## Using the pickers in the piece builder

`src/components/looks/LookPicker.tsx` has two components. They save nothing and
upload nothing. They only report the choice.

```tsx
<LookPicker value={def.look} onChange={(look) => setDef({ ...def, look })} />

<LookPickerDialog
  open={open}
  onOpenChange={setOpen}
  value={def.look}
  onChange={(look) => { setDef({ ...def, look }); setOpen(false); }}
  onReset={() => { setDef({ ...def, look: undefined }); setOpen(false); }}
/>
```

- Save the choice as `def.look`. `savePiece` and `updatePiece` store `def` as
  JSON, so this needs no new column.
- `def.look` wins over `def.imageUrl`. **Clear `look` when someone uploads a
  picture**, or the upload will not show.
- For one uploaded picture, `imageUrl` still works. For one picture per side,
  save `{ from: "upload", white, black }`.
- `uploadArt` saves a piece's pictures. Send a second file as `black` and it sets
  `imageUrl` to the White one and `look` to both. Each is checked by itself.
  Until the Black one is approved, others see the stand-in for Black, never the
  White picture. Give a Black one a light edge first (`lightEdge`).
- The Wizard's drawings live in `src/lib/drawing.server.ts`: new ones, a change in the
  player's words, the matching Black one, and a game's cover. A new style is one line in
  `drawing-looks.ts` and one in `STYLE`. Library is the gallery's own style: a turned chess base, and the Emerald set's colors for White and Black. Covers have styles of their own (`COVER_STYLES`, `COVER_STYLE`)
  and a sample of each in `src/assets/covers/`. A cover gets `coverPieces()`: approved pictures only.
  What the player says goes along word for word, and can change the light, the colors, the view and how
  a cover is drawn.
- In the game maker he draws a piece's look for that one game too (`PieceSheet`, `useLookDrawings`). It stays in
  the design on the device, with its Black one, until the game goes to someone else (`own-pictures.ts`).
- Each paid picture can be drawn once more for free ("Not what I meant"), three a day for each player:
  `REDRAWS` in `shards.ts`, `freeDrawing` in `chest.functions.ts`, `20261230040000_free_redraw.sql`.
- Keep setting `glyph`. It is the fallback, and older screens use it.
- To preview a piece: `<PieceById id={def.id} color="w" def={def} />` from
  `src/components/chess/PieceGlyph.tsx`.
- Pictures must come from the game's own `/api/public/` address. While someone
  is still editing, `blob:` and `data:` PNG, WebP or JPEG also work.
  `isOwnPicture` in `resolve.ts` is the one place that decides this.

## The look screens

- `LooksPanel` holds every choice: who sees it, the set, the board, and one
  piece's look. Pass `maker` only where the player can edit the game. It turns
  on "Just me" or "Everyone who plays my game".
- `BoardBeside` keeps a board in view while settings change. On an upright phone
  it sticks to the top at 38% of the screen's height. On a computer, or a phone
  on its side, it sits on the left. Use it for any settings that change a board.
  Nothing between it and the scrolling parent may clip it.
- `LookSheet` is the full-screen version for a player, with a Done button. Pass
  the game's own board, or leave it out to show a sample game.

The first-time intro is `src/components/intro/Intro.tsx`. It shows once on a
device and counts as the account's welcome too. The Help page shows the same
three steps.

## Showing a variant somewhere new

Wrap it, so the maker's look applies:

```tsx
<VariantLooks art={design.art}>
  <Board ... />
</VariantLooks>
```

Add `asMade` to show the maker's choice even when the player has a favorite.

## Adding art

No code is needed. Pack the full-size PNGs (needs Python and Pillow), then
commit the small pictures.

```sh
python3 scripts/pack-art.py set   <folder> src/assets/sets/<id>
python3 scripts/pack-art.py looks <folder> src/assets/looks/<group>
python3 scripts/pack-art.py board <folder> src/assets/boards
```

| What | Source files | Packed size |
|---|---|---|
| Set | `N_knight_white.png`, `N_knight_black.png` | 192 x 192 |
| Juggernaut | twice as wide as tall | 384 x 192 |
| Gallery look | `fox_white.png` and `fox_black.png`, or one `fox.png` | 192 x 192 |
| Board | `slate_light.png`, `slate_dark.png` | 128 x 128 |

The letters before the first `_` in a set's file name are the piece id in
`src/game/pieces.ts`. A picture with no side (`Y_prism.png`) is used for both.
A gallery folder becomes a group in the picker. "medieval-war" reads as
"Medieval war". The gallery is drawn in marble. A folder named
`animals@emerald` holds the same names drawn to match the Emerald set, and is
used by itself whenever that set is showing.

A new set also needs a `set.json` beside its pictures:

```json
{
  "id": "prism",
  "name": "Prism",
  "author": "Prism Chess",
  "order": 2,
  "board": "prism",
  "finish": {
    "white": { "line": "...", "rim": "...", "fill": "..." },
    "black": { "line": "...", "rim": "...", "fill": "..." }
  }
}
```

Copy the one in `src/assets/sets/prism` and change the colors.

A set can also be made from art that is already there, with no new pictures.
`"extends": "marble"` fills in every piece the set has no picture for, and
`"wears": { "K": "animals/lion" }` puts a gallery look on a piece. See
`src/assets/sets/animals`.

After packing a set or a group of looks, give its black pieces a light edge in
the color of their outline, or they fade into dark squares on a phone:

```sh
python3 scripts/light-edge.py "#c9d1dd" src/assets/looks/<group>
```

Emerald, Glass and Crystal were drawn with a wide outline and don't need it.

`scripts/tint-set.py` recolors the marble set into a new one. Boxwood, Gold,
Jade, Sapphire and Rose gold were made that way.

See-through pieces let the board show, which can make White look like Black on
a dark square. Glass is packed with a tint of 60 behind each piece:

```sh
python3 scripts/pack-art.py set <folder> src/assets/sets/glass 60
```

## Sets made by players, later

A set is already plain data: id, name, author and looks by piece. A table of
player sets could hold the same shape and be added to `SETS` once loaded.
Making and publishing sets is not built.

## Tests

`bun test tests` covers the lookup order, the fallbacks and older data.

## Styles for the Wizard's drawings

The styles are in `src/lib/drawing-looks.ts`, their words in `drawing.server.ts`, and a sample of each in
`src/assets/wizard/styles`. A player can also use their own words, or save the style of a drawing
(`drawing_styles`). A saved style keeps that drawing and sends it along each time, so only sealed drawings of his can be one.
