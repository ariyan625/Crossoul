-- ================================================================
-- 035: Idempotent RPC for seeding global meme templates from
--      imgflip's public API (https://api.imgflip.com/get_memes).
--
-- The /get_memes endpoint returns ~100 of the most popular meme
-- templates as JSON, complete with stable image URLs at
-- https://i.imgflip.com/{id}.jpg. We bootstrap the local
-- meme_templates table from this list on first MemePicker mount,
-- so users get the legendary set without manual seeding.
--
-- This RPC is SECURITY DEFINER so authed callers can write global
-- rows (direct INSERT is restricted to campus scope). Idempotent:
-- skips rows where image_url already exists.
-- ================================================================

CREATE OR REPLACE FUNCTION public.seed_imgflip_template(
  p_name TEXT,
  p_url  TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'must be authenticated';
  END IF;

  -- Skip if URL already present (idempotency)
  SELECT id INTO v_id FROM public.meme_templates WHERE image_url = p_url LIMIT 1;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  INSERT INTO public.meme_templates (name, image_url, scope, approved)
  VALUES (
    COALESCE(NULLIF(trim(p_name), ''), 'Untitled'),
    p_url,
    'global',
    true
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_imgflip_template(TEXT, TEXT) TO authenticated;
