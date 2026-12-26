-- Players can put pictures in a forum post. They go through the same check as piece art, and
-- forum_topics.pictures (there since the Updates section) holds the ones that passed. Players
-- still can't write that column themselves: only the game's server does.
ALTER TABLE public.art_uploads DROP CONSTRAINT IF EXISTS art_uploads_kind_check;
ALTER TABLE public.art_uploads ADD CONSTRAINT art_uploads_kind_check
  CHECK (kind IN ('piece','cover','avatar','board','look','post'));
