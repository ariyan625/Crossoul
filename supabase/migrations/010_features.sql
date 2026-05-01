-- ================================================================
-- 010: Polls, time capsule, confessions, check-ins, status, voice
-- ================================================================

-- ── User status ──
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status        TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status_emoji  TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ;

-- ── Post type + time capsule ──
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS post_type  TEXT NOT NULL DEFAULT 'post';
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ;

-- ── Polls ──
CREATE TABLE IF NOT EXISTS public.post_polls (
  post_id   UUID    PRIMARY KEY REFERENCES public.posts(id) ON DELETE CASCADE,
  options   JSONB   NOT NULL DEFAULT '[]',  -- [{text, votes}]
  ends_at   TIMESTAMPTZ
);
ALTER TABLE public.post_polls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anyone reads polls"      ON public.post_polls;
DROP POLICY IF EXISTS "post owner manages poll" ON public.post_polls;
CREATE POLICY "anyone reads polls"      ON public.post_polls FOR SELECT USING (true);
CREATE POLICY "post owner manages poll" ON public.post_polls FOR ALL
  USING (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id AND user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id AND user_id = auth.uid()));

CREATE TABLE IF NOT EXISTS public.poll_votes (
  post_id      UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  option_index INTEGER NOT NULL,
  voted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users manage own votes" ON public.poll_votes;
DROP POLICY IF EXISTS "anyone reads votes"     ON public.poll_votes;
CREATE POLICY "users manage own votes" ON public.poll_votes FOR ALL     USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "anyone reads votes"     ON public.poll_votes FOR SELECT  USING (true);

-- ── Cafe check-ins ──
CREATE TABLE IF NOT EXISTS public.cafe_checkins (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL REFERENCES public.users(id)  ON DELETE CASCADE,
  cafe_id        UUID        NOT NULL REFERENCES public.cafes(id)  ON DELETE CASCADE,
  checked_in_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_out_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_checkins_cafe_active ON public.cafe_checkins(cafe_id) WHERE checked_out_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_checkins_user        ON public.cafe_checkins(user_id);
ALTER TABLE public.cafe_checkins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users manage own checkins" ON public.cafe_checkins;
DROP POLICY IF EXISTS "anyone reads checkins"     ON public.cafe_checkins;
CREATE POLICY "users manage own checkins" ON public.cafe_checkins FOR ALL    USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "anyone reads checkins"     ON public.cafe_checkins FOR SELECT USING (true);

-- ── Audio messages ──
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_media_type_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_media_type_check
  CHECK (media_type IN ('image', 'video', 'file', 'audio'));
