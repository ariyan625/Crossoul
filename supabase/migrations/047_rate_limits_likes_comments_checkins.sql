-- ================================================================
-- 047: Extend per-user rate limits to the remaining write-heavy tables.
--
--   018 covered posts / messages / connections. Likes, comments and check-ins
--   had no throttle — a script could mass-like to manipulate social proof +
--   resonance matching, flood comment threads, or churn check-ins. Same
--   BEFORE INSERT pattern: count this user's rows in the last hour, reject over
--   a generous cap (well above any human, low enough to stop a bot).
--
--   Idempotent.
-- ================================================================

-- helper-style trigger fns (one per table; SECURITY DEFINER so the count isn't
-- blocked by the table's own RLS)

-- ── Likes: 300/hour ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_like_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  SELECT count(*) INTO n FROM public.post_likes
  WHERE user_id = NEW.user_id AND created_at > now() - INTERVAL '1 hour';
  IF n >= 300 THEN
    RAISE EXCEPTION 'RATE_LIMIT: too many likes, slow down' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_like_rate_limit ON public.post_likes;
CREATE TRIGGER trg_like_rate_limit BEFORE INSERT ON public.post_likes
  FOR EACH ROW EXECUTE FUNCTION public.check_like_rate_limit();

-- ── Comments: 60/hour ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_comment_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  SELECT count(*) INTO n FROM public.comments
  WHERE user_id = NEW.user_id AND created_at > now() - INTERVAL '1 hour';
  IF n >= 60 THEN
    RAISE EXCEPTION 'RATE_LIMIT: too many comments, slow down' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_comment_rate_limit ON public.comments;
CREATE TRIGGER trg_comment_rate_limit BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.check_comment_rate_limit();

-- ── Check-ins: 30/hour ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.check_checkin_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  SELECT count(*) INTO n FROM public.cafe_checkins
  WHERE user_id = NEW.user_id AND checked_in_at > now() - INTERVAL '1 hour';
  IF n >= 30 THEN
    RAISE EXCEPTION 'RATE_LIMIT: too many check-ins, slow down' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_checkin_rate_limit ON public.cafe_checkins;
CREATE TRIGGER trg_checkin_rate_limit BEFORE INSERT ON public.cafe_checkins
  FOR EACH ROW EXECUTE FUNCTION public.check_checkin_rate_limit();
