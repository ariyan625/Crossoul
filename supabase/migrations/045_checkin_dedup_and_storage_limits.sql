-- ================================================================
-- 045: Business-logic + storage hardening (red-team round 3).
--
--   🔴 CHECK-IN INFLATION: a single user could insert many active check-ins for
--      the same cafe, faking "N people here". Verified: 1 user → count of 4.
--      Fix: a partial unique index allows only ONE active (not checked-out)
--      check-in per (user, cafe). Re-checking after checkout still works.
--
--   🟡 UNBOUNDED UPLOADS: the chat-media and covers buckets had no file size
--      limit (cost / DoS via huge uploads). Cap them. (Stored-XSS is already
--      mitigated — Supabase serves these as text/plain, not executable.)
--
--   Idempotent. Safe to re-run.
-- ================================================================

-- ── 1. One active check-in per user per cafe ────────────────────
-- Clean up any pre-existing duplicates first so the unique index can build.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY user_id, cafe_id ORDER BY checked_in_at DESC) AS rn
  FROM public.cafe_checkins
  WHERE checked_out_at IS NULL
)
UPDATE public.cafe_checkins c
SET checked_out_at = now()
FROM ranked r
WHERE c.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_checkin
  ON public.cafe_checkins (user_id, cafe_id)
  WHERE checked_out_at IS NULL;

-- ── 2. Cap unbounded buckets ────────────────────────────────────
UPDATE storage.buckets SET file_size_limit = 26214400 WHERE id = 'chat-media' AND file_size_limit IS NULL;  -- 25 MB
UPDATE storage.buckets SET file_size_limit = 5242880  WHERE id = 'covers'     AND file_size_limit IS NULL;  -- 5 MB
