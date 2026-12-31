# THE LOOK (the rule for all Prism Chess art)

Devan, Dec 24: hints of a rainbow seen through opaque or frosty glass. Pastel and hazy, never crisp bands and never full-color stripes.

- **Color:** pastel tints that melt into each other, milky, as if through frosted glass. They are the game's own background colors (`prism-aura-bg` in `src/styles.css`): coral, amber, mint, periwinkle, pink.
- **Everything else is strong:** black stone, dark board, silver letters, white marble, deep green.
- **Size:** art is judged on a phone. A piece must read at 39 px and 48 px wide, on light and dark squares, for both sides.
- **Menus:** dark frosted panels with a faint tint at the edges, silver icons.

## Loading screen, final files: `loading-screen-final/`
| File | Use |
|---|---|
| loading_tall.webp / loading_wide.webp | full-screen picture, no letters. Tall is 1080 x 2160, wide is 1920 x 1080. Fill the screen and keep the middle (cover, centered) |
| title_stacked.webp | on top of tall: 80% of the width, center at 12% from the top |
| title_one-line.webp | on top of wide: 56% of the width, center at 10.5% from the top |
| loading_bar_track.png + loading_bar_fill.png | same size, one on the other. Clip the fill to the percent done. Tall: 70% wide, top edge at 92.5%. Wide: 36% wide, top edge at 93.8% |
| header_logo.webp | the page header, 640 px wide, for 160 to 320 px |
| app_icon_*.png, logo_mark.png | app icon in four sizes (knight), and the same with round corners |
| app_icon_wizard_option_*.png | the wizard icon, waiting for Devan's yes |

Earlier versions, the one with a light line included, are in `older-versions/`.

# Prism Chess art: where each file goes

Style of Set 1 "Emerald": flat 2D, ivory or near-black fill, thick outline, gold and green accents. White pieces have a dark green outline. Black pieces have gold lines with green accents.

## The sets (all have the same 43 file names, so a game can swap one folder for another)
| Folder | Look | Notes |
|---|---|---|
| set-1-emerald | ivory and black with gold and green | version 1, best for the everyday look |
| set-2-prism | light, see-through rainbow | the soft version |
| set-3-crystal | cold cut crystal | |
| set-4-glass | clear glass | second pass |
| set-5-deep-prism | steel and black, sharp deep rainbow only at the edges | **the pick for the dark look** |
| set-6-stone-and-steel | cut stone, matches the dark title | second pick for the dark look |

`Y_prism.png` is the same for both sides. The `stone` board squares go with sets 5 and 6.

## Pieces
- File name = the piece's letter in `src/game/pieces.ts`, its name, then `white` or `black`. Example: `N_knight_white.png`.
- 512 x 512 see-through PNG each. The Juggernaut is 1024 x 512, because it covers two squares.
- Pieces stand on the bottom of their square. Draw them at about 94% of the square.

## Board squares
- `slate` is closest to today's board colors. 256 x 256 each, one light and one dark per theme.

## Code changes the art needs (not made)
1. `src/components/chess/PieceGlyph.tsx`: show the picture for `piece.id` + `piece.color` instead of the text symbol, and skip the black/white silhouette `filter` for these pictures. That filter would paint them solid.
2. `src/components/chess/JuggernautGlyph.tsx`: use the white and black pictures and drop `invert(1)`. Keep the turning, or keep it upright, since this art reads best upright.
3. `src/components/chess/Board.tsx`: swap the two flat colors for the light and dark square pictures.
4. Places that draw symbols on their own: home page cards in `src/routes/index.tsx`, the promotion dialog, the graveyard and the piece palette.
5. The undead look: keep the green glow behind the picture.

## Movement the code can do with still pictures (no drawn frames)
All play once, on an event. Nothing loops while a player is thinking.

| Move | How it goes | Time | Add this effect |
|---|---|---|---|
| Slide | straight to the square, slow start and stop (ease-in-out) | 180 ms | none |
| Hop | arc 35% of a square high, squash to 92% on landing | 260 ms | small puff on landing |
| Jump | arc 90% of a square high, grow to 110% at the top | 360 ms | puff on landing |
| Gallop | two hops along the path, 20% high, tilt 6 degrees forward | 360 ms | small puff at each landing |
| Heavy stomp | lift 15%, drop fast (ease-in), board shakes 2 px twice | 320 ms | stone chips |
| Fly | rise 60%, travel, settle (ease-out), shadow under it shrinks | 420 ms | none |
| Vanish and reappear | shrink to 0 while turning 90 degrees, then the reverse on the new square | 2 x 180 ms | magic sparkle at both squares |
| Captured | shake 3 px three times, then fade and shrink to 80% | 300 ms | star hit |
| Shot | the projectile flies in a line, turned to its direction; boulders follow an arc | 90 ms a square | matching hit effect on landing |

Players who set their phone to reduce motion should get the plain slide or no movement.
