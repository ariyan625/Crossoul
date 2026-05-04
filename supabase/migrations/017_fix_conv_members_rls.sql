-- ================================================================
-- 017: Fix conversation_members SELECT policy
--
-- The old policy "conv_members_select_own_conversations" used
-- USING (auth.uid() = user_id) which only lets a user see their
-- OWN membership row. This means PostgREST nested joins can't
-- return the OTHER person's info for DMs (sidebar / chat header
-- always showed "Chat" instead of the contact's name).
--
-- Fix: allow SELECT on any conversation_members row where the
-- current user also belongs to that same conversation.
-- A SECURITY DEFINER helper is required to avoid recursive RLS.
-- ================================================================

CREATE OR REPLACE FUNCTION public.user_in_conversation(p_conv_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = p_conv_id AND user_id = p_user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.user_in_conversation(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "conv_members_select_own_conversations" ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_select_shared_conv"       ON public.conversation_members;

CREATE POLICY "conv_members_select_shared_conv"
  ON public.conversation_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.user_in_conversation(conversation_id, auth.uid())
  );
