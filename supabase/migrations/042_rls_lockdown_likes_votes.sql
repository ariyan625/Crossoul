-- ================================================================
-- 042: RLS lockdown, tier 2 — likes / votes / campus membership.
--
--   Follow-up to 041. Closes the remaining read leaks that exposed, to
--   LOGGED-OUT users, who liked / voted / belongs where:
--     • post_likes.user_id   → who liked which post (incl. anon confessions)
--     • poll_votes.user_id   → how each person voted (ballot privacy)
--     • campus_memberships   → who belongs to which campus
--
--   post_likes: only ever read while authenticated (you must be logged in to
--     like, and the resonance-matching feature needs the like graph), so we
--     simply remove anonymous read access — likes stay visible to logged-in
--     users (normal social behavior) but not to the public.
--   poll_votes: ballots are private. Lock to own-row; expose only aggregate
--     tallies via poll_tallies() so the feed can still render result bars.
--   campus_memberships: authenticated-only.
--
--   Idempotent. Safe to re-run.
-- ================================================================

-- ── post_likes: no anonymous (logged-out) reads ─────────────────
DROP POLICY IF EXISTS "post_likes_select_public"        ON public.post_likes;
DROP POLICY IF EXISTS "post_likes_select_authenticated" ON public.post_likes;
CREATE POLICY "post_likes_select_authenticated"
  ON public.post_likes FOR SELECT USING (auth.uid() IS NOT NULL);

-- ── poll_votes: own-row only; tallies via aggregate RPC ─────────
-- (own SELECT is already covered by the "users manage own votes" FOR ALL policy)
DROP POLICY IF EXISTS "anyone reads votes" ON public.poll_votes;

CREATE OR REPLACE FUNCTION public.poll_tallies(p_post_ids uuid[])
RETURNS TABLE(post_id uuid, option_index integer, votes bigint)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
  SELECT post_id, option_index, count(*)
  FROM public.poll_votes
  WHERE post_id = ANY(p_post_ids)
  GROUP BY post_id, option_index
$$;
GRANT EXECUTE ON FUNCTION public.poll_tallies(uuid[]) TO anon, authenticated;

-- ── campus_memberships: authenticated-only ──────────────────────
DROP POLICY IF EXISTS "campus_memberships_select_public" ON public.campus_memberships;
DROP POLICY IF EXISTS "campus_memberships_select_auth"   ON public.campus_memberships;
CREATE POLICY "campus_memberships_select_auth"
  ON public.campus_memberships FOR SELECT USING (auth.uid() IS NOT NULL);

NOTIFY pgrst, 'reload schema';
