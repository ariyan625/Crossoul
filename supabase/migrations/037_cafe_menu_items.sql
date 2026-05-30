-- ================================================================
-- 037: Cafe menu items — owner-managed menu for the Cafe Owner app.
--
-- Public can read available items (to show a cafe's menu).
-- Only the cafe owner (cafes.owner_id = auth.uid()) can write.
-- ================================================================

CREATE TABLE IF NOT EXISTS public.cafe_menu_items (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id      UUID        NOT NULL REFERENCES public.cafes(id) ON DELETE CASCADE,
  section      TEXT        NOT NULL DEFAULT 'Menu' CHECK (char_length(section) BETWEEN 1 AND 40),
  name         TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description  TEXT        CHECK (char_length(description) <= 200),
  price        NUMERIC(10,2),
  discount_percent INTEGER NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 90),
  is_available BOOLEAN     NOT NULL DEFAULT true,
  sort         INTEGER     NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cafe_menu_items_cafe ON public.cafe_menu_items (cafe_id, sort);

ALTER TABLE public.cafe_menu_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "menu_read_public"   ON public.cafe_menu_items;
DROP POLICY IF EXISTS "menu_insert_owner"  ON public.cafe_menu_items;
DROP POLICY IF EXISTS "menu_update_owner"  ON public.cafe_menu_items;
DROP POLICY IF EXISTS "menu_delete_owner"  ON public.cafe_menu_items;

CREATE POLICY "menu_read_public" ON public.cafe_menu_items FOR SELECT
  USING (true);

CREATE POLICY "menu_insert_owner" ON public.cafe_menu_items FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.cafes c WHERE c.id = cafe_id AND c.owner_id = auth.uid()));

CREATE POLICY "menu_update_owner" ON public.cafe_menu_items FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.cafes c WHERE c.id = cafe_id AND c.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.cafes c WHERE c.id = cafe_id AND c.owner_id = auth.uid()));

CREATE POLICY "menu_delete_owner" ON public.cafe_menu_items FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.cafes c WHERE c.id = cafe_id AND c.owner_id = auth.uid()));

-- ── Per-item claims ride the existing coupons table ───────────────
-- A student claims a discounted item → a coupon row with the item +
-- its discount. Owner redeems the code via the dashboard QR scanner.
ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS menu_item_id     UUID REFERENCES public.cafe_menu_items(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS item_name        TEXT,
  ADD COLUMN IF NOT EXISTS expires_at       TIMESTAMPTZ;
