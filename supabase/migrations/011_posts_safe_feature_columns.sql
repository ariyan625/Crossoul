-- ================================================================
-- 011: Keep posts_safe aligned with post feature columns
-- ================================================================

DROP VIEW IF EXISTS public.posts_safe CASCADE;

CREATE VIEW public.posts_safe
WITH (security_barrier = true)
AS
SELECT
  id,
  campus_id,
  CASE WHEN is_anonymous THEN NULL ELSE user_id END AS user_id,
  content,
  media_url,
  media_type,
  is_anonymous,
  alias_name,
  score,
  post_type,
  publish_at,
  created_at
FROM public.posts;

GRANT SELECT ON public.posts_safe TO anon, authenticated;
