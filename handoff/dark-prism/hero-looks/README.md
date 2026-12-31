# The hero's looks: where he wears what (Dec 28, 2:35 PM, checked against live main a012c5d6)
Picture of all of it: where-he-wears-what.png. Nothing has been drawn or painted; Devan is deciding (call, Dec 28).
File names are the game's, in src/quests/frame/img.
## Torn shirt, one shoulder plate (13)
The Escape: open-2-capture, open-3-cell, open-4-loose-bar (his arm only), face-captive, face-sword (gets his sword), tale-escape-princess-freed, tale-escape-end-1, tale-escape-end-2-hound.
The Road: tale-road-start, tale-road-end. Campfire: tale-campfire-3-fire, -6-embers, -7-mountain (from behind, shield on his back, no helmet).
## Full plate (7)
Beginning, right either way: tale-begin-3-courtyard (no helmet), tale-begin-3c-warrior (helmet under his arm).
The Gate: tale-gate-start, tale-gate-gets-up, tale-gate-end. Dungeon Raid: tale-raid-start, tale-raid-end. All five with helmet and plume.
## Either way
tale-castle-to-be-continued: tiny, from behind, no helmet, shield, torn hem. Looks more like the shirt than the plate, nobody will see it at phone size.
Not used in the live code: face-armed.
## Board and small pictures, all with the helmet, in every level
war (before he has his sword in The Escape), war-sword, their big versions, uwar (raised by the Necromancer), who-warrior (dialogue face; right in the practice yard).
Covers: the-escape, the-road, the-gate use the piece; dungeon-raid is the 3D scene, helmet from behind. Title pictures: big-cells (Escape), big-road, big-gate.
The Castle's private page uses war-sword.
## What each choice costs in pictures
| Choice | Paintings to repaint | Also |
|---|---|---|
| Armor of light, unarmored in levels 1 to 4 | 5 (Gate 3, Raid 2) | unarmored piece with and without sword, armor of light piece, faces, all 4 covers, 3 title pictures, new armor of light paintings |
| Own armor back in The Escape, with his sword | 9 (face-sword, freed, two endings, Road 2, campfire 3), 7 if only at its very end | unarmored piece for the cell, Escape cover and title picture |
| Own armor back after the campfire's mountain picture, before The Gate | 0 | one new painting of him finding it, unarmored piece with and without sword, face without helmet, covers and title pictures of The Escape and The Road |
## Settled Dec 28, 2:33 PM (Devan, call): ordinary armor just before The Gate, sword of light from the raid's chest, no armor of light
2:34 PM, Devan: the campfire IS the king's camp, and he finds the armor there before they leave. When they learn whose camp it is, is open.
## His piece without armor, DRAWN, Devan hasn't judged it, not in the repo, not live
pieces/: hero (before he has his sword), hero-sword, 132 like war / war-sword; big-hero, big-hero-sword, 440 like big-war / big-war-sword. For The Escape and The Road only. Made by source/hero.py (needs numpy, scipy, pillow); the comparison picture by source/show.py.
His sword stands where it does on today's piece, so the gold shield arc fits. No version for the Necromancer needed: there is none in these two levels.
WHITE VERSION too (2:40 PM, the main chat's ask): pieces/hero-white, hero-white-sword, and big-. Side by side: hero-color-or-white.png (source/show2.py). ASKED Devan: color or white; my pick is white. NOT decided.
## The king's camp, PAINTED Dec 28, 2:44 PM in Devan's Gemini app, Devan hasn't judged it, not in for-the-game, not live
camp-1-armor.webp (1080x1350, made from the screen at 784 wide) and .png. Comes after campfire-7-mountain, before gate-start (Devan, 2:39 PM: "they pass through the king's camp and he picks up armor"). camp-in-order.png shows it between the two. Line "Nobody came back for this." is Claude's, NOT approved.
## His piece, three ways: hero-three-ways.png (source/show3.py)
All white (hero-white), white with dark gray hair (hero-grayhair, the gray of the king's brother), in color (hero). My pick now: white with dark hair. Asked in the main chat, NOT decided.

## Dec 28, evening: face, covers, sword of light
DECIDED by Devan: the piece without armor is number two, white with dark gray hair (`pieces/hero-grayhair*`). The king's camp picture is approved and saved with the story pictures as campfire-8-camp; its two lines are approved too (cards.md, part 4, card 8).
APPROVED by Devan Dec 28, 8:44 PM ("Keep them"). LIVE since 9:05 PM, except the small face (waits for the talking box) and the sword of light (The Castle). See `face-covers-sword-old-and-new.png`.
- `face/who-warrior-torn.webp` (364x416, like the other small faces; from characters/full-size/warrior-sword.png): for The Escape, The Road and the campfire, until the king's camp. Today's who-warrior stays from The Gate on.
- `covers/the-escape.webp`, `the-road.webp` (1000x525) and `covers/big-cells.webp`, `big-road.webp` (760x760): the live pictures with only the hero changed. In The Escape he has no sword.
- `pieces/war-sword-of-light`, `big-war-sword-of-light` (132, 440): today's piece in armor, blade lit up in gold, for The Castle.
- `source/covers/`: how they were made (paths inside point to a working folder that is gone).
To use them later, each on Devan's own yes: the piece without armor only in The Escape and The Road (today every level shares `war`), the new small face there, the four pictures, the camp card.
