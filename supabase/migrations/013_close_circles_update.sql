-- ================================================================
-- 013: Add passcode + approval + member status to close circles
-- ================================================================

ALTER TABLE public.close_circles
  ADD COLUMN IF NOT EXISTS passcode         text    DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS require_approval boolean DEFAULT true NOT NULL,
  ADD COLUMN IF NOT EXISTS invite_code      text    GENERATED ALWAYS AS (substring(id::text, 1, 8)) STORED;

ALTER TABLE public.close_circle_members
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'member' NOT NULL;

-- ── Break ALL recursion with a SECURITY DEFINER helper ───────────────────
-- Two loops existed in 012:
--   A) circle_member_select (close_circles) → close_circle_members
--      → creator_manage_members → close_circles → loop
--   B) member_select (close_circle_members) → close_circles
--      → circle_member_select → close_circle_members → loop
--
-- Fix: SECURITY DEFINER function queries close_circles bypassing RLS,
-- so the subquery never triggers circle_member_select → no loop.

CREATE OR REPLACE FUNCTION public.is_circle_creator(p_circle_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.close_circles
    WHERE id = p_circle_id AND creator_id = auth.uid()
  );
$$;

-- Drop all old close_circle_members policies and rebuild cleanly
DROP POLICY IF EXISTS "member_select"          ON public.close_circle_members;
DROP POLICY IF EXISTS "member_self_select"     ON public.close_circle_members;
DROP POLICY IF EXISTS "creator_manage_members" ON public.close_circle_members;
DROP POLICY IF EXISTS "pending_self_read"      ON public.close_circle_members;
DROP POLICY IF EXISTS "self_insert_pending"    ON public.close_circle_members;

-- Any user can see their own membership row (no back-reference to close_circles)
CREATE POLICY "member_self_select" ON public.close_circle_members
  FOR SELECT USING (user_id = auth.uid());

-- Creator can see / update / delete ALL rows in their circle (via SECURITY DEFINER)
CREATE POLICY "creator_manage_members" ON public.close_circle_members
  FOR ALL USING (public.is_circle_creator(circle_id));

-- Any authenticated user can insert themselves (join request)
CREATE POLICY "self_insert_pending" ON public.close_circle_members
  FOR INSERT WITH CHECK (user_id = auth.uid());

