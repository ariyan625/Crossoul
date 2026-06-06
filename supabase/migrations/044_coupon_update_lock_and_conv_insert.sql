-- ================================================================
-- 044: Lock coupon mutation + restore conversation creation.
--
--   🔴 COUPON SELF-MUTATE: a legacy "Users can manage own coupons" FOR ALL
--      policy (legacy/physical_liquidity.sql) let a user UPDATE/DELETE their
--      OWN coupon. Verified: a user flipped is_redeemed on their own coupon —
--      and could equally inflate discount_percent AFTER insert (the 043 trigger
--      only guards INSERT), re-opening forgery through the back door. Fix: drop
--      it. Redemption is the cafe owner's job (coupons_update_cafe_owner); users
--      keep SELECT(own) + INSERT(own) only.
--
--   🐛 CONVERSATION CREATION BROKEN: conversations has RLS enabled but no live
--      INSERT policy, so every authenticated `insert into conversations` fails
--      (42501) — group/DM creation is dead. Verified with a fresh user. Restore
--      the authenticated-insert policy (empty conversations are invisible until
--      members are added, and 043 gates who can join).
--
--   Idempotent. Safe to re-run.
-- ================================================================

-- ── 1. Coupons: users cannot mutate coupons (only the cafe owner redeems) ──
DROP POLICY IF EXISTS "Users can manage own coupons" ON public.coupons;

-- Re-assert the intended granular policies (no-op if already present).
DROP POLICY IF EXISTS "coupons_select_own_or_cafe_owner" ON public.coupons;
CREATE POLICY "coupons_select_own_or_cafe_owner" ON public.coupons FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.cafes WHERE id = cafe_id AND owner_id = auth.uid())
  );

DROP POLICY IF EXISTS "coupons_insert_authenticated" ON public.coupons;
CREATE POLICY "coupons_insert_authenticated" ON public.coupons FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "coupons_update_cafe_owner" ON public.coupons;
CREATE POLICY "coupons_update_cafe_owner" ON public.coupons FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.cafes WHERE id = cafe_id AND owner_id = auth.uid()));

-- ── 2. Conversations: authenticated users can create them ──
DROP POLICY IF EXISTS "conversations_insert_authenticated" ON public.conversations;
CREATE POLICY "conversations_insert_authenticated" ON public.conversations FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

NOTIFY pgrst, 'reload schema';
