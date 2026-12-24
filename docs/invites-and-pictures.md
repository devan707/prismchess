# Invites, sharing and players' pictures

## Playing from a link

- A link works for 7 days and for one friend. The friend taps Play now and plays as a guest, using Supabase anonymous sign-in.
- Guests get their own game and nothing else. The database refuses their chat, comments, uploads, public pieces and lobby games.
- If anonymous sign-in is off, the page sends the friend to sign-up instead.

## Share pictures

- `/api/public/share-img/<v|g|p|m>/<id>.png` draws the real board or piece in the maker's set and board.
- The drawings are baked into `src/lib/share-glyphs.server.ts`, because the server can't read font or webp files. Run `scripts/bake-share-glyphs.py` again after adding sets, boards or gallery looks. The top of the script says how.

## Players' pictures

- Pieces, game covers and profile pictures all go through `uploadArt` in `src/lib/art.functions.ts`.
- Cropping and background removal run on the player's device. The server checks the size and type and strips hidden photo details.
- A new picture shows to its owner at once and to everyone else after approval at `/admin/art`. Until then others see a pawn on the board, and no cover or profile picture.
- A picture sets `imageUrl` on the piece and clears `look`. Only addresses under `/api/public/piece-img/` are accepted, here and in the database.
- An art generator would be a third choice beside "Pick from the library" and "Upload your own" in `PieceBuilderForm.tsx`, and should use `uploadArt` too.

## Going live

1. Run `20261224233000_guests_invites_and_art_review.sql` after the other 1.2 migrations, right after the new version is published. The old version's invite links stop working once it has run.
2. Turn on anonymous sign-ins in the Lovable Cloud sign-in settings.
3. Add guests, uploaded pictures and the `art_pass` cookie to the Privacy page.
