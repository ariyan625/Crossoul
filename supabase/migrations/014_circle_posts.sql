-- ================================================================
-- 014: Add circle_id to posts for per-circle feeds
-- ================================================================

-- Add circle_id so posts can be scoped to a specific close circle
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS circle_id uuid REFERENCES public.close_circles(id) ON DELETE CASCADE;

-- Recreate posts_safe including the new column
DROP VIEW IF EXISTS public.posts_safe CASCADE;

CREATE VIEW public.posts_safe
WITH (security_barrier = true)
AS
SELECT
  id,
  campus_id,
  circle_id,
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
