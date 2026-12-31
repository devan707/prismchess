from PIL import Image
F='/mnt/project-files/ludo-prism-chess/loading-screen-final/'
i=Image.open(F+'title_one-line.png'); i=i.resize((640,round(i.height*640/i.width)),Image.LANCZOS); i.save(F+'header_logo.png',optimize=True); i.save(F+'header_logo.webp',quality=92); print(i.size)
p='/mnt/project-files/ludo-prism-chess/README.md'; s=open(p).read()
new='''# THE LOOK (the rule for all Prism Chess art)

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
| app_icon_*.png, logo_mark.png | app icon in four sizes, and the same with round corners |

'''
if s.startswith('# THE LOOK'): s=s[s.index('# Prism Chess art'):]
i=s.index('## Dark look'); j=s.index('## Pieces',i); s=s[:i]+s[j:]
open(p,'w').write(new+s)
