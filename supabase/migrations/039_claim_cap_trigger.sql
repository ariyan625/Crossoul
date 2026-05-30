-- ================================================================
-- 039: Enforce per-item claim caps atomically + globally at the DB.
--
--   Two problems this fixes:
--
--   1. RACE (TOCTOU): the client pre-checks the cap, then inserts — two
--      separate round-trips. Two students tapping "Claim" at the same
--      instant both pass the check and blow past max_claims.
--
--   2. RLS BLINDNESS: the coupons SELECT policy only lets a user see their
--      OWN coupons (or coupons for cafes they own). So neither the client
--      nor a SECURITY INVOKER check can count everyone's claims. The cap
--      was never enforced globally — only against the viewer's own rows.
--
--   Both are solved server-side. The functions are SECURITY DEFINER so the
--   count sees ALL coupons (bypassing RLS), and the trigger locks the item
--   row (FOR UPDATE) so concurrent claims for the SAME item serialize.
--
--   "Held" slot semantics — a coupon counts toward the cap if it's redeemed
--   (honored) or not yet expired (pending). Expired-and-unredeemed no-shows
--   free their slot. This MUST match couponHoldsSlot() in src/lib/deals.ts.
--
--   Idempotent: safe to re-run.
-- ================================================================

-- ── Global held-claim count (RLS-bypassing, read-only) ───────────
-- Lets the client show a truthful "X left" without exposing other
-- users' coupon rows. Returns one row per item that has any coupons.
CREATE OR REPLACE FUNCTION public.item_held_claims_bulk(p_items uuid[])
RETURNS TABLE(menu_item_id uuid, held bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.menu_item_id, count(*)
  FROM public.coupons c
  WHERE c.menu_item_id = ANY(p_items)
    AND (c.is_redeemed OR c.expires_at IS NULL OR c.expires_at > now())
  GROUP BY c.menu_item_id
$$;

GRANT EXECUTE ON FUNCTION public.item_held_claims_bulk(uuid[]) TO anon, authenticated;

-- ── Atomic cap enforcement on insert ─────────────────────────────
CREATE OR REPLACE FUNCTION public.enforce_claim_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  cap  INTEGER;
  held INTEGER;
BEGIN
  -- Only item-scoped coupons are capped; bookings (null menu_item_id) pass.
  IF NEW.menu_item_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Lock the item row so simultaneous claimers of this item queue up here.
  SELECT max_claims INTO cap
  FROM public.cafe_menu_items
  WHERE id = NEW.menu_item_id
  FOR UPDATE;

  -- Unknown item or unlimited cap → nothing to enforce.
  IF cap IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO held
  FROM public.coupons
  WHERE menu_item_id = NEW.menu_item_id
    AND (is_redeemed OR expires_at IS NULL OR expires_at > now());

  IF held >= cap THEN
    RAISE EXCEPTION 'sold_out' USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_claim_cap ON public.coupons;
CREATE TRIGGER trg_enforce_claim_cap
  BEFORE INSERT ON public.coupons
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_claim_cap();

NOTIFY pgrst, 'reload schema';
