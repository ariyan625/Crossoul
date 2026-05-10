-- ================================================================
-- 016: Notifications system + storage buckets + circle discovery
--
--   1. notifications table (Instagram-style activity feed)
--   2. DB triggers auto-insert notifications on:
--        - post_likes INSERT       → notify post owner
--        - comments INSERT          → notify post owner OR parent comment author
--        - close_circle_members INSERT → notify circle owner
--        - close_circle_members UPDATE status → notify requester
--        - connections INSERT       → notify receiver
--   3. covers storage bucket + RLS
--   4. search_close_circles RPC (SECURITY DEFINER) for discovery
--   5. RLS fix on conversation_members for group chat creation
-- ================================================================


-- ================================================================
-- 1. notifications table
-- ================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id    /c/Users/adity/.claude/skills/gstack/qa/
  
  
  
            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  actor_id        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  type            TEXT NOT NULL CHECK (type IN (
                    'post_like',
                    'comment_reply',
                    'comment_on_post',
                    'circle_join_request',
                    'circle_join_accepted',
                    'circle_join_rejected',
                    'connection_request',
                    'connection_accepted',
                    'message'
                  )),
  post_id         UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id      UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  circle_id       UUID REFERENCES public.close_circles(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id      UUID,
  data            JSONB,
  read            BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON public.notifications(recipient_id) WHERE read = false;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_select_own"  ON public.notifications;
DROP POLICY IF EXISTS "notif_update_own"  ON public.notifications;
DROP POLICY IF EXISTS "notif_delete_own"  ON public.notifications;

CREATE POLICY "notif_select_own" ON public.notifications
  FOR SELECT USING (auth.uid() = recipient_id);

CREATE POLICY "notif_update_own" ON public.notifications
  FOR UPDATE USING (auth.uid() = recipient_id);

CREATE POLICY "notif_delete_own" ON public.notifications
  FOR DELETE USING (auth.uid() = recipient_id);

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;


-- ================================================================
-- 2. Triggers
-- ================================================================

-- 2a. post_likes → notify post owner
CREATE OR REPLACE FUNCTION public.notify_post_like()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  owner_id UUID;
BEGIN
  SELECT user_id INTO owner_id FROM public.posts WHERE id = NEW.post_id;
  IF owner_id IS NULL OR owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (recipient_id, actor_id, type, post_id)
    VALUES (owner_id, NEW.user_id, 'post_like', NEW.post_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_post_like ON public.post_likes;
CREATE TRIGGER trg_notify_post_like
  AFTER INSERT ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION public.notify_post_like();


-- 2b. comments → notify post owner (if comment) OR parent comment author (if reply)
CREATE OR REPLACE FUNCTION public.notify_comment()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  recipient UUID;
  notif_type TEXT;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    SELECT user_id INTO recipient FROM public.comments WHERE id = NEW.parent_id;
    notif_type := 'comment_reply';
  ELSE
    SELECT user_id INTO recipient FROM public.posts WHERE id = NEW.post_id;
    notif_type := 'comment_on_post';
  END IF;

  IF recipient IS NULL OR recipient = NEW.user_id THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (recipient_id, actor_id, type, post_id, comment_id)
    VALUES (recipient, NEW.user_id, notif_type, NEW.post_id, NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_comment ON public.comments;
CREATE TRIGGER trg_notify_comment
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_comment();


-- 2c. close_circle_members INSERT → notify circle owner if status='pending'
CREATE OR REPLACE FUNCTION public.notify_circle_join_request()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  owner_id UUID;
BEGIN
  IF NEW.status <> 'pending' THEN
    RETURN NEW;
  END IF;
  SELECT creator_id INTO owner_id FROM public.close_circles WHERE id = NEW.circle_id;
  IF owner_id IS NULL OR owner_id = NEW.user_id THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (recipient_id, actor_id, type, circle_id)
    VALUES (owner_id, NEW.user_id, 'circle_join_request', NEW.circle_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_circle_join_request ON public.close_circle_members;
CREATE TRIGGER trg_notify_circle_join_request
  AFTER INSERT ON public.close_circle_members
  FOR EACH ROW EXECUTE FUNCTION public.notify_circle_join_request();


-- 2d. close_circle_members UPDATE status → notify requester (accepted)
CREATE OR REPLACE FUNCTION public.notify_circle_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'member' THEN
    INSERT INTO public.notifications (recipient_id, type, circle_id)
      VALUES (NEW.user_id, 'circle_join_accepted', NEW.circle_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_circle_status_change ON public.close_circle_members;
CREATE TRIGGER trg_notify_circle_status_change
  AFTER UPDATE ON public.close_circle_members
  FOR EACH ROW EXECUTE FUNCTION public.notify_circle_status_change();


-- 2e. connections INSERT → notify receiver
CREATE OR REPLACE FUNCTION public.notify_connection_request()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'pending' THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type)
      VALUES (NEW.receiver_id, NEW.requester_id, 'connection_request');
  ELSIF NEW.status = 'connected' THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type)
      VALUES (NEW.requester_id, NEW.receiver_id, 'connection_accepted');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_connection ON public.connections;
CREATE TRIGGER trg_notify_connection
  AFTER INSERT OR UPDATE OF status ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.notify_connection_request();


-- ================================================================
-- 3. covers storage bucket + RLS
-- ================================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('covers', 'covers', true)
  ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "covers_public_read"     ON storage.objects;
DROP POLICY IF EXISTS "covers_auth_insert"     ON storage.objects;
DROP POLICY IF EXISTS "covers_owner_update"    ON storage.objects;
DROP POLICY IF EXISTS "covers_owner_delete"    ON storage.objects;

CREATE POLICY "covers_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'covers');

CREATE POLICY "covers_auth_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'covers' AND owner = auth.uid());

CREATE POLICY "covers_owner_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'covers' AND owner = auth.uid());

CREATE POLICY "covers_owner_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'covers' AND owner = auth.uid());


-- ================================================================
-- 4. search_close_circles RPC
--
-- SECURITY DEFINER bypasses the restrictive close_circles SELECT
-- policy so non-members can discover circles. Returns only safe
-- fields (no passcode value, just has_passcode boolean).
-- ================================================================
CREATE OR REPLACE FUNCTION public.search_close_circles(p_query TEXT)
RETURNS TABLE (
  id              UUID,
  name            TEXT,
  creator_id      UUID,
  is_locked       BOOLEAN,
  has_passcode    BOOLEAN,
  require_approval BOOLEAN,
  member_count    BIGINT,
  created_at      TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
  SELECT
    c.id, c.name, c.creator_id, c.is_locked, c.has_passcode,
    c.require_approval,
    COALESCE((SELECT count(*) FROM public.close_circle_members m
              WHERE m.circle_id = c.id AND m.status = 'member'), 0) AS member_count,
    c.created_at
  FROM public.close_circles c
  WHERE c.name ILIKE '%' || p_query || '%'
  ORDER BY c.created_at DESC
  LIMIT 30;
$$;

GRANT EXECUTE ON FUNCTION public.search_close_circles(TEXT) TO authenticated;


-- ================================================================
-- 5. request_join_circle RPC
--
-- Inserts membership row with status based on require_approval.
-- SECURITY DEFINER so users can write to a table they can't SELECT.
-- ================================================================
CREATE OR REPLACE FUNCTION public.request_join_circle(p_circle_id UUID)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_require_approval BOOLEAN;
  v_existing TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT status INTO v_existing
    FROM public.close_circle_members
    WHERE circle_id = p_circle_id AND user_id = v_user_id;

  IF v_existing IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  SELECT require_approval INTO v_require_approval
    FROM public.close_circles WHERE id = p_circle_id;

  IF v_require_approval IS NULL THEN
    RAISE EXCEPTION 'Circle not found';
  END IF;

  INSERT INTO public.close_circle_members (circle_id, user_id, status)
    VALUES (
      p_circle_id, v_user_id,
      CASE WHEN v_require_approval THEN 'pending' ELSE 'member' END
    );

  RETURN CASE WHEN v_require_approval THEN 'pending' ELSE 'member' END;
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_join_circle(UUID) TO authenticated;


-- ================================================================
-- 6. conversation_members RLS hardening
--
-- Old policy let any authed user insert any user into any conv.
-- New policy: user can insert themselves, OR insert others into a
-- conversation they're already a member of (group invite flow).
-- We use a SECURITY DEFINER helper to avoid recursive RLS check.
-- ================================================================
CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conv_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = p_conv_id AND user_id = p_user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_conversation_member(UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "conv_members_insert_authenticated" ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_insert_self_or_member" ON public.conversation_members;

CREATE POLICY "conv_members_insert_self_or_member"
  ON public.conversation_members FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_conversation_member(conversation_id, auth.uid())
  );


-- ================================================================
-- 7. cover_url column on users table
-- ================================================================
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS cover_url TEXT;


-- ================================================================
-- 8. Realtime publication for notifications
-- ================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
