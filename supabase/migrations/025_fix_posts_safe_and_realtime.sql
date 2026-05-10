-- ================================================================
-- 025: Fix posts_safe view + enable realtime on message_reads
--
-- Bug A (whisper feed broken):
--   Migration 020 recreated posts_safe but DROPPED the circle_id
--   column. PostList queries posts_safe.eq('circle_id', circleId)
--   for circle feeds → PostgREST errors silently → empty feed.
--   Fix: recreate posts_safe with circle_id + publish_at gate +
--   hidden_by_reports filter all combined.
--
-- Bug B (chat seen indicators not realtime):
--   message_reads table is not in supabase_realtime publication,
--   so INSERTs do not broadcast. Frontend listener on
--   `reads:${conversationId}` never fires → blue ticks only show
--   after refresh. Fix: add message_reads to publication.
-- ================================================================

-- ─── A. Recreate posts_safe (circle_id + publish_at + hidden filter) ─────────
DROP VIEW IF EXISTS public.posts_safe CASCADE;

CREATE VIEW public.posts_safe
WITH (security_barrier = true)
AS
SELECT
  p.id,
  p.campus_id,
  p.circle_id,
  CASE WHEN p.is_anonymous THEN NULL ELSE p.user_id END AS user_id,
  p.content,
  p.media_url,
  p.media_type,
  p.is_anonymous,
  p.alias_name,
  p.score,
  p.post_type,
  p.publish_at,
  p.created_at,
  p.hidden_by_reports
FROM public.posts p
WHERE p.hidden_by_reports = FALSE
  AND (p.publish_at IS NULL OR p.publish_at <= now());

ALTER VIEW public.posts_safe OWNER TO postgres;
GRANT SELECT ON public.posts_safe TO anon, authenticated;

-- ─── B. Add message_reads to realtime publication ────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'message_reads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reads;
  END IF;
END $$;
