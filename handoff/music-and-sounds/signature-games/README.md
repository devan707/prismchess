# Music for each signature game
Devan, Dec 25, 8:34 PM: "each of our signatures games should have music that matches the theme". Three samples first (his "Yes please", 8:35 PM), then "Write the other five" (9:00 PM). All eight are written. Devan tried them on the test copy: "All good, put it live" (9:49 PM). **LIVE since Dec 25, about 9:55 PM**: see "In the game".

- samples/: all eight, `<name>-1` (mp3, 80 kbps, about 2 MB, 3:08 to 3:27 each). Give a changed version a new number, so no phone plays an old saved copy.
- page/: the private listening page, with today's piano to compare.
- tools/: the scores and the orchestra. Run `python3 tune.py` once, then the piece's own script (castle, christmas, mirrors, menagerie, grand, knights, mini, king) from one folder with an `out/` folder in it (numpy, scipy, ffmpeg; about a minute each). Clone the two sample libraries first; their paths are at the top of tune.py.

## The pieces (all written for this, no tune taken from anywhere)
- **Castle Siege, "At the gates":** D minor, 62 to 66 a minute. Far drums, one horn, then horns, trombones and ticking bows; the drums stop for a cello lament inside the walls; full camp; a bell and a muted horn at night; they march off.
- **The Knight Before Christmas, "Something under the snow":** G major, in three. Music box, sleigh bells, harp; Krampus's waltz for clarinet, bassoon and plucked strings; then the same tune, note for note, over creeping dark chords; strings at the end, and the box runs down.
- **House of Mirrors, "Both sides of the glass":** hand chimes and vibraphone. Every phrase is answered from the other side with its notes in reverse order, over the real sound turned round. In the middle the tune is turned upside down round A, which moves it from A major to F major.
- **Menagerie, "The forest at night":** C minor, five beats, harp and low flute, small creatures around it (beasts.py).
- **Grand Menagerie, "The whole forest wakes":** the same tune in F minor for the full orchestra.
- **Battle of the Knights:** G minor, a gallop; clarinet on the left and oboe on the right trade the tune, horn between.
- **Mini Chess, "Small rooms":** F major, plucked strings.
- **Pawns & King, "Eight steps and a voice":** A flat, one clarinet over stepping harp.

## Measured (check.py, clash.py, pitch.py, look.py)
- Loudness -23.5 LUFS, like today's piano and harp (-23.4). Loudest peak about -10 dB, nothing clipped. Each starts and ends in silence, so the loop has no jump.
- The other five: same loudness, range 3.2 to 7.5 LU, peaks -8 to -12 dB, silent start and end. dry.py adds up each phrase's beats, hits.py measures drum hits on a phone speaker.
- Loudness range of the first three 6.8, 4.6 and 7.2 LU; today's tracks 5.2 and 5.4. Castle and Mirrors move a little more between soft and loud.
- Tune in tune with the written notes: nine in ten within 12, 8 and 2 hundredths of a half step.
- On a phone speaker (300 to 9000 Hz) the tune stays on top; drum hits come about 4 dB under the rest at that moment, sleigh bells about 8.
- Not checked: how it sounds to a person, a real phone, how it feels after an hour.

## Recordings used
Both are by Versilian Studios (Sam Gossner, with Simon Dalzell and others), released as CC0 1.0 (public domain: any use, commercial too, no credit needed; the older library asks kindly for credit).
- VSCO 2 Community Edition, https://github.com/sgossner/VSCO-2-CE : horn, muted horn, trombone, tuba, violins, violas, cellos, double bass, clarinet, bassoon, flute, large drum.
- Versilian Community Sample Library, https://github.com/sgossner/VCSL : harp, hand chimes, vibraphone, wine glasses, glockenspiel, tubular bells, sleigh bells, triangle, wind chimes, gong, cymbal, bass drum, toms, frame drum.
- Also in the other five, from the same two: oboe, short flute, marimba, slit drum, kalimba, bowed vibraphone, timpani, clash cymbals, snare, plucked strings.
- The music box and the hall are made in code.

## In the game (LIVE: main 613a26b)
- Going back: `git revert -m 1 613a26b`, push, publish. No database part.
- Branch signature-music 1ed3cd1, from main fad9888. 404 tests, no database change, no new package. Files: src/assets/music/signature/, src/audio/signature.ts (name and board size decide), music.ts, player.ts (`use`), one line each in play.tsx and multiplayer.$matchId.tsx.
- Only the track being played is downloaded (about 2 MB, once a game). Classic Chess, Quests and players' own games keep what they have. In that first release music started off; see the next line.
- **Starts by itself, LIVE since Dec 25, 10:17 PM** (Devan, 9:57 PM: "Yes, put it live"): main f6e9559, going back `git revert -m 1 f6e9559`. After the first move it fades in over a few seconds; the sound icon turns it off in one tap and that sticks; a stored music or sound off is kept; Classic Chess stays quiet. Files: src/audio/music.ts, src/audio/prefs.ts (`musicByItself` counts who brings music, `musicChosen`), one line each in play.tsx and multiplayer.$matchId.tsx. Settings saved by the version live before Dec 25, 2:19 AM may hold an off nobody chose; it can't be told apart, so it stays off.
- Test copy: (a private test copy) (branch signature-music-copy, never merge; own free Render service, by hand, delete it once live). /try switches the music on.
- Later: makers pick from these tracks for their own games (1.3 item 15).
