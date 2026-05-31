-- ================================================================
-- 040: Embed author + campus into posts_safe (kill the feed's hydrate hop)
--
--   The feed loaded posts from posts_safe, then made a SECOND round-trip
--   (PostList.hydratePosts) to fetch usernames/avatars + campus names. On a
--   high-latency mobile connection that extra hop is a visible delay before
--   any post shows.
--
--   This recreates posts_safe with the author + campus joined in, so the feed
--   is a single query. Anonymity is preserved exactly as before: for anonymous
--   posts user_id is NULL'd AND the author fields are NULL'd, so a pseudonymous
--   author is never exposed — not even through the new columns. The view is
--   security_barrier + owned by postgres, so the joins run as the owner and
--   bypass RLS on users/campuses (read-only, only the whitelisted columns).
--
--   Purely additive: every existing column is kept, three are added
--   (author_username, author_avatar_url, campus_name). Safe to re-run.
-- ================================================================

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
  p.hidden_by_reports,
  -- Author identity — exposed ONLY for non-anonymous posts.
  CASE WHEN p.is_anonymous THEN NULL ELSE u.username END   AS author_username,
  CASE WHEN p.is_anonymous THEN NULL ELSE u.avatar_url END AS author_avatar_url,
  c.name AS campus_name
FROM public.posts p
LEFT JOIN public.users u    ON u.id = p.user_id
LEFT JOIN public.campuses c ON c.id = p.campus_id
WHERE p.hidden_by_reports = FALSE
  AND (p.publish_at IS NULL OR p.publish_at <= now());

ALTER VIEW public.posts_safe OWNER TO postgres;
GRANT SELECT ON public.posts_safe TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
