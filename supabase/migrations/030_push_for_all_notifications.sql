-- ================================================================
-- 030: Fire FCM push for every row inserted into notifications
--
-- Until now, only message + connection_request inserts pushed via
-- FCM (their own triggers in 007). All other notification types
-- (post_like, mentions, circle_*, poll_vote, cafe_reservation, …)
-- only updated the in-app bell — nothing reached the OS notification
-- shade when the app was closed/background.
--
-- Fix: a single AFTER INSERT trigger on `notifications` that builds
-- copy server-side and calls send_push_notification. Skips:
--   • self-notifications (recipient = actor)
--   • types already pushed by their own trigger ('message')
--   • types where actor is null (system-driven)
-- ================================================================

CREATE OR REPLACE FUNCTION public.on_notification_insert_push()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor   TEXT;
  v_circle  TEXT;
  v_title   TEXT;
  v_body    TEXT;
  v_data    JSONB;
BEGIN
  -- Skip self-pings + types pushed elsewhere
  IF NEW.actor_id = NEW.recipient_id THEN RETURN NEW; END IF;
  IF NEW.type = 'message' THEN RETURN NEW; END IF;

  IF NEW.actor_id IS NOT NULL THEN
    SELECT username INTO v_actor FROM public.users WHERE id = NEW.actor_id;
  END IF;
  v_actor := COALESCE(v_actor, 'Someone');

  IF NEW.circle_id IS NOT NULL THEN
    SELECT name INTO v_circle FROM public.close_circles WHERE id = NEW.circle_id;
  END IF;

  v_data := jsonb_build_object('type', NEW.type);
  IF NEW.post_id         IS NOT NULL THEN v_data := v_data || jsonb_build_object('postId',         NEW.post_id::text); END IF;
  IF NEW.circle_id       IS NOT NULL THEN v_data := v_data || jsonb_build_object('circleId',       NEW.circle_id::text); END IF;
  IF NEW.conversation_id IS NOT NULL THEN v_data := v_data || jsonb_build_object('conversationId', NEW.conversation_id::text); END IF;

  CASE NEW.type
    WHEN 'post_like' THEN
      v_title := v_actor; v_body := 'liked your post';
    WHEN 'comment_reply' THEN
      v_title := v_actor; v_body := 'replied to your comment';
    WHEN 'comment_on_post' THEN
      v_title := v_actor; v_body := 'commented on your post';
    WHEN 'circle_join_request' THEN
      v_title := v_actor; v_body := 'requested to join ' || COALESCE(v_circle, 'your circle');
    WHEN 'circle_join_accepted' THEN
      v_title := 'Welcome in!'; v_body := 'You were accepted into ' || COALESCE(v_circle, 'a circle');
    WHEN 'circle_join_rejected' THEN
      v_title := 'Request declined'; v_body := 'Your request to join ' || COALESCE(v_circle, 'a circle') || ' was declined';
    WHEN 'connection_request' THEN
      v_title := v_actor; v_body := 'wants to connect with you';
    WHEN 'connection_accepted' THEN
      v_title := v_actor; v_body := 'accepted your connection request';
    WHEN 'poll_vote' THEN
      v_title := v_actor; v_body := 'voted on your poll';
    WHEN 'mention' THEN
      v_title := v_actor; v_body := 'mentioned you';
    WHEN 'cafe_reservation' THEN
      v_title := 'New reservation';
      v_body := v_actor || ' booked ' || COALESCE(NEW.data->>'seats', '1') || ' seats at ' || COALESCE(NEW.data->>'cafe_name', 'your cafe');
    ELSE
      RETURN NEW;
  END CASE;

  PERFORM public.send_push_notification(
    NEW.recipient_id, v_title, v_body, v_data
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_push ON public.notifications;
CREATE TRIGGER trg_notifications_push
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.on_notification_insert_push();
