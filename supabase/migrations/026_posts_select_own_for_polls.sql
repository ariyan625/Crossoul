-- ================================================================
-- 026: Allow users to SELECT their own posts
--
-- Migration 015 dropped posts_select_public to enforce anonymity
-- (so other users can't read user_id on anonymous posts directly).
-- Side effect: post_polls RLS policy uses
--   EXISTS (SELECT 1 FROM posts WHERE id = post_id AND user_id = auth.uid())
-- to verify the user owns the post they're attaching a poll to.
-- With no SELECT policy at all, that EXISTS returns false → poll
-- insert fails silently → polls never get attached.
--
-- Fix: allow users to SELECT only their OWN posts. Anonymity for
-- other users is preserved because users still can't read others'
-- posts directly (they go through posts_safe which masks user_id).
-- ================================================================

DROP POLICY IF EXISTS "posts_select_own" ON public.posts;
CREATE POLICY "posts_select_own"
  ON public.posts FOR SELECT
  USING (user_id = auth.uid());
