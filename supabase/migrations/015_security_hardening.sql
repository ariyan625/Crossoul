-- ================================================================
-- 015: Security hardening
--   1. Enforce anonymity at DB level (block direct posts SELECT)
--   2. Recreate posts_safe with publish_at filter + correct ownership
--   3. Create post_likes table (missing from all prior migrations)
--   4. Add has_passcode generated column + verify_circle_passcode RPC
-- ================================================================


-- ================================================================
-- 1. Anonymity enforcement
--
-- Drop the public SELECT policy so authenticated users cannot query
-- posts directly and read user_id for anonymous posts.
-- posts_safe (owned by postgres) still works because PostgreSQL
-- executes the view body as the view owner (superuser), bypassing
-- RLS on the underlying posts table.
-- ================================================================
DROP POLICY IF EXISTS "posts_select_public" ON public.posts;


-- ================================================================
-- 2. Recreate posts_safe
--
-- Changes vs migration 014:
--   - WHERE publish_at IS NULL OR publish_at <= now()
--     Time capsule posts are invisible until their reveal time.
--   - ALTER VIEW ... OWNER TO postgres
--     View runs as superuser so it can SELECT posts despite the
--     missing authenticated SELECT policy above.
-- ================================================================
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
FROM public.posts
WHERE (publish_at IS NULL OR publish_at <= now());

ALTER VIEW public.posts_safe OWNER TO postgres;
GRANT SELECT ON public.posts_safe TO anon, authenticated;


-- ================================================================
-- 3. post_likes
--
-- Referenced throughout PostList.tsx and ResonanceMatching.tsx but
-- was never created in any prior migration.
-- ================================================================
CREATE TABLE IF NOT EXISTS public.post_likes (
  post_id    UUID        NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_likes_post ON public.post_likes(post_id);
CREATE INDEX IF NOT EXISTS idx_post_likes_user ON public.post_likes(user_id);

ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "post_likes_select_public" ON public.post_likes;
DROP POLICY IF EXISTS "post_likes_insert_own"    ON public.post_likes;
DROP POLICY IF EXISTS "post_likes_delete_own"    ON public.post_likes;

CREATE POLICY "post_likes_select_public"
  ON public.post_likes FOR SELECT USING (true);

CREATE POLICY "post_likes_insert_own"
  ON public.post_likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "post_likes_delete_own"
  ON public.post_likes FOR DELETE
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, DELETE ON public.post_likes TO authenticated;


-- ================================================================
-- 4. Close circles passcode hardening
--
-- has_passcode: generated boolean so clients can know whether a
--   passcode is required without receiving the raw value.
--
-- verify_circle_passcode: SECURITY DEFINER RPC returns boolean.
--   The client never receives the raw passcode string.
-- ================================================================
ALTER TABLE public.close_circles
  ADD COLUMN IF NOT EXISTS has_passcode boolean
  GENERATED ALWAYS AS (passcode IS NOT NULL) STORED;

CREATE OR REPLACE FUNCTION public.verify_circle_passcode(
  p_circle_id UUID,
  p_passcode  TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.close_circles
    WHERE id = p_circle_id
      AND passcode = p_passcode
  );
$$;

GRANT EXECUTE ON FUNCTION public.verify_circle_passcode TO authenticated;
