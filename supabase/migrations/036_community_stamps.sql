-- ================================================================
-- 036: Community stamps — user-created shareable mood cards
--
-- Anyone can build a stamp from scratch (emoji + label + tagline +
-- meme image + gradient colors + category), publish it, and others
-- can browse + add it to their own picker.
--
-- Payload format:
--   [CSTAMP:<uuid>]                          — community, defaults
--   [CSTAMP:<uuid>|label|tag|top|bot|font]   — with per-send overrides
--
-- Receiver looks up the row from DB (client caches by uuid).
-- ================================================================

CREATE TABLE IF NOT EXISTS public.community_stamps (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id     UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  label          TEXT        NOT NULL CHECK (char_length(label) BETWEEN 1 AND 32),
  tagline        TEXT        CHECK (char_length(tagline) <= 48),
  emoji          TEXT        NOT NULL DEFAULT '✨',
  meme_url       TEXT        NOT NULL,
  gradient_start TEXT        NOT NULL DEFAULT '#7C3AED',
  gradient_end   TEXT        NOT NULL DEFAULT '#EC4899',
  accent         TEXT        NOT NULL DEFAULT '#F472B6',
  text_color     TEXT,
  category       TEXT        NOT NULL DEFAULT 'mood'
                              CHECK (category IN ('mood','study','campus','social','broke','love','energy','wins','drama','food')),
  is_public      BOOLEAN     NOT NULL DEFAULT true,
  use_count      INTEGER     NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_stamps_creator ON public.community_stamps (creator_id);
CREATE INDEX IF NOT EXISTS idx_community_stamps_uses    ON public.community_stamps (use_count DESC) WHERE is_public = true;

ALTER TABLE public.community_stamps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cstamps_read_public_or_own" ON public.community_stamps;
DROP POLICY IF EXISTS "cstamps_insert_authed"      ON public.community_stamps;
DROP POLICY IF EXISTS "cstamps_update_own"         ON public.community_stamps;
DROP POLICY IF EXISTS "cstamps_delete_own"         ON public.community_stamps;

CREATE POLICY "cstamps_read_public_or_own" ON public.community_stamps FOR SELECT
  USING (is_public = true OR creator_id = auth.uid());

CREATE POLICY "cstamps_insert_authed" ON public.community_stamps FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND creator_id = auth.uid());

CREATE POLICY "cstamps_update_own" ON public.community_stamps FOR UPDATE
  USING (creator_id = auth.uid()) WITH CHECK (creator_id = auth.uid());

CREATE POLICY "cstamps_delete_own" ON public.community_stamps FOR DELETE
  USING (creator_id = auth.uid());

-- Atomic counter (called when a community stamp is sent)
CREATE OR REPLACE FUNCTION public.bump_community_stamp_use(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.community_stamps SET use_count = use_count + 1 WHERE id = p_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.bump_community_stamp_use(UUID) TO authenticated;
