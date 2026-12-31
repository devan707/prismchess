# Board shape pictures
- `hexagon.py`, `layers.py`, `round.py`, `sphere.py`: one scene each. `lib.py`: pieces, crystal, marble, camera. `boards.py`: cells, frames, light, room, dots.
- Needs `pip install bpy pillow` (Blender as a Python package). No graphics card needed.
- Quick look, about 20 seconds: `python3 sphere.py out.png 40 24`. Full quality, several minutes: `python3 sphere.py out.png 100 64`. The numbers are size in percent and samples.
- `CHECK=1 python3 sphere.py x` lists pieces that touch each other or the frame instead of drawing.
- To move a piece, change its cell in `W_` (White) or `B_` (Black). To turn the camera, set `AZ` (hexagon, layers, round) or `EL` and `TILT` (sphere).
- `cube.py`: the glass cube, four 5 by 5 glass boards straight above each other (Devan's idea, Dec 25; replaces `layers.py` as the layered board). `ACTIVE` picks the lit board, `EL`, `AZ` and `LENS` the camera, `D` and `ways` the dragon's example lines.
- `grid.py`: the cube grid, 4 by 4 by 4 small glass cubes with the pieces inside them, like a Rubik's cube you can see into (Devan, Dec 26; replaces `cube.py`). `N` sets how many cubes along each side, though the pieces are placed for 4.
- `checker.py`: `grid.py` with the checkerboard clear on every side (Devan, Dec 26): each small cube is the opposite color of every cube it touches, so any slice in any direction is a checkerboard. Use this one.
- `turn.py`: the checkered cube turning, for the clip: `FR=192 python3 turn.py FRAMES 45 5 0 192` (one spin, one tumble, 20 frames a second), then ffmpeg joins the frames.
