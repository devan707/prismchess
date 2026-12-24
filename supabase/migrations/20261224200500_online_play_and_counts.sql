-- 1.2: rematch events and counters.

-- Rematch offers and answers are stored as match events.
ALTER TABLE public.match_events DROP CONSTRAINT IF EXISTS match_events_kind_check;
ALTER TABLE public.match_events ADD CONSTRAINT match_events_kind_check CHECK (kind = ANY (ARRAY[
  'draw_offer','draw_decline','draw_accept',
  'takeback_request','takeback_decline','takeback_accept',
  'rematch_offer','rematch_accept','rematch_decline',
  'resign','chat','system'
]));

-- Like, comment and reply counters live on rows that belong to someone else,
-- so the counting triggers run with the owner's rights.
ALTER FUNCTION public.bump_game_like_count() SECURITY DEFINER;
ALTER FUNCTION public.bump_game_comment_count() SECURITY DEFINER;
ALTER FUNCTION public.bump_piece_like_count() SECURITY DEFINER;
ALTER FUNCTION public.bump_like_count() SECURITY DEFINER;
ALTER FUNCTION public.bump_topic_on_reply() SECURITY DEFINER;
ALTER FUNCTION public.bump_dm_thread() SECURITY DEFINER;

-- Bring the stored counts back in line with the real ones.
UPDATE public.published_games g SET
  like_count = (SELECT count(*) FROM public.game_likes l WHERE l.game_id = g.id),
  comment_count = (SELECT count(*) FROM public.game_comments c WHERE c.game_id = g.id)
WHERE g.like_count <> (SELECT count(*) FROM public.game_likes l WHERE l.game_id = g.id)
   OR g.comment_count <> (SELECT count(*) FROM public.game_comments c WHERE c.game_id = g.id);
UPDATE public.custom_pieces p SET like_count = (SELECT count(*) FROM public.piece_likes l WHERE l.piece_id = p.id)
WHERE p.like_count <> (SELECT count(*) FROM public.piece_likes l WHERE l.piece_id = p.id);
UPDATE public.forum_topics t SET
  reply_count = (SELECT count(*) FROM public.forum_replies r WHERE r.topic_id = t.id),
  like_count = (SELECT count(*) FROM public.forum_likes l WHERE l.target_type = 'topic' AND l.target_id = t.id)
WHERE t.reply_count <> (SELECT count(*) FROM public.forum_replies r WHERE r.topic_id = t.id)
   OR t.like_count <> (SELECT count(*) FROM public.forum_likes l WHERE l.target_type = 'topic' AND l.target_id = t.id);
UPDATE public.forum_replies r SET like_count = (SELECT count(*) FROM public.forum_likes l WHERE l.target_type = 'reply' AND l.target_id = r.id)
WHERE r.like_count <> (SELECT count(*) FROM public.forum_likes l WHERE l.target_type = 'reply' AND l.target_id = r.id);

-- Invite codes go in a web address, so use characters that are safe there.
ALTER TABLE public.matches ALTER COLUMN share_token SET DEFAULT encode(gen_random_bytes(12), 'hex');

-- Daily counts for the AI helpers (game review, descriptions, tutorials), so a
-- busy day can't use up the month's credits. Only the server reads or writes it.
CREATE TABLE IF NOT EXISTS public.ai_daily_use (
  day date NOT NULL DEFAULT current_date,
  who text NOT NULL,
  calls integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who)
);
ALTER TABLE public.ai_daily_use ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_daily_use FROM anon, authenticated;
GRANT ALL ON public.ai_daily_use TO service_role;

CREATE OR REPLACE FUNCTION public.claim_ai_call(_who text, _limit integer, _total integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE mine integer; everyone integer;
BEGIN
  DELETE FROM public.ai_daily_use WHERE day < current_date - 7;
  INSERT INTO public.ai_daily_use AS u (day, who, calls) VALUES (current_date, _who, 1)
    ON CONFLICT (day, who) DO UPDATE SET calls = u.calls + 1 RETURNING calls INTO mine;
  INSERT INTO public.ai_daily_use AS u (day, who, calls) VALUES (current_date, 'everyone', CASE WHEN mine <= _limit THEN 1 ELSE 0 END)
    ON CONFLICT (day, who) DO UPDATE SET calls = u.calls + EXCLUDED.calls RETURNING calls INTO everyone;
  RETURN mine <= _limit AND everyone <= _total;
END $$;
REVOKE ALL ON FUNCTION public.claim_ai_call(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_call(text, integer, integer) TO service_role;
