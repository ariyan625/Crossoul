-- Migration 020: Push notification throttle + auto-hide on reports

-- ─── 1. Push notification throttle ──────────────────────────────────────────
-- Max 50 push notifications per user per hour (prevents spam/abuse)

CREATE OR REPLACE FUNCTION check_push_notification_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notification_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO notification_count
  FROM notifications
  WHERE recipient_id = NEW.recipient_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF notification_count >= 50 THEN
    RAISE EXCEPTION 'Push notification rate limit exceeded. Max 50 per hour per user.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_push_notification_rate_limit ON notifications;
CREATE TRIGGER trg_push_notification_rate_limit
  BEFORE INSERT ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION check_push_notification_rate_limit();

-- ─── 2. Auto-hide posts after 3 reports ─────────────────────────────────────
-- When a post accumulates 3+ reports it gets hidden from public feed
-- Admin can review and restore via status field on reports table

ALTER TABLE posts ADD COLUMN IF NOT EXISTS hidden_by_reports BOOLEAN NOT NULL DEFAULT FALSE;

CREATE OR REPLACE FUNCTION auto_hide_reported_post()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  report_count INTEGER;
BEGIN
  -- Only act on post reports (not user reports)
  IF NEW.post_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO report_count
  FROM reports
  WHERE post_id = NEW.post_id
    AND status = 'pending';

  IF report_count >= 3 THEN
    UPDATE posts
    SET hidden_by_reports = TRUE
    WHERE id = NEW.post_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_hide_reported_post ON reports;
CREATE TRIGGER trg_auto_hide_reported_post
  AFTER INSERT ON reports
  FOR EACH ROW
  EXECUTE FUNCTION auto_hide_reported_post();

-- ─── 3. Update posts_safe view to exclude hidden posts ───────────────────────
-- posts_safe already strips user_id; also exclude hidden_by_reports posts

DROP VIEW IF EXISTS posts_safe CASCADE;
CREATE VIEW posts_safe
WITH (security_barrier = true)
AS
SELECT
  p.id,
  p.campus_id,
  p.content,
  p.media_url,
  p.media_type,
  p.is_anonymous,
  p.alias_name,
  p.score,
  p.post_type,
  p.publish_at,
  p.created_at,
  p.hidden_by_reports,
  CASE WHEN p.is_anonymous THEN NULL ELSE p.user_id END AS user_id
FROM posts p
WHERE p.hidden_by_reports = FALSE;

GRANT SELECT ON posts_safe TO anon, authenticated;

-- ─── 4. Index for report counting performance ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_reports_post_id_status ON reports(post_id, status)
  WHERE post_id IS NOT NULL;
