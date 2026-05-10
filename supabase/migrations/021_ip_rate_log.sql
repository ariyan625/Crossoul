-- Migration 021: IP rate limiting log table

CREATE TABLE IF NOT EXISTS public.ip_rate_log (
  id          BIGSERIAL PRIMARY KEY,
  key         TEXT NOT NULL,        -- '{action}:{ip}'
  action      TEXT NOT NULL,
  ip          TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast window queries
CREATE INDEX IF NOT EXISTS idx_ip_rate_log_key_created ON ip_rate_log(key, created_at DESC);

-- Auto-purge entries older than 2 hours (keep table small)
CREATE OR REPLACE FUNCTION purge_old_ip_rate_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM ip_rate_log WHERE created_at < NOW() - INTERVAL '2 hours';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_purge_ip_rate_log ON ip_rate_log;
CREATE TRIGGER trg_purge_ip_rate_log
  AFTER INSERT ON ip_rate_log
  FOR EACH ROW
  EXECUTE FUNCTION purge_old_ip_rate_log();

-- No RLS needed — only accessed by service role via Edge Function
-- Revoke direct client access
REVOKE ALL ON ip_rate_log FROM anon, authenticated;
