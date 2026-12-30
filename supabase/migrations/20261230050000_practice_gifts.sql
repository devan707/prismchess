-- A practice gift, made with a test card, never shows to players: its shards stay out of the community chest, and it
-- brings no Light keeper badge. The one who tries it still sees their own chest fill, and a refund empties it again.
-- Can run twice. Needs 20261230021000_giving_slider.sql, and replaces its keep_light, take_gift and settle_gift.
-- Run it only when no practice gift is left that wasn't refunded: those from before put shards in the community chest,
-- and this one wouldn't take them out.
CREATE OR REPLACE FUNCTION public.keep_light(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.gifts g WHERE g.user_id = _user AND g.live AND g.returned < g.cents)
    OR COALESCE((SELECT c.put_back FROM public.chests c WHERE c.user_id = _user), 0) >= 500 THEN
    INSERT INTO public.player_badges (user_id, badge) VALUES (_user, 'light-keeper') ON CONFLICT DO NOTHING;
  ELSE DELETE FROM public.player_badges WHERE user_id = _user AND badge = 'light-keeper'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.take_gift(_id uuid, _user uuid, _payment text, _charge text, _weekly text, _starts boolean, _cents integer, _live boolean, _show boolean, _keep integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  who uuid := (SELECT u.id FROM auth.users u WHERE u.id = _user);
  gift uuid := _id;
  holds integer;
  mine integer;
  everybodys integer;
BEGIN
  IF _keep IS NULL OR _keep NOT IN (20, 50, 80) THEN RAISE EXCEPTION 'no such split'; END IF;
  -- One gift of a player at a time, so that two at once both count toward the size of the chest.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('gift:' || COALESCE(_user::text, '')));
  IF EXISTS (SELECT 1 FROM public.gifts WHERE payment = _payment OR charge = _charge) THEN RETURN false; END IF;
  -- Every later week of a weekly gift carries the number of its first.
  IF EXISTS (SELECT 1 FROM public.gifts WHERE id = _id) THEN gift := gen_random_uuid(); END IF;
  holds := public.chest_size(public.given_by(who) + _cents);
  mine := public.gift_shards(_cents) * _keep / 100;
  everybodys := public.gift_shards(_cents) - mine;
  INSERT INTO public.gifts (id, user_id, payment, charge, weekly, starts, cents, live, show_name, shards, bonus)
    VALUES (gift, who, _payment, _charge, _weekly, _starts, _cents, _live, _show, everybodys, mine)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  -- Always a player's own chest first and then the one for everybody, so two of these can't wait for each other.
  IF who IS NOT NULL THEN PERFORM public.open_chest(who); END IF;
  IF _live THEN PERFORM public.move_given_shards(everybodys); END IF;
  IF who IS NULL THEN RETURN true; END IF;

  -- Full right away, and that doesn't come out of the community chest.
  UPDATE public.chests SET size = holds, daily = GREATEST(daily, holds), owed = 0, extra = extra + mine WHERE user_id = who;
  INSERT INTO public.shard_packs (user_id, what, shards) VALUES (who, 'gift:' || gift, mine) ON CONFLICT DO NOTHING;
  IF _live THEN INSERT INTO public.giving_weeks (user_id) VALUES (who) ON CONFLICT DO NOTHING; END IF;
  PERFORM public.keep_light(who);
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.settle_gift(_charge text, _back bigint, _all bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  g public.gifts;
  now_back integer;
  s integer; -- shards that should be gone from the community chest, and from their own
  b integer;
  took integer;
  more integer;
  passed_on integer;
  total bigint;
BEGIN
  SELECT * INTO g FROM public.gifts WHERE charge = _charge FOR UPDATE;
  IF NOT FOUND OR _all <= 0 THEN RETURN false; END IF;
  now_back := LEAST(round(g.cents::numeric * GREATEST(_back, 0) / _all), g.cents);
  IF now_back = g.returned THEN RETURN true; END IF;
  s := round(g.shards::numeric * now_back / g.cents) - round(g.shards::numeric * g.returned / g.cents);
  b := round(g.bonus::numeric * now_back / g.cents) - round(g.bonus::numeric * g.returned / g.cents);
  UPDATE public.gifts SET returned = now_back WHERE id = g.id;
  PERFORM 1 FROM public.chests WHERE user_id = g.user_id FOR UPDATE;

  IF s > 0 THEN
    took := CASE WHEN g.live THEN public.move_given_shards(-s) ELSE 0 END;
    more := 0; passed_on := 0;
    IF g.user_id IS NOT NULL THEN
      SELECT LEAST(b, extra), LEAST(b - LEAST(b, extra), put_back) INTO more, passed_on FROM public.chests WHERE user_id = g.user_id;
      more := COALESCE(more, 0); passed_on := COALESCE(passed_on, 0);
      UPDATE public.chests SET extra = extra - more, put_back = put_back - passed_on WHERE user_id = g.user_id;
      -- What they passed on to everybody is in the community chest, and doesn't light their picture either.
      IF passed_on > 0 THEN more := more + public.move_given_shards(-passed_on); END IF;
    END IF;
    UPDATE public.gifts SET shards_back = shards_back + took, bonus_back = bonus_back + more WHERE id = g.id;
  ELSE
    -- Only as many come back as were taken.
    took := LEAST(-s, g.shards_back);
    more := LEAST(-b, g.bonus_back);
    PERFORM public.move_given_shards(took);
    UPDATE public.chests SET extra = extra + more WHERE user_id = g.user_id;
    UPDATE public.gifts SET shards_back = shards_back - took, bonus_back = bonus_back - more WHERE id = g.id;
  END IF;

  IF g.user_id IS NOT NULL THEN
    total := public.given_by(g.user_id);
    UPDATE public.chests SET size = public.chest_size(total), daily = LEAST(daily, public.chest_size(total)), owed = LEAST(owed, public.chest_size(total)) WHERE user_id = g.user_id;
    PERFORM public.keep_light(g.user_id);
  END IF;
  RETURN true;
END $$;
