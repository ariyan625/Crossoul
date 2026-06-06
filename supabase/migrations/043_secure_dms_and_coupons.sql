-- ================================================================
-- 043: Close two authenticated-attacker holes found in red-team.
--
--   🔴 CONVERSATION HIJACK: migration 016's conv_members INSERT policy had
--      `auth.uid() = user_id` — which let ANY logged-in user insert THEMSELVES
--      into ANY conversation (just needs the conversation_id), then read all its
--      private messages. This fully bypassed the 041 DM lockdown. Verified live:
--      attacker self-joined a victim's conversation and read the secret message.
--      Fix: you may add yourself ONLY to a conversation that has no members yet
--      (you're starting it). Otherwise you must already be a member (to invite
--      others). Group/DM creation still works: creator adds self to the empty
--      conversation first, then adds participants as an existing member.
--
--   🔴 COUPON FORGERY: coupons_insert lets a user insert a coupon for themselves
--      with ANY discount_percent (client-controlled). Verified: minted a fake
--      90%-off coupon. Fix: a BEFORE INSERT trigger makes the discount
--      SERVER-AUTHORITATIVE — it's derived from the real menu item or the cafe's
--      booking discount, never from the client. Unbacked coupons are rejected.
--
--   Idempotent. Safe to re-run.
-- ================================================================

-- ── 1. Conversation hijack ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.conversation_has_members(p_conv_id uuid)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id = p_conv_id) $$;
GRANT EXECUTE ON FUNCTION public.conversation_has_members(uuid) TO authenticated;

DROP POLICY IF EXISTS "conv_members_insert_authenticated" ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_insert_self_or_member" ON public.conversation_members;
CREATE POLICY "conv_members_insert_self_or_member"
  ON public.conversation_members FOR INSERT
  WITH CHECK (
    -- already a member of this conversation → may add participants
    public.is_conversation_member(conversation_id, auth.uid())
    OR
    -- adding yourself, but ONLY to a brand-new (empty) conversation
    (auth.uid() = user_id AND NOT public.conversation_has_members(conversation_id))
  );

-- ── 2. Coupon forgery — discount is server-authoritative ────────
CREATE OR REPLACE FUNCTION public.enforce_coupon_authenticity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE it record; resv record; cafe_pct integer;
BEGIN
  IF NEW.menu_item_id IS NOT NULL THEN
    SELECT * INTO it FROM public.cafe_menu_items WHERE id = NEW.menu_item_id;
    IF NOT FOUND OR NOT it.is_available THEN
      RAISE EXCEPTION 'coupon: item unavailable' USING ERRCODE = 'check_violation';
    END IF;
    -- deal must actually be live (same rule as deals.ts dealLive)
    IF COALESCE(it.discount_percent, 0) <= 0
       OR (it.discount_starts_at IS NOT NULL AND it.discount_starts_at > now())
       OR (it.discount_ends_at   IS NOT NULL AND it.discount_ends_at   < now()) THEN
      RAISE EXCEPTION 'coupon: no live deal' USING ERRCODE = 'check_violation';
    END IF;
    -- override anything the client sent
    NEW.discount_percent := it.discount_percent;
    NEW.item_name        := it.name;
    NEW.cafe_id          := it.cafe_id;

  ELSIF NEW.reservation_id IS NOT NULL THEN
    SELECT * INTO resv FROM public.reservations WHERE id = NEW.reservation_id;
    IF NOT FOUND OR resv.user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'coupon: reservation not yours' USING ERRCODE = 'check_violation';
    END IF;
    SELECT discount_percent INTO cafe_pct FROM public.cafes WHERE id = resv.cafe_id;
    NEW.discount_percent := COALESCE(cafe_pct, 0);
    NEW.cafe_id          := resv.cafe_id;
    NEW.item_name        := NULL;

  ELSE
    -- a coupon with a discount but no item and no reservation is forged
    IF COALESCE(NEW.discount_percent, 0) > 0 THEN
      RAISE EXCEPTION 'coupon: unbacked' USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_coupon_authenticity ON public.coupons;
CREATE TRIGGER trg_enforce_coupon_authenticity
  BEFORE INSERT ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION public.enforce_coupon_authenticity();

NOTIFY pgrst, 'reload schema';
