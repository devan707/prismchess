# Dungeon Raid cover
`pip install bpy pillow scipy`, copy this folder somewhere writable, then:
- `. ./env.sh; ./run.sh small.png 60 24` (about 35 seconds), `./run.sh big.png 200 56` (about 15 minutes).
- `python3 finish.py big.png outdir` adds glow and grading: `clean.png` (the app's 1200 x 630 shape, no letters) and `title.png` (16:10 with the letters).
- `python3 small.py clean.png` shows it at 360, 180 and square sizes, with and without the app's dark fade.
- `title/letters.py` draws DUNGEON RAID in the carved steel of the Prism Chess title.
- env.sh holds the camera, light and piece positions. Pieces: armor_white + a shield made in scene.py, wizard_white, lich_black.
- Archer: our own figure. `python3 archer/sculpt.py archer/a.npz .007` builds it, `archer/board.py` draws the board pictures (needs scikit-image).
