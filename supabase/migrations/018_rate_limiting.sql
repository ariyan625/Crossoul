-- Rate limiting: prevent spam flooding
-- Posts: max 20 per hour per user
-- Messages: max 60 per hour per user (per conversation)
-- Connection requests: max 30 per hour per user

-- ── Post rate limit ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_post_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM public.posts
  WHERE user_id = NEW.user_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF recent_count >= 20 THEN
    RAISE EXCEPTION 'Rate limit exceeded: max 20 posts per hour'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_rate_limit ON public.posts;
CREATE TRIGGER trg_post_rate_limit
  BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.check_post_rate_limit();

-- ── Message rate limit ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_message_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM public.messages
  WHERE sender_id = NEW.sender_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF recent_count >= 300 THEN
    RAISE EXCEPTION 'Rate limit exceeded: max 300 messages per hour'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_rate_limit ON public.messages;
CREATE TRIGGER trg_message_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.check_message_rate_limit();

-- ── Connection request rate limit ────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_connection_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM public.connections
  WHERE requester_id = NEW.requester_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF recent_count >= 30 THEN
    RAISE EXCEPTION 'Rate limit exceeded: max 30 connection requests per hour'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connection_rate_limit ON public.connections;
CREATE TRIGGER trg_connection_rate_limit
  BEFORE INSERT ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.check_connection_rate_limit();
