# Sounds the game is ready for

Save each one under this exact name (mp3 or wav) in a folder. `scripts/pack-sfx.sh <folder>` on the branch `game-sounds` trims, evens out and shrinks them, and the game picks them up by name. Any file that is missing falls back to a soft tone, so they can come in any order.

Rules: short, natural, quiet, no music notes. The loud moment comes in the first 50 ms, because the game starts the file when the picture lands. No long silence at either end. Mono is fine.

| Name | What it is | Length |
|---|---|---|
| move | Marble piece set down softly on stone | 0.15 to 0.3 s |
| capture | Marble knocking marble, then settling | 0.3 to 0.5 s |
| check | One low, soft bell or glass tap | up to 0.6 s |
| checkmate | A king tipping over on stone, with a quiet ring | up to 1.5 s |
| launch-arrow | Bowstring and a short whoosh | 0.3 to 0.5 s |
| launch-boulder | Trebuchet arm swinging and letting go. The creak starts at once: the stone leaves 0.16 s after the move | 0.5 to 0.8 s |
| launch-cannon | A muffled cannon | 0.4 to 0.7 s |
| launch-fireball | Fire whoosh | 0.4 s |
| launch-ice | Icy whoosh with a faint crackle | 0.3 s |
| launch-magic | Airy glass shimmer | 0.3 to 0.5 s |
| launch-dagger | Thin blade whoosh | 0.25 s |
| hit-arrow | Arrow thudding into wood | 0.25 to 0.4 s |
| hit-stone | Heavy stone landing, some rubble | 0.6 to 0.9 s |
| hit-fire | Short burst of flame | 0.5 s |
| hit-magic | Crystal chime breaking softly | 0.5 s |
| hit-blade | Blade sticking into wood | 0.25 s |
| explosion | Deep, soft boom with falling bits | 0.9 s |
| lightning | Sharp crack, then a short rumble | 0.6 to 0.9 s |
| chomp | One bite, teeth closing | 0.3 to 0.4 s |
| shark | Water surging up at once, bite at about 0.3 s, splash | 0.9 to 1.1 s |
| fire-breath | Dragon breath, a rushing flame that fades | 0.8 s |
| magic-burst | Soft bloom of glass and air | 0.7 s |
| sparkle | A few tiny glass ticks | 0.5 s |
| portal | Low whirl opening and closing | 0.8 s |
| raise | Low breath rising, a little stone scrape | 0.9 s |
| charge | Heavy running steps, getting nearer | 0.5 to 0.7 s |

Music, if there is any: calm loops as mp3 in `src/assets/music/`, any name. The music switch shows up in the game once one file is there, and it starts switched off.
