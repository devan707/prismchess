-- Test copy only: a game whose maker chose how captured pieces leave, and a piece with a pick of its own.
INSERT INTO public.published_games(author_id, slug, name, description, design) VALUES
 ('00000000-0000-4000-8000-000000000001','burning-board-t3st1','Burning Board','Captured pieces burn up. The Hopper makes them dissolve.',
 '{"rows":8,"cols":8,"reserves":{"w":{},"b":{}},"art":{"capture":"burn"},
   "customPieces":[{"id":"u:hopper","name":"Hopper","emoji":true,"glyph":"🐸","fx":{"exit":"dissolve"},"movement":{"leaps":[{"dc":0,"dr":2},{"dc":0,"dr":-2},{"dc":2,"dr":0},{"dc":-2,"dr":0}]}}],
   "placements":[{"color":"w","pieceId":"K","r":0,"c":4},{"color":"b","pieceId":"K","r":7,"c":4},
    {"color":"w","pieceId":"u:hopper","r":1,"c":0},{"color":"b","pieceId":"P","r":3,"c":0},
    {"color":"b","pieceId":"R","r":7,"c":7},{"color":"w","pieceId":"P","r":1,"c":7},
    {"color":"w","pieceId":"R","r":0,"c":1},{"color":"b","pieceId":"P","r":6,"c":1},{"color":"b","pieceId":"N","r":7,"c":2},{"color":"w","pieceId":"P","r":1,"c":3}]}');
