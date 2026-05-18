-- ================================================================
-- 033: Meme templates + community contributions + leaderboard
--
-- Adds:
--   1. meme_templates  — global classics + campus-scoped uploads
--   2. meme_uses       — counter rows, incremented every time a
--                        template is used (for leaderboard / trending)
--   3. meme-templates  storage bucket — community-uploaded template
--                        base images
--   4. Seeds 20 popular global classics from imgflip CDN
-- ================================================================

-- 1. meme_templates ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.meme_templates (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT        NOT NULL,
  image_url    TEXT        NOT NULL,
  scope        TEXT        NOT NULL DEFAULT 'global'
                           CHECK (scope IN ('global', 'campus')),
  campus_id    UUID        REFERENCES public.campuses(id) ON DELETE CASCADE,
  uploader_id  UUID        REFERENCES public.users(id) ON DELETE SET NULL,
  approved     BOOLEAN     NOT NULL DEFAULT true,  -- false for pending campus uploads
  use_count    INTEGER     NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_meme_templates_campus ON public.meme_templates (campus_id) WHERE scope = 'campus';
CREATE INDEX IF NOT EXISTS idx_meme_templates_uses   ON public.meme_templates (use_count DESC);

ALTER TABLE public.meme_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "templates_read_approved"   ON public.meme_templates;
DROP POLICY IF EXISTS "templates_upload_authed"   ON public.meme_templates;
DROP POLICY IF EXISTS "templates_update_own"      ON public.meme_templates;
DROP POLICY IF EXISTS "templates_delete_own"      ON public.meme_templates;

-- Anyone signed-in can read approved templates + their own pending uploads
CREATE POLICY "templates_read_approved" ON public.meme_templates FOR SELECT
  USING (approved = true OR uploader_id = auth.uid());

-- Authenticated users can upload campus-scoped templates (must be approved later)
CREATE POLICY "templates_upload_authed" ON public.meme_templates FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND scope = 'campus' AND uploader_id = auth.uid());

-- Owner can edit / delete their own pending templates
CREATE POLICY "templates_update_own" ON public.meme_templates FOR UPDATE
  USING (uploader_id = auth.uid()) WITH CHECK (uploader_id = auth.uid());
CREATE POLICY "templates_delete_own" ON public.meme_templates FOR DELETE
  USING (uploader_id = auth.uid());

-- 2. RPC to atomically increment use_count -----------------------
CREATE OR REPLACE FUNCTION public.bump_meme_use(p_template_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.meme_templates
  SET use_count = use_count + 1
  WHERE id = p_template_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.bump_meme_use(UUID) TO authenticated;

-- 3. Storage bucket for campus-uploaded template base images -----
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'meme-templates',
  'meme-templates',
  true,
  10485760,  -- 10 MB
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "meme_templates_select_public"        ON storage.objects;
DROP POLICY IF EXISTS "meme_templates_insert_authenticated" ON storage.objects;
DROP POLICY IF EXISTS "meme_templates_delete_own"           ON storage.objects;

CREATE POLICY "meme_templates_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'meme-templates');

CREATE POLICY "meme_templates_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'meme-templates' AND auth.uid() IS NOT NULL);

CREATE POLICY "meme_templates_delete_own"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'meme-templates' AND auth.uid()::text = (storage.foldername(name))[1]);

-- 4. Seed 20 classic global meme templates ----------------------
--    Hosted on i.imgflip.com (public, hotlink-friendly).
INSERT INTO public.meme_templates (name, image_url, scope, approved) VALUES
  ('Drake Hotline Bling',         'https://i.imgflip.com/30b1gx.jpg', 'global', true),
  ('Distracted Boyfriend',        'https://i.imgflip.com/1ur9b0.jpg', 'global', true),
  ('Two Buttons',                 'https://i.imgflip.com/1g8my4.jpg', 'global', true),
  ('Change My Mind',              'https://i.imgflip.com/24y43o.jpg', 'global', true),
  ('Expanding Brain',             'https://i.imgflip.com/1jwhww.jpg', 'global', true),
  ('Surprised Pikachu',           'https://i.imgflip.com/2kbn1e.jpg', 'global', true),
  ('Mocking Spongebob',           'https://i.imgflip.com/1otk96.jpg', 'global', true),
  ('Roll Safe Think About It',    'https://i.imgflip.com/1h7in3.jpg', 'global', true),
  ('Hide the Pain Harold',        'https://i.imgflip.com/gk5el.jpg',  'global', true),
  ('One Does Not Simply',         'https://i.imgflip.com/1bij.jpg',   'global', true),
  ('Disaster Girl',               'https://i.imgflip.com/23ls.jpg',   'global', true),
  ('Success Kid',                 'https://i.imgflip.com/1bhk.jpg',   'global', true),
  ('Bad Luck Brian',              'https://i.imgflip.com/1bip.jpg',   'global', true),
  ('Y U No',                      'https://i.imgflip.com/1bgw.jpg',   'global', true),
  ('Futurama Fry',                'https://i.imgflip.com/1bgs.jpg',   'global', true),
  ('Aliens Guy',                  'https://i.imgflip.com/26am.jpg',   'global', true),
  ('Boardroom Suggestion',        'https://i.imgflip.com/m78d.jpg',   'global', true),
  ('Woman Yelling at Cat',        'https://i.imgflip.com/345v97.jpg', 'global', true),
  ('Galaxy Brain',                'https://i.imgflip.com/2rde6h.jpg', 'global', true),
  ('This Is Fine',                'https://i.imgflip.com/wxica.jpg',  'global', true)
ON CONFLICT DO NOTHING;
