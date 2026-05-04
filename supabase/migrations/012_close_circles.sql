-- ================================================================
-- 012: Close Circles — private lockable rooms for close friends
-- ================================================================

-- Table: close_circles
CREATE TABLE IF NOT EXISTS public.close_circles (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  creator_id   uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  is_locked    boolean DEFAULT false NOT NULL,
  created_at   timestamptz DEFAULT now() NOT NULL
);

-- Table: close_circle_members
CREATE TABLE IF NOT EXISTS public.close_circle_members (
  circle_id  uuid REFERENCES public.close_circles(id) ON DELETE CASCADE NOT NULL,
  user_id    uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  joined_at  timestamptz DEFAULT now(),
  PRIMARY KEY (circle_id, user_id)
);

-- RLS
ALTER TABLE public.close_circles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.close_circle_members ENABLE ROW LEVEL SECURITY;

-- Drop policies before recreating (makes migration re-runnable)
DROP POLICY IF EXISTS "circle_member_select"    ON public.close_circles;
DROP POLICY IF EXISTS "circle_creator_insert"   ON public.close_circles;
DROP POLICY IF EXISTS "circle_creator_update"   ON public.close_circles;
DROP POLICY IF EXISTS "circle_creator_delete"   ON public.close_circles;
DROP POLICY IF EXISTS "member_select"           ON public.close_circle_members;
DROP POLICY IF EXISTS "creator_manage_members"  ON public.close_circle_members;

-- Members can read circles they belong to
CREATE POLICY "circle_member_select" ON public.close_circles
  FOR SELECT USING (
    auth.uid() = creator_id
    OR EXISTS (
      SELECT 1 FROM public.close_circle_members
      WHERE circle_id = id AND user_id = auth.uid()
    )
  );

-- Only creator can insert / update / delete
CREATE POLICY "circle_creator_insert" ON public.close_circles
  FOR INSERT WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "circle_creator_update" ON public.close_circles
  FOR UPDATE USING (auth.uid() = creator_id);

CREATE POLICY "circle_creator_delete" ON public.close_circles
  FOR DELETE USING (auth.uid() = creator_id);

-- Members table: members can see who else is in their circle
CREATE POLICY "member_select" ON public.close_circle_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.close_circles cc
      WHERE cc.id = circle_id
        AND (cc.creator_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.close_circle_members m2
            WHERE m2.circle_id = circle_id AND m2.user_id = auth.uid()
          )
        )
    )
  );

-- Creator can add / remove members
CREATE POLICY "creator_manage_members" ON public.close_circle_members
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.close_circles
      WHERE id = circle_id AND creator_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.close_circles        TO authenticated;
GRANT SELECT, INSERT, DELETE          ON public.close_circle_members TO authenticated;
