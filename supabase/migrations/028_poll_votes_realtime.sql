-- ================================================================
-- 028: Add poll_votes to realtime publication
--
-- Vote counts must be aggregated live from poll_votes (single
-- source of truth) instead of stored on post_polls.options[].votes
-- (race condition: concurrent voters overwrite each other).
-- Frontend listens to poll_votes INSERT/UPDATE/DELETE to recompute.
-- ================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'poll_votes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.poll_votes;
  END IF;
END $$;
