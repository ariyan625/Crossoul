-- ================================================================
-- 027: Poll vote notifications
--
-- Adds:
--   1. 'poll_vote' to notifications.type CHECK constraint
--   2. Trigger on poll_votes INSERT → creates a notification for the
--      poll owner (skipped if voter is the owner themselves)
--   3. Adds poll_vote to realtime publication (already covered by
--      notifications publication; just confirm)
-- ================================================================

-- 1. Extend type CHECK
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'post_like', 'comment_reply', 'comment_on_post',
    'circle_join_request', 'circle_join_accepted', 'circle_join_rejected',
    'connection_request', 'connection_accepted',
    'message',
    'poll_vote'
  ));

-- 2. Trigger function: notify poll owner of a new vote
CREATE OR REPLACE FUNCTION public.notify_poll_vote()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner UUID;
BEGIN
  SELECT user_id INTO v_owner FROM public.posts WHERE id = NEW.post_id;
  IF v_owner IS NOT NULL AND v_owner <> NEW.user_id THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id, type, post_id, data
    )
    VALUES (
      v_owner, NEW.user_id, 'poll_vote', NEW.post_id,
      jsonb_build_object('option_index', NEW.option_index)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_poll_vote ON public.poll_votes;
CREATE TRIGGER trg_notify_poll_vote
  AFTER INSERT ON public.poll_votes
  FOR EACH ROW EXECUTE FUNCTION public.notify_poll_vote();
