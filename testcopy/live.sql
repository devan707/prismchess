-- Test copy only: notes which rows changed, so open pages can update.
CREATE SCHEMA testcopy;
CREATE TABLE testcopy.changes (seq bigserial, tbl text, op text, key jsonb);
CREATE FUNCTION testcopy.note() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN INSERT INTO testcopy.changes(tbl, op, key) VALUES (TG_TABLE_NAME, TG_OP, jsonb_build_object('id', NEW.id)); RETURN NEW; END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['matches','match_moves','match_events','match_chat_messages','dm_threads','dm_messages'] LOOP
    EXECUTE format('CREATE TRIGGER zz_testcopy AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION testcopy.note()', t);
  END LOOP; END $$;
