-- ================================================================
-- 038: Cafe deals — menu item photo, stock cap, scheduled window.
--   Includes the 037 follow-up ALTERs (idempotent) so one apply
--   brings any DB fully up to date.
-- ================================================================

-- ── 037 follow-ups (safe to re-run) ──────────────────────────────
ALTER TABLE public.cafe_menu_items
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 90);
ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS menu_item_id     UUID REFERENCES public.cafe_menu_items(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS item_name        TEXT,
  ADD COLUMN IF NOT EXISTS expires_at       TIMESTAMPTZ;

-- ── Menu item: photo, stock cap, scheduled window ────────────────
ALTER TABLE public.cafe_menu_items
  ADD COLUMN IF NOT EXISTS image_url          TEXT,
  ADD COLUMN IF NOT EXISTS max_claims         INTEGER,       -- null = unlimited
  ADD COLUMN IF NOT EXISTS discount_starts_at TIMESTAMPTZ,   -- null = no start bound
  ADD COLUMN IF NOT EXISTS discount_ends_at   TIMESTAMPTZ;   -- null = no end bound

NOTIFY pgrst, 'reload schema';
