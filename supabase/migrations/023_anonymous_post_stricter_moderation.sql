-- Migration 023: Stricter moderation for anonymous posts
-- Anonymous posts have no accountability — hide after 1 report instead of 3

CREATE OR REPLACE FUNCTION auto_hide_reported_post()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  report_count  INTEGER;
  post_is_anon  BOOLEAN;



BEGIN
  IF NEW.post_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT is_anonymous INTO post_is_anon FROM posts WHERE id = NEW.post_id;

  -- Anonymous posts: 1 report hides immediately (no identity = no recourse)
  -- Named posts: 3 reports required
  hide_threshold := CASE WHEN post_is_anon THEN 1 ELSE 3 END;

  SELECT COUNT(*) INTO report_count
  FROM reports
  WHERE post_id = NEW.post_id AND status = 'pending';

  IF report_count >= hide_threshold THEN
    UPDATE posts SET hidden_by_reports = TRUE WHERE id = NEW.post_id;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger already exists from 020; replace the function is enough (trigger stays)
