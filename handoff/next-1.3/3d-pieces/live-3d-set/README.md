# 3D king, queen and bishop, three looks
- today: the pieces up to Dec 25, 2026 (made with Ludo). set1: classic. set2: royal.
- In the game (Devan's pick, Dec 25): king and bishop from set2, queen from set1.
- Each piece has NAME.glb (close up), NAME_far.glb (on the board) and NAME_dark.jpg (Black's marble).
- To swap one in: copy its three files over the ones in src/assets/board3d. Same foot, place and height as before.
- Only the bishop's height differs: in src/board3d/attack.js, SET.bishop is height 1.58, flex y0 0.37, y1 1.2 for set1 and set2, and height 1.5, y0 0.36, y1 1.15 for today's.
- source: gen.py draws a piece in code, fin.py makes the files (needs numpy, scipy, scikit-image, xatlas, Pillow, and three, three-mesh-bvh, meshoptimizer for Node). build.sh king-2 builds one. shot.mjs, look.mjs and scenes.mjs draw true pictures of the board and of any scene without a browser.
- Later (1.3): players could choose between 3D sets. No picker is built.
