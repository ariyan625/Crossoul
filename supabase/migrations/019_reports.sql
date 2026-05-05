-- Reports table: users can report posts or other users
CREATE TABLE IF NOT EXISTS public.reports (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id   UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  post_id       UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  reason        TEXT NOT NULL DEFAULT 'inappropriate',
  details       TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT report_has_target CHECK (post_id IS NOT NULL OR reported_user_id IS NOT NULL)
);

-- Prevent spam: one report per reporter per post
CREATE UNIQUE INDEX IF NOT EXISTS reports_reporter_post_uniq
  ON public.reports (reporter_id, post_id)
  WHERE post_id IS NOT NULL;

-- Prevent spam: one report per reporter per user
CREATE UNIQUE INDEX IF NOT EXISTS reports_reporter_user_uniq
  ON public.reports (reporter_id, reported_user_id)
  WHERE reported_user_id IS NOT NULL;

-- RLS
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Users can insert their own reports
CREATE POLICY "reports_insert" ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid());

-- Users can only see their own reports (admins see all via service role)
CREATE POLICY "reports_select_own" ON public.reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid());
