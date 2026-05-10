-- Migration 022: Behavior-based abuse heuristics
-- Detects bot/spam patterns that stay within hard rate limits

-- ─── 1. Abuse score table ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_abuse_scores (
  user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  score       INTEGER NOT NULL DEFAULT 0,  -- 0-100; >= 75 triggers shadow-ban
  flags       JSONB NOT NULL DEFAULT '[]',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Only readable by the user themselves (score is internal; flags shown to admin)
ALTER TABLE user_abuse_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "no_direct_client_access" ON user_abuse_scores
  FOR ALL USING (false);  -- accessed only via SECURITY DEFINER functions

-- ─── 2. Core scoring function ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION compute_abuse_score(p_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_score INTEGER := 0;
  v_flags JSONB := '[]';

  -- Counters
  v_posts_5min    INTEGER;
  v_posts_1hr     INTEGER;
  v_msgs_5min     INTEGER;
  v_connections_1hr INTEGER;
  v_identical_posts INTEGER;
  v_report_count  INTEGER;
  v_account_age_hours FLOAT;
BEGIN
  -- Account age in hours
  SELECT EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600
  INTO v_account_age_hours
  FROM auth.users WHERE id = p_user_id;

  -- Posts in last 5 minutes
  SELECT COUNT(*) INTO v_posts_5min FROM posts
  WHERE user_id = p_user_id AND created_at > NOW() - INTERVAL '5 minutes';

  -- Posts in last hour
  SELECT COUNT(*) INTO v_posts_1hr FROM posts
  WHERE user_id = p_user_id AND created_at > NOW() - INTERVAL '1 hour';

  -- Messages in last 5 minutes
  SELECT COUNT(*) INTO v_msgs_5min FROM messages
  WHERE sender_id = p_user_id AND created_at > NOW() - INTERVAL '5 minutes';

  -- Connection requests in last hour
  SELECT COUNT(*) INTO v_connections_1hr FROM connections
  WHERE requester_id = p_user_id AND created_at > NOW() - INTERVAL '1 hour';

  -- Identical post content in last 24h (copy-paste spam)
  SELECT COUNT(*) INTO v_identical_posts FROM (
    SELECT content, COUNT(*) AS cnt FROM posts
    WHERE user_id = p_user_id
      AND created_at > NOW() - INTERVAL '24 hours'
      AND content IS NOT NULL AND length(content) > 10
    GROUP BY content HAVING COUNT(*) >= 2
  ) dupes;

  -- Reports received in last 7 days
  SELECT COUNT(*) INTO v_report_count FROM reports
  WHERE reported_user_id = p_user_id
    AND created_at > NOW() - INTERVAL '7 days';

  -- ── Scoring rules ──────────────────────────────────────────────────────────

  -- Burst posting (>5 posts in 5 min = likely bot)
  IF v_posts_5min >= 5 THEN
    v_score := v_score + 30;
    v_flags := v_flags || '["burst_posting"]';
  ELSIF v_posts_5min >= 3 THEN
    v_score := v_score + 15;
  END IF;

  -- High hourly post volume
  IF v_posts_1hr >= 15 THEN
    v_score := v_score + 20;
    v_flags := v_flags || '["high_post_volume"]';
  END IF;

  -- Burst messaging (>20 messages in 5 min)
  IF v_msgs_5min >= 20 THEN
    v_score := v_score + 25;
    v_flags := v_flags || '["burst_messaging"]';
  ELSIF v_msgs_5min >= 10 THEN
    v_score := v_score + 10;
  END IF;

  -- Mass connection requests
  IF v_connections_1hr >= 20 THEN
    v_score := v_score + 20;
    v_flags := v_flags || '["mass_connections"]';
  END IF;

  -- Duplicate content spam
  IF v_identical_posts >= 1 THEN
    v_score := v_score + 25;
    v_flags := v_flags || '["duplicate_content"]';
  END IF;

  -- Multiple reports received
  IF v_report_count >= 5 THEN
    v_score := v_score + 20;
    v_flags := v_flags || '["multiple_reports"]';
  ELSIF v_report_count >= 2 THEN
    v_score := v_score + 10;
  END IF;

  -- New account acting aggressively (< 1 hour old + any burst)
  IF v_account_age_hours < 1 AND v_score > 20 THEN
    v_score := v_score + 15;
    v_flags := v_flags || '["new_account_burst"]';
  END IF;

  -- Cap at 100
  v_score := LEAST(v_score, 100);

  -- Upsert the score
  INSERT INTO user_abuse_scores (user_id, score, flags, updated_at)
  VALUES (p_user_id, v_score, v_flags, NOW())
  ON CONFLICT (user_id) DO UPDATE
    SET score = EXCLUDED.score,
        flags = EXCLUDED.flags,
        updated_at = EXCLUDED.updated_at;

  RETURN v_score;
END;
$$;

-- ─── 3. Auto-score on each post insert ───────────────────────────────────────
CREATE OR REPLACE FUNCTION trg_score_on_post()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_score INTEGER;
BEGIN
  -- Only score non-anonymous posts (anonymous user_id is null)
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;

  v_score := compute_abuse_score(NEW.user_id);

  -- Score >= 75: hide the post immediately (shadow-ban)
  IF v_score >= 75 THEN
    UPDATE posts SET hidden_by_reports = TRUE WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_abuse_score_on_post ON posts;
CREATE TRIGGER trg_abuse_score_on_post
  AFTER INSERT ON posts
  FOR EACH ROW
  EXECUTE FUNCTION trg_score_on_post();

-- ─── 4. Indexes for scoring queries ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_posts_user_created ON posts(user_id, created_at DESC)
  WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_sender_created ON messages(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_connections_requester_created ON connections(requester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_reported_user ON reports(reported_user_id, created_at DESC)
  WHERE reported_user_id IS NOT NULL;
