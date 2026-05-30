// Pure deal logic — kept framework-free so it's trivially unit-testable.

export interface DealLike {
  discount_percent: number
  discount_starts_at?: string | null
  discount_ends_at?: string | null
}

// Is a discount live right now? Respects the optional scheduled window.
//  - no discount (0 or missing)        → false
//  - starts_at in the future           → false (not started)
//  - ends_at in the past               → false (ended)
//  - otherwise                         → true
export function dealLive(it: DealLike, now: number = Date.now()): boolean {
  if (!it.discount_percent || it.discount_percent <= 0) return false
  if (it.discount_starts_at && new Date(it.discount_starts_at).getTime() > now) return false
  if (it.discount_ends_at && new Date(it.discount_ends_at).getTime() < now) return false
  return true
}

export interface CouponSlot {
  is_redeemed?: boolean | null
  expires_at?: string | null
}

// Does this coupon still occupy one of an item's stock slots?
//   - redeemed              → yes (the discount was honored, slot spent)
//   - no expiry             → yes (open-ended hold)
//   - not yet expired       → yes (pending, someone's holding it)
//   - expired & unredeemed  → NO  (a no-show — the slot frees up)
// Keep this in lockstep with the DB trigger in migration 039.
export function couponHoldsSlot(c: CouponSlot, now: number = Date.now()): boolean {
  if (c.is_redeemed) return true
  if (!c.expires_at) return true
  return new Date(c.expires_at).getTime() > now
}

// How many of an item's stock slots are currently spoken for.
export function countHeldSlots(coupons: CouponSlot[], now: number = Date.now()): number {
  let n = 0
  for (const c of coupons) if (couponHoldsSlot(c, now)) n++
  return n
}
