# New sound effects for Dark Prism (Dec 29, 2026)

Devan, 4:13 PM: "We may need better sound effects as well in some places." LIVE since Dec 29, 2026, 4:43 PM, on Devan's yes: main 07c0cd4b, music and sounds together. Way back: git revert -m 1 07c0cd4b, push, publish. Not heard on the live site or tried on a real phone. Twelve of the thirteen are in use: Devan likes the old sound for picking up a key better (4:30 PM), so `key` stays out, on the Castle's test page too. `gate` comes with The Castle.

- `new/`: 13 sounds, made by `source/build.py` out of public domain (CC0) recordings:
  Kenney RPG Audio and Impact Sounds (kenney.nl), OpenGameArt sounds mirrored in github.com/zuujis-cc0/opengameart-sound-effect-*, and the Versilian VCSL frame drum. build.py names every file it uses.
- `page/index.html`: the page with Now and New for each. The volumes in it are the ones to use in the game.
- What each replaces in the live game: sword-hit and arrow-hit and bones-fall for `capture`; shield-block for `move` + `capture` ("blocked"); hound-bite for the `capture` after a leap (the snarl stays); bones-rise for `raise` in marched(); chain for `explosion` + `sparkle` ("pull"); key and gear for `sparkle` when something is picked up; torch-lit for `fire-breath` at a torch, a pass or a plant; fire for `fire-breath` on brush, grass and planks; spotted is new (a guard notices somebody, The Escape). Dungeon Raid shares sword-hit, arrow-hit, bones-rise.
- gate, key and shield-block are already on The Castle's private test page. There an arrow on the shield is heard once ever ("arrow" in the saved `heard` list), after that the shield's arc only flashes (glint() in game.js). It used to ring again after every restart, and gates used the same ringing sound.
- Checked: loudness, no clipping, no pure tone that rings (source/tone.py). NOT checked: by ear, on a real phone.
