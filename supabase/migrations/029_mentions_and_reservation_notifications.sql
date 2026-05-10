-- ================================================================
-- 029: @mention notifications + cafe reservation notifications
--
-- Adds:
--   1. 'mention'           type — fired from posts/comments INSERT trigger
--                          when content contains @username
--   2. 'cafe_reservation'  type — fired from reservations INSERT trigger
--                          to ping the cafe owner that someone booked
--
-- @mention rules:
--   - Skipped on anonymous posts/comments (no leak of mentioner)
--   - Skipped if mentioned user is the author themselves
--   - Skipped if mentioned user doesn't exist
--   - Multiple mentions in one post → multiple notifications, one row each
-- ================================================================

-- 1. Extend CHECK with new types
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'post_like', 'comment_reply', 'comment_on_post',
    'circle_join_request', 'circle_join_accepted', 'circle_join_rejected',
    'connection_request', 'connection_accepted',
    'message',
    'poll_vote',
    'mention',
    'cafe_reservation'
  ));

-- 2. Helper: parse @usernames out of arbitrary text and insert one
--    'mention' notification per resolved user.
CREATE OR REPLACE FUNCTION public.notify_mentions(
  p_text       TEXT,
  p_actor_id   UUID,
  p_post_id    UUID,
  p_comment_id UUID,
  p_is_anon    BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m              TEXT;
  v_target_id    UUID;
BEGIN
  IF p_is_anon OR p_text IS NULL THEN
    RETURN;
  END IF;

  FOR m IN
    SELECT DISTINCT lower(arr[1])
    FROM regexp_matches(p_text, '@([A-Za-z0-9_]{2,32})', 'g') AS arr
  LOOP
    SELECT id INTO v_target_id
    FROM public.users
    WHERE lower(username) = m;

    IF v_target_id IS NOT NULL AND v_target_id <> p_actor_id THEN
      INSERT INTO public.notifications (
        recipient_id, actor_id, type, post_id, comment_id
      )
      VALUES (
        v_target_id, p_actor_id, 'mention', p_post_id, p_comment_id
      );
    END IF;
  END LOOP;
END;
$$;

-- 3. Trigger function: parse mentions on new POSTS
CREATE OR REPLACE FUNCTION public.trg_post_mentions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.notify_mentions(
    NEW.content, NEW.user_id, NEW.id, NULL, NEW.is_anonymous
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_mentions ON public.posts;
CREATE TRIGGER trg_post_mentions
  AFTER INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.trg_post_mentions();

-- 4. Trigger function: parse mentions on new COMMENTS
CREATE OR REPLACE FUNCTION public.trg_comment_mentions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.notify_mentions(
    NEW.content, NEW.user_id, NEW.post_id, NEW.id, NEW.is_anonymous
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_comment_mentions ON public.comments;
CREATE TRIGGER trg_comment_mentions
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.trg_comment_mentions();

-- 5. Trigger: notify cafe owner when someone reserves a slot
CREATE OR REPLACE FUNCTION public.notify_cafe_reservation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id UUID;
  v_cafe_name TEXT;
BEGIN
  SELECT owner_id, name INTO v_owner_id, v_cafe_name
  FROM public.cafes
  WHERE id = NEW.cafe_id;

  IF v_owner_id IS NOT NULL AND v_owner_id <> NEW.user_id THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id, type, data
    )
    VALUES (
      v_owner_id, NEW.user_id, 'cafe_reservation',
      jsonb_build_object(
        'reservation_id', NEW.id,
        'cafe_id',        NEW.cafe_id,
        'cafe_name',      v_cafe_name,
        'scheduled_at',   NEW.scheduled_at,
        'seats',          NEW.seats
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_cafe_reservation ON public.reservations;
CREATE TRIGGER trg_notify_cafe_reservation
  AFTER INSERT ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.notify_cafe_reservation();
