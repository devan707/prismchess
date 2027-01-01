-- A draft: it reaches players and the forum only when an admin publishes it under Updates.
INSERT INTO public.announcements (title, body, kind, pinned, active, to_forum, cta_label, cta_href)
SELECT 'New year, new look',
$$Home is now a feed you can play. Scroll through games, pieces and posts from the community, and when a board opens, try a move right there.

- **Try before you play.** Stop on a game and its cover turns into a real board.
- **Find what you like.** All, New, Popular, Signature, Pieces and Forum are at the top of the feed, with a search.
- **It keeps going.** New and popular creations come first, then older ones you may have missed.
- **Games from elsewhere too.** Made a chess game on another site? Show it in Showcase. We feature ones we like in the feed.

The Forum has its own tab now, and everything else is in the menu at the top left. Tell us what you think.$$,
'update', false, false, true, 'See the feed', '/'
WHERE NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = 'New year, new look');