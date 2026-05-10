-- ================================================================
-- 024: Add last_read_at column + UPDATE RLS for conversation_members
--
-- ROOT CAUSE: conversation_members table never had a last_read_at
-- column. Every UPDATE in the app silently affected 0 rows because
-- the column didn't exist. Result: chat sidebar unread badges never
-- cleared and re-appeared on refresh.
--
-- Fix:
--   1. Add last_read_at column (default NOW so existing rows are
--      treated as fully read at install time, not 1970)
--   2. Add UPDATE RLS so users can write their own last_read_at
-- ================================================================

ALTER TABLE public.conversation_members
  ADD COLUMN IF NOT EXISTS last_read_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP POLICY IF EXISTS "conv_members_update_own" ON public.conversation_members;

CREATE POLICY "conv_members_update_own"
  ON public.conversation_members FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
