import { describe, it, expect } from 'vitest'
import { dealLive, couponHoldsSlot, countHeldSlots } from './deals'

const NOW = new Date('2026-06-01T12:00:00Z').getTime()
const hrs = (n: number) => new Date(NOW + n * 3600_000).toISOString()

describe('dealLive', () => {
  it('false when no discount', () => {
    expect(dealLive({ discount_percent: 0 }, NOW)).toBe(false)
    expect(dealLive({ discount_percent: -5 }, NOW)).toBe(false)
  })

  it('true for an unscheduled discount', () => {
    expect(dealLive({ discount_percent: 20 }, NOW)).toBe(true)
    expect(dealLive({ discount_percent: 20, discount_starts_at: null, discount_ends_at: null }, NOW)).toBe(true)
  })

  it('false before the window starts', () => {
    expect(dealLive({ discount_percent: 20, discount_starts_at: hrs(1) }, NOW)).toBe(false)
  })

  it('true inside the window', () => {
    expect(dealLive({ discount_percent: 20, discount_starts_at: hrs(-1), discount_ends_at: hrs(1) }, NOW)).toBe(true)
  })

  it('false after the window ends', () => {
    expect(dealLive({ discount_percent: 20, discount_ends_at: hrs(-1) }, NOW)).toBe(false)
  })

  it('true exactly at the boundaries (inclusive)', () => {
    expect(dealLive({ discount_percent: 20, discount_starts_at: hrs(0) }, NOW)).toBe(true)
    expect(dealLive({ discount_percent: 20, discount_ends_at: hrs(0) }, NOW)).toBe(true)
  })
})

describe('couponHoldsSlot', () => {
  it('redeemed coupon always holds a slot, even if expired', () => {
    expect(couponHoldsSlot({ is_redeemed: true, expires_at: hrs(-100) }, NOW)).toBe(true)
  })

  it('no expiry holds a slot', () => {
    expect(couponHoldsSlot({ is_redeemed: false, expires_at: null }, NOW)).toBe(true)
    expect(couponHoldsSlot({}, NOW)).toBe(true)
  })

  it('pending (not yet expired) holds a slot', () => {
    expect(couponHoldsSlot({ is_redeemed: false, expires_at: hrs(1) }, NOW)).toBe(true)
  })

  it('expired & unredeemed frees its slot', () => {
    expect(couponHoldsSlot({ is_redeemed: false, expires_at: hrs(-1) }, NOW)).toBe(false)
  })
})

describe('countHeldSlots', () => {
  it('counts only coupons that still hold a slot', () => {
    const coupons = [
      { is_redeemed: true, expires_at: hrs(-50) },   // redeemed → counts
      { is_redeemed: false, expires_at: hrs(2) },    // pending → counts
      { is_redeemed: false, expires_at: hrs(-1) },   // expired no-show → frees
      { is_redeemed: false, expires_at: null },      // open hold → counts
    ]
    expect(countHeldSlots(coupons, NOW)).toBe(3)
  })

  it('empty list holds nothing', () => {
    expect(countHeldSlots([], NOW)).toBe(0)
  })
})
